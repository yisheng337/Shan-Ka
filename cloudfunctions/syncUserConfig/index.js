const cloud = require("wx-server-sdk");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

function getUserConfigCollection() {
  return db.collection("user_config");
}

function getUserConfigDocId(openid) {
  return `usercfg_${String(openid || "").trim()}`;
}

function clampPlanSize(size) {
  const parsed = Number(size) || 10;
  const snapped = Math.round(parsed / 10) * 10;
  return Math.max(10, Math.min(100, snapped || 10));
}

function normalizeActivationStatus(value) {
  return String(value || "").trim().toLowerCase() === "activated"
    ? "activated"
    : "pending";
}

function getNormalizedActivation(doc) {
  const source = doc && typeof doc === "object" ? doc : {};
  const nested =
    source.activation && typeof source.activation === "object" ? source.activation : {};
  const topStatus = normalizeActivationStatus(source.activationStatus);
  const nestedStatus = normalizeActivationStatus(nested.activationStatus);
  const activationStatus =
    topStatus === "activated" || nestedStatus === "activated" ? "activated" : "pending";

  return {
    activationStatus,
    inviteCode: String(source.inviteCode || nested.inviteCode || "").trim(),
    inviteCodeId: String(source.inviteCodeId || nested.inviteCodeId || "").trim(),
    activatedAt: Number(source.activatedAt || nested.activatedAt) || 0,
    updatedAt: Math.max(
      Number(source.updatedAt) || 0,
      Number(nested.updatedAt) || 0
    )
  };
}

function withNormalizedActivation(doc) {
  const source = doc && typeof doc === "object" ? doc : {};
  return Object.assign({}, source, getNormalizedActivation(source));
}

