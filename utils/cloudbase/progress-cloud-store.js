const { readAuthState } = require("../auth-store");
const { CLOUDBASE_COLLECTIONS } = require("./config");
const { getCloudDatabase } = require("./client");
const { getUserConfigDocId } = require("./progress-user-config-sync");

function getCurrentOpenid() {
  const authState = readAuthState();
  return String((authState && authState.openid) || "").trim();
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

async function fetchAllFromCollection(collection, query) {
  const pageSize = 100;
  let skip = 0;
  let items = [];

  while (true) {
    const response = await (query || collection).skip(skip).limit(pageSize).get();
    const batch = (response && response.data) || [];
    items = items.concat(batch);

    if (batch.length < pageSize) {
      break;
    }

    skip += batch.length;
  }

  return items;
}

async function findDocsByCurrentUser(collection, conditions) {
  const openid = getCurrentOpenid();
  if (!openid) {
    return [];
  }

  const base = conditions || {};
  let userIdDocs = [];
  let openidDocs = [];

  try {
    userIdDocs = await fetchAllFromCollection(
      collection.where(
        Object.assign({}, base, {
          userId: openid
        })
      )
    );
  } catch (error) {
    userIdDocs = [];
  }

  try {
    openidDocs = await fetchAllFromCollection(
      collection.where(
        Object.assign({}, base, {
          _openid: openid
        })
      )
    );
  } catch (error) {
    openidDocs = [];
  }

  return dedupeDocsById(userIdDocs.concat(openidDocs));
}

function getCollection(name) {
  const db = getCloudDatabase();
  return db.collection(CLOUDBASE_COLLECTIONS[name]);
}

async function getFixedUserConfigDoc(collection, openid) {
  if (!openid) {
    return null;
  }

  try {
    const response = await collection.doc(getUserConfigDocId(openid)).get();
    return (response && response.data) || null;
  } catch (error) {
    return null;
  }
}

module.exports = {
  dedupeDocsById,
  fetchAllFromCollection,
  findDocsByCurrentUser,
  getCollection,
  getCurrentOpenid,
  getFixedUserConfigDoc
};
