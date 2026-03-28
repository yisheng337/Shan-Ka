const { CLOUDBASE_FUNCTIONS } = require("./config");
const { buildUserConfigDoc } = require("./mappers");
const { callCloudFunction } = require("./client");
const { readScopedDocMap, saveScopedDocMap } = require("./progress-doc-map");

function getUserConfigDocId(openid) {
  return `usercfg_${String(openid || "").trim()}`;
}

function toUserConfigCloudDoc(openid, snapshot, updatedAt) {
  const source = snapshot || {};
  const mapped = buildUserConfigDoc({
    userId: openid,
    activeDeckId: source.activeDeckId,
    activation: source.activation,
    auth: source.auth,
    settings: source.settings,
    currentPlan: source.currentPlan,
    updatedAt: updatedAt || Date.now()
  });

  return Object.assign({}, mapped, {
    scope: "default",
    activation: source.activation,
    auth: source.auth,
    settings: source.settings,
    currentPlan: source.currentPlan,
    learningQueues: source.learningQueues,
    reviewWaves: source.reviewWaves,
    updatedAt: updatedAt || Date.now()
  });
}

async function upsertUserConfigDoc(options) {
  const payload = options || {};
  const openid = String(payload.openid || "").trim();
  if (!openid) {
    return "";
  }

  const docMap = readScopedDocMap();
  const fixedDocId = getUserConfigDocId(openid);
  const response = await callCloudFunction(
    CLOUDBASE_FUNCTIONS.syncUserConfig,
    toUserConfigCloudDoc(openid, payload.snapshot, payload.updatedAt)
  );
  const result = response && response.result;

  if (!result || result.success !== true) {
    throw new Error((result && result.message) || "sync-user-config-failed");
  }

  docMap.userConfigId = String((result.data && result.data._id) || fixedDocId).trim() || fixedDocId;
  saveScopedDocMap(docMap);

  return docMap.userConfigId;
}

module.exports = {
  getUserConfigDocId,
  toUserConfigCloudDoc,
  upsertUserConfigDoc
};
