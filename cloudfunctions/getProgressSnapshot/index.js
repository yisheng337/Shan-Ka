const cloud = require("wx-server-sdk");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

function getUserConfigCollection() {
  return db.collection("user_config");
}

function getWordProgressCollection() {
  return db.collection("word_progress");
}

function getDailyHistoryCollection() {
  return db.collection("daily_history");
}

function getUserConfigDocId(openid) {
  return `usercfg_${String(openid || "").trim()}`;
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

async function queryDocsByField(collection, fieldName, value) {
  if (!value) {
    return [];
  }

  const response = await collection
    .where({ [fieldName]: value })
    .limit(100)
    .get();

  return (response && response.data) || [];
}

async function findDocsByCurrentUser(collection, openid) {
  const docsByUserId = await queryDocsByField(collection, "userId", openid);
  const docsByOpenid = await queryDocsByField(collection, "_openid", openid);
  return dedupeDocsById(docsByUserId.concat(docsByOpenid));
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
      .concat(await findDocsByCurrentUser(getUserConfigCollection(), openid))
  );

  if (!docs.length) {
    return null;
  }

  return docs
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

exports.main = async () => {
  const wxContext = cloud.getWXContext();
  const openid = String(wxContext.OPENID || "").trim();

  if (!openid) {
    return {
      success: false,
      message: "openid-missing"
    };
  }

  try {
    const userConfigDoc = await getCurrentUserConfig(openid);
    const wordProgressDocs = await findDocsByCurrentUser(getWordProgressCollection(), openid);
    const dailyHistoryDocs = await findDocsByCurrentUser(getDailyHistoryCollection(), openid);

    return {
      success: true,
      data: {
        userConfigDoc,
        wordProgressDocs,
        dailyHistoryDocs
      }
    };
  } catch (error) {
    console.warn("get-progress-snapshot-failed", error);
    return {
      success: false,
      message: "get-progress-snapshot-failed"
    };
  }
};
