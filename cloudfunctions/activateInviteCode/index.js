const cloud = require("wx-server-sdk");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

function normalizeInviteCode(code) {
  return String(code || "")
    .trim()
    .replace(/\s+/g, "")
    .toUpperCase();
}

function getInviteCollection() {
  return db.collection("invite_codes");
}

function getUserConfigCollection() {
  return db.collection("user_config");
}

function getUserConfigDocId(openid) {
  return `usercfg_${String(openid || "").trim()}`;
}

async function findInviteDoc(normalizedCode) {
  const fields = ["codeNormalized", "code", "inviteCode"];
  for (const fieldName of fields) {
    const response = await getInviteCollection()
      .where({ [fieldName]: normalizedCode })
      .limit(1)
      .get();
    const docs = (response && response.data) || [];
    if (docs[0]) {
      return docs[0];
    }
  }
  return null;
}

function resolveInviteUsage(inviteDoc) {
  const codeType = String((inviteDoc && inviteDoc.codeType) || "single")
    .trim()
    .toLowerCase();
  const rawMaxUses = Number(inviteDoc && inviteDoc.maxUses);
  const usedCount = Number((inviteDoc && inviteDoc.usedCount) || 0);
  const hasExplicitMax = Number.isFinite(rawMaxUses) && rawMaxUses > 0;
  const maxUses = hasExplicitMax ? rawMaxUses : codeType === "single" ? 1 : 0;

  return {
    codeType,
    usedCount,
    maxUses
  };
}

function validateInviteDoc(inviteDoc, openid) {
  if (!inviteDoc) {
    return { ok: false, message: "邀请码无效" };
  }

  if (inviteDoc.available === false) {
    return { ok: false, message: "邀请码已停用" };
  }

  const status = String(inviteDoc.status || "active").trim().toLowerCase();
  if (["disabled", "inactive", "expired", "revoked"].indexOf(status) >= 0) {
    return { ok: false, message: "邀请码不可用" };
  }

  let expiresAt = 0;
  if (Number(inviteDoc.expiresAt) > 0) {
    expiresAt = Number(inviteDoc.expiresAt);
  } else if (inviteDoc.expiresAt) {
    const parsed = Date.parse(inviteDoc.expiresAt);
    expiresAt = Number.isFinite(parsed) ? parsed : 0;
  }

  if (expiresAt && expiresAt <= Date.now()) {
    return { ok: false, message: "邀请码已过期" };
  }

  const usedOpenids = Array.isArray(inviteDoc.usedOpenids) ? inviteDoc.usedOpenids : [];
  if (openid && usedOpenids.indexOf(openid) >= 0) {
    return { ok: true, message: "" };
  }

  const usage = resolveInviteUsage(inviteDoc);
  if (usage.maxUses > 0 && usage.usedCount >= usage.maxUses) {
    return { ok: false, message: "邀请码已用完" };
  }

  return { ok: true, message: "" };
}

function pickLatestConfigDoc(docs) {
  const source = Array.isArray(docs) ? docs : [];
  if (!source.length) {
    return null;
  }

  return source
    .sort((left, right) => (Number(right.updatedAt) || 0) - (Number(left.updatedAt) || 0))
    .sort((left, right) => {
      const leftScope = String(left.scope || "").trim().toLowerCase();
      const rightScope = String(right.scope || "").trim().toLowerCase();
      const leftScore = leftScope === "default" ? 1 : 0;
      const rightScore = rightScope === "default" ? 1 : 0;
      return rightScore - leftScore;
    })[0];
}

async function queryUserConfigByField(fieldName, value) {
  const response = await getUserConfigCollection()
    .where({ [fieldName]: value })
    .limit(50)
    .get();
  return (response && response.data) || [];
}

function dedupeDocsById(docs) {
  const map = {};
  (docs || []).forEach((item) => {
    if (item && item._id) {
      map[item._id] = item;
    }
  });
  return Object.keys(map).map((id) => map[id]);
}

async function getFixedUserConfigDoc(openid) {
  const docId = getUserConfigDocId(openid);
  try {
    const response = await getUserConfigCollection().doc(docId).get();
    return (response && response.data) || null;
  } catch (error) {
    return null;
  }
}

async function getCurrentUserConfig(openid) {
  const fixedDoc = await getFixedUserConfigDoc(openid);
  if (fixedDoc) {
    return fixedDoc;
  }

  const docsByUserId = await queryUserConfigByField("userId", openid);
  const docsByOpenid = await queryUserConfigByField("_openid", openid);
  const docs = dedupeDocsById(docsByUserId.concat(docsByOpenid));
  if (docs.length) {
    return pickLatestConfigDoc(docs);
  }

  return null;
}

async function cleanupDuplicateUserConfigs(openid, keepDocId) {
  const docsByUserId = await queryUserConfigByField("userId", openid);
  const docsByOpenid = await queryUserConfigByField("_openid", openid);
  const duplicates = dedupeDocsById(docsByUserId.concat(docsByOpenid)).filter(
    (item) => item && item._id && item._id !== keepDocId
  );

  for (const doc of duplicates) {
    await getUserConfigCollection().doc(doc._id).remove();
  }
}