function sanitizeUserConfigDoc(doc) {
  const nextDoc = Object.assign({}, doc || {});
  delete nextDoc._id;
  delete nextDoc._openid;
  return nextDoc;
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

async function queryUserConfigByField(fieldName, value) {
  if (!value) {
    return [];
  }

  const response = await getUserConfigCollection()
    .where({ [fieldName]: value })
    .limit(50)
    .get();

  return (response && response.data) || [];
}

async function getFixedUserConfigDoc(openid) {
  if (!openid) {
    return null;
  }

  try {
    const response = await getUserConfigCollection().doc(getUserConfigDocId(openid)).get();
    return (response && response.data) || null;
  } catch (error) {
    return null;
  }
}

async function getCurrentUserConfig(openid) {
  const fixedDoc = await getFixedUserConfigDoc(openid);
  const docs = dedupeDocsById(
    []
      .concat(fixedDoc ? [fixedDoc] : [])
      .concat(await queryUserConfigByField("userId", openid))
      .concat(await queryUserConfigByField("_openid", openid))
  );

  if (!docs.length) {
    return null;
  }

  return docs
    .map((item) => withNormalizedActivation(item))
    .sort((left, right) => {
      const leftScope = String((left && left.scope) || "").trim().toLowerCase();
      const rightScope = String((right && right.scope) || "").trim().toLowerCase();
      const leftScore =
        (left.activationStatus === "activated" ? 100 : 0) +
        (leftScope === "default" ? 10 : 0) +
        (left.inviteCode ? 2 : 0);
      const rightScore =
        (right.activationStatus === "activated" ? 100 : 0) +
        (rightScope === "default" ? 10 : 0) +
        (right.inviteCode ? 2 : 0);

      if (rightScore !== leftScore) {
        return rightScore - leftScore;
      }

      const rightTime = Math.max(Number(right.updatedAt) || 0, Number(right.activatedAt) || 0);
      const leftTime = Math.max(Number(left.updatedAt) || 0, Number(left.activatedAt) || 0);
      return rightTime - leftTime;
    })[0];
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

function buildUserConfigDoc(openid, input) {
  const source = input && typeof input === "object" ? input : {};
  const settings = source.settings && typeof source.settings === "object"
    ? source.settings
    : {};
  const currentPlan = source.currentPlan && typeof source.currentPlan === "object"
    ? source.currentPlan
    : null;
  const activation = source.activation && typeof source.activation === "object"
    ? source.activation
    : {};
  const auth = source.auth && typeof source.auth === "object"
    ? source.auth
    : {};
  const normalizedPlanSize = clampPlanSize(settings.defaultPlanSize);
  const updatedAt = Number(source.updatedAt) || Date.now();

  return {
    userId: openid,
    scope: "default",
    activeDeckId: String(source.activeDeckId || "").trim(),
    defaultPlanSize: normalizedPlanSize,
    currentPlanId: currentPlan ? `${currentPlan.deckId}__${currentPlan.createdDate}` : "",
    isPlanActive: !!(currentPlan && currentPlan.status === "active"),
    activationStatus: normalizeActivationStatus(activation.activationStatus),
    inviteCode: String(activation.inviteCode || "").trim(),
    inviteCodeId: String(activation.inviteCodeId || "").trim(),
    activatedAt: Number(activation.activatedAt) || 0,
    loginStatus: auth.loginStatus === "ready" ? "ready" : "unknown",
    openid: String(auth.openid || openid).trim(),
    unionid: String(auth.unionid || "").trim(),
    appid: String(auth.appid || "").trim(),
    lastLoginAt: Number(auth.lastLoginAt) || 0,
    waveSize: 10,
    activation: {
      activationStatus: normalizeActivationStatus(activation.activationStatus),
      inviteCode: String(activation.inviteCode || "").trim(),
      inviteCodeId: String(activation.inviteCodeId || "").trim(),
      activatedAt: Number(activation.activatedAt) || 0,
      updatedAt
    },
    auth: {
      loginStatus: auth.loginStatus === "ready" ? "ready" : "unknown",
      openid: String(auth.openid || openid).trim(),
      unionid: String(auth.unionid || "").trim(),
      appid: String(auth.appid || "").trim(),
      lastLoginAt: Number(auth.lastLoginAt) || 0
    },
    settings: Object.assign({}, settings, {
      defaultPlanSize: normalizedPlanSize
    }),
    currentPlan,
    learningQueues:
      source.learningQueues && typeof source.learningQueues === "object"
        ? source.learningQueues
        : {},
    reviewWaves:
      source.reviewWaves && typeof source.reviewWaves === "object"
        ? source.reviewWaves
        : {},
    updatedAt
  };
}

function mergeUserConfigDoc(existingDoc, nextDoc) {
  const existing = withNormalizedActivation(sanitizeUserConfigDoc(existingDoc));
  const incoming = withNormalizedActivation(nextDoc);
  const merged = Object.assign({}, existing, nextDoc);
  const existingActivated = existing.activationStatus === "activated";
  const nextActivated = incoming.activationStatus === "activated";

  if (existingActivated && !nextActivated) {
    merged.activationStatus = "activated";
    merged.inviteCode = existing.inviteCode;
    merged.inviteCodeId = existing.inviteCodeId;
    merged.activatedAt = existing.activatedAt;

    const existingActivation =
      existing.activation && typeof existing.activation === "object" ? existing.activation : {};
    const nextActivation =
      nextDoc.activation && typeof nextDoc.activation === "object" ? nextDoc.activation : {};
    merged.activation = Object.assign({}, nextActivation, existingActivation, {
      activationStatus: "activated",
      inviteCode: existing.inviteCode || String(existingActivation.inviteCode || "").trim(),
      inviteCodeId: existing.inviteCodeId || String(existingActivation.inviteCodeId || "").trim(),
      activatedAt: existing.activatedAt || Number(existingActivation.activatedAt) || 0,
      updatedAt: Math.max(
        Number(existing.updatedAt) || 0,
        Number(existingActivation.updatedAt) || 0,
        Number(nextActivation.updatedAt) || 0,
        Date.now()
      )
    });
  }

  return merged;
}

exports.main = async (event) => {
  const wxContext = cloud.getWXContext();
  const openid = String(wxContext.OPENID || "").trim();

  if (!openid) {
    return {
      success: false,
      message: "openid-missing"
    };
  }

  const fixedDocId = getUserConfigDocId(openid);

  try {
    const existingDoc = await getCurrentUserConfig(openid);
    const nextDoc = mergeUserConfigDoc(existingDoc, buildUserConfigDoc(openid, event));

    await getUserConfigCollection().doc(fixedDocId).set({
      data: nextDoc
    });
    await cleanupDuplicateUserConfigs(openid, fixedDocId);

    return {
      success: true,
      data: {
        _id: fixedDocId,
        updatedAt: nextDoc.updatedAt
      }
    };
  } catch (error) {
    console.warn("sync-user-config-failed", error);
    return {
      success: false,
      message: "sync-user-config-failed"
    };
  }
};
