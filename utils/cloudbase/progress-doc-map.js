const { readAuthState } = require("../auth-store");

const DOC_MAP_KEY = "monster_cloud_doc_map_v1";

function getCurrentOpenid() {
  const authState = readAuthState();
  return String((authState && authState.openid) || "").trim();
}

function createEmptyDocMap(ownerOpenid) {
  return {
    ownerOpenid: String(ownerOpenid || "").trim(),
    userConfigId: "",
    wordProgressIds: {},
    dailyHistoryIds: {}
  };
}

function normalizeDocMap(docMap) {
  const normalized = docMap && typeof docMap === "object"
    ? Object.assign(createEmptyDocMap(""), docMap)
    : createEmptyDocMap("");
  const openid = getCurrentOpenid();

  if (!openid) {
    return normalized;
  }

  if (normalized.ownerOpenid && normalized.ownerOpenid !== openid) {
    return createEmptyDocMap(openid);
  }

  normalized.ownerOpenid = openid;
  return normalized;
}

function persistDocMap(docMap) {
  const normalized = normalizeDocMap(docMap);
  wx.setStorageSync(DOC_MAP_KEY, normalized);
  return normalized;
}

function readDocMap() {
  const stored = wx.getStorageSync(DOC_MAP_KEY);
  return normalizeDocMap(stored);
}

function saveDocMap(docMap) {
  return persistDocMap(docMap);
}

function readScopedDocMap() {
  return readDocMap();
}

function saveScopedDocMap(docMap) {
  return saveDocMap(docMap);
}

function buildWordStateKey(deckId, wordId) {
  return `${deckId}::${wordId}`;
}

function buildHistoryKey(deckId, date) {
  return `${deckId}__${date}`;
}

module.exports = {
  buildHistoryKey,
  buildWordStateKey,
  createEmptyDocMap,
  normalizeDocMap,
  persistDocMap,
  readDocMap,
  readScopedDocMap,
  saveDocMap,
  saveScopedDocMap
};