async function markInviteUsage(inviteDoc, openid) {
  const usedOpenids = Array.isArray(inviteDoc.usedOpenids) ? inviteDoc.usedOpenids : [];
  const usage = resolveInviteUsage(inviteDoc);

  if (usedOpenids.indexOf(openid) >= 0) {
    return { ok: true, incremented: false };
  }

  const updateData = {
    usedCount: _.inc(1),
    lastUsedAt: Date.now()
  };
  if (usedOpenids.length < 500) {
    updateData.usedOpenids = _.push([openid]);
  }

  const query =
    usage.maxUses > 0
      ? getInviteCollection().where({
          _id: inviteDoc._id,
          usedCount: _.lt(usage.maxUses)
        })
      : getInviteCollection().where({
          _id: inviteDoc._id
        });

  const result = await query.update({ data: updateData });
  const updated = Number(result && result.stats && result.stats.updated) || 0;
  if (updated > 0) {
    return { ok: true, incremented: true };
  }

  return {
    ok: false,
    message: usage.maxUses > 0 ? "邀请码已用完" : "邀请码不可用"
  };
}

async function rollbackInviteUsage(inviteDoc, openid) {
  if (!inviteDoc || !inviteDoc._id) {
    return false;
  }

  try {
    const result = await getInviteCollection()
      .where({
        _id: inviteDoc._id,
        usedCount: _.gt(0)
      })
      .update({
        data: {
          usedCount: _.inc(-1),
          usedOpenids: _.pull(openid)
        }
      });

    return Number(result && result.stats && result.stats.updated) > 0;
  } catch (error) {
    console.warn("rollback-invite-usage", error);
    return false;
  }
}

async function saveActivation(openid, normalizedCode, inviteDoc) {
  const currentDoc = await getCurrentUserConfig(openid);
  const fixedDocId = getUserConfigDocId(openid);
  const now = Date.now();
  const activationFields = {
    userId: openid,
    scope: "default",
    activationStatus: "activated",
    inviteCode: normalizedCode,
    inviteCodeId: inviteDoc._id,
    activatedAt: now,
    updatedAt: now
  };

  const nextDoc = Object.assign(
    {
      userId: openid,
      scope: "default",
      activeDeckId: "",
      defaultPlanSize: 10,
      currentPlanId: "",
      isPlanActive: false,
      waveSize: 10,
      settings: {
        defaultPlanSize: 10
      },
      currentPlan: null,
      learningQueues: {},
      reviewWaves: {}
    },
    currentDoc || {},
    activationFields
  );

  await getUserConfigCollection().doc(fixedDocId).set({
    data: nextDoc
  });
  await cleanupDuplicateUserConfigs(openid, fixedDocId);

  return Object.assign({ _id: fixedDocId }, activationFields);
}

function buildActivatedResponse(configDoc) {
  return {
    success: true,
    message: "当前账号已激活",
    data: {
      activationStatus: "activated",
      inviteCode: (configDoc && configDoc.inviteCode) || "",
      inviteCodeId: (configDoc && configDoc.inviteCodeId) || "",
      activatedAt: Number(configDoc && configDoc.activatedAt) || 0
    }
  };
}

exports.main = async (event) => {
  const wxContext = cloud.getWXContext();
  const openid = String(wxContext.OPENID || "").trim();
  const normalizedCode = normalizeInviteCode(event && event.inviteCode);

  if (!openid) {
    return {
      success: false,
      message: "账号未识别，请稍后再试"
    };
  }

  if (!normalizedCode) {
    return {
      success: false,
      message: "请输入邀请码"
    };
  }

  const currentConfig = await getCurrentUserConfig(openid);
  if (currentConfig && currentConfig.activationStatus === "activated") {
    return buildActivatedResponse(currentConfig);
  }

  const inviteDoc = await findInviteDoc(normalizedCode);
  const validation = validateInviteDoc(inviteDoc, openid);
  if (!validation.ok) {
    return {
      success: false,
      message: validation.message
    };
  }

  const usageResult = await markInviteUsage(inviteDoc, openid);
  if (!usageResult.ok) {
    const latestConfig = await getCurrentUserConfig(openid);
    if (latestConfig && latestConfig.activationStatus === "activated") {
      return buildActivatedResponse(latestConfig);
    }
    return {
      success: false,
      message: usageResult.message || "邀请码校验失败"
    };
  }

  try {
    const activationData = await saveActivation(openid, normalizedCode, inviteDoc);
    return {
      success: true,
      message: "激活成功",
      data: activationData
    };
  } catch (error) {
    if (usageResult.incremented) {
      await rollbackInviteUsage(inviteDoc, openid);
    }
    console.warn("save-activation-failed", error);
    return {
      success: false,
      message: "激活写入失败，请重试"
    };
  }
};
