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

function normalizeActivationStatus(value) {
  return String(value || "").trim().toLowerCase() === "activated"
    ? "activated"
    : "pending";
}

function normalizeActivation(doc) {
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
    activatedAt: Number(source.activatedAt || nested.activatedAt) || 0
  };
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

function dedupeDocsById(docs) {
  const map = {};
  (docs || []).forEach((item) => {
    if (item && item._id) {
      map[item._id] = item;
    }
  });
  return Object.keys(map).map((id) => map[id]);
}

function pickPreferredUserConfig(docs) {
  const source = Array.isArray(docs) ? docs : [];
  if (!source.length) {
    return null;
  }

  return source
    .map((item) => Object.assign({}, item, normalizeActivation(item)))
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

async function getCurrentUserConfig(openid) {
  const fixedDoc = await getFixedUserConfigDoc(openid);
  const docs = dedupeDocsById(
    []
      .concat(fixedDoc ? [fixedDoc] : [])
      .concat(await queryUserConfigByField("userId", openid))
      .concat(await queryUserConfigByField("_openid", openid))
  );

  return pickPreferredUserConfig(docs);
}

exports.main = async () => {
  const wxContext = cloud.getWXContext();
  const openid = String(wxContext.OPENID || "").trim();
  const configDoc = await getCurrentUserConfig(openid);
  const activation = normalizeActivation(configDoc);

  return {
    success: true,
    data: {
      openid,
      unionid: wxContext.UNIONID || "",
      appid: wxContext.APPID || "",
      activationStatus: activation.activationStatus,
      inviteCode: activation.inviteCode,
      inviteCodeId: activation.inviteCodeId,
      activatedAt: activation.activatedAt
    }
  };
};
