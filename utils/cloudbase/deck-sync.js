const { CLOUDBASE_COLLECTIONS } = require("./config");
const { isCloudbaseEnabled, getCloudDatabase } = require("./client");
const { readCloudDecks, saveCloudDecks } = require("../deck-store");

async function fetchAllDeckCatalog(collection) {
  const pageSize = 100;
  let skip = 0;
  let items = [];

  while (true) {
    const result = await collection.skip(skip).limit(pageSize).get();
    const batch = (result && Array.isArray(result.data) ? result.data : []);
    items = items.concat(batch);

    if (batch.length < pageSize) {
      break;
    }

    skip += batch.length;
  }

  return items;
}

function normalizeCloudDeckDoc(doc) {
  const deckId = String((doc && (doc.deckId || doc.id || doc._id)) || "").trim();

  if (!deckId) {
    return null;
  }

  return {
    id: deckId,
    label: String((doc && doc.label) || "云端题库").trim(),
    title: String((doc && doc.title) || deckId).trim(),
    description: String((doc && doc.description) || "通过 CloudBase 后台导入的题库。").trim(),
    badge: String((doc && doc.badge) || "云端").trim(),
    frontHint: String((doc && doc.frontHint) || "").trim(),
    available: doc && doc.available !== false,
    createdAt: doc && doc.createdAt ? doc.createdAt : Date.now(),
    updatedAt: doc && doc.updatedAt ? doc.updatedAt : Date.now(),
    cards: Array.isArray(doc && doc.cards) ? doc.cards : []
  };
}

function syncCloudDeckCatalog() {
  if (!isCloudbaseEnabled() || !CLOUDBASE_COLLECTIONS.deckCatalog) {
    return Promise.resolve(readCloudDecks());
  }

  let db = null;

  try {
    db = getCloudDatabase();
  } catch (error) {
    console.warn("sync-cloud-deck-db", error);
    return Promise.resolve(readCloudDecks());
  }

  return fetchAllDeckCatalog(db.collection(CLOUDBASE_COLLECTIONS.deckCatalog))
    .then((docs) => {
      const decks = (docs || [])
        .map(normalizeCloudDeckDoc)
        .filter((deck) => !!deck);

      saveCloudDecks(decks);
      return readCloudDecks();
    })
    .catch((error) => {
      console.warn("sync-cloud-deck-fetch", error);
      return readCloudDecks();
    });
}

module.exports = {
  syncCloudDeckCatalog
};
