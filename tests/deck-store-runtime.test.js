const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const deckStorePath = path.resolve(__dirname, "../utils/deck-store.js");

function withDeckStoreStorage(initialStorage) {
  const storage = Object.assign({}, initialStorage || {});

  global.wx = {
    getStorageSync(key) {
      return storage[key];
    },
    setStorageSync(key, value) {
      storage[key] = value;
    },
    removeStorageSync(key) {
      delete storage[key];
    }
  };

  delete require.cache[deckStorePath];

  return {
    storage,
    load() {
      return require(deckStorePath);
    },
    restore() {
      delete require.cache[deckStorePath];
      delete global.wx;
    }
  };
}

test("official deck display stays metadata-only while runtime lookup returns cloud cards", function () {
  const mocked = withDeckStoreStorage();

  try {
    const deckStore = mocked.load();
    deckStore.saveCloudDecks([
      {
        id: "cet4",
        label: "四级",
        title: "四级高频题库",
        description: "四级高频核心词",
        badge: "已开放",
        available: true,
        createdAt: 1,
        updatedAt: 2,
        cards: [
          {
            word: "ability",
            phonetic: "/əˈbɪləti/",
            meaning: "能力",
            type: "名词",
            example: "Students improve ability through daily practice.",
            collocation: "develop ability",
            mnemonic: "把 ability 放进学习场景里记住它。"
          }
        ]
      }
    ]);

    const displayDeck = deckStore.getOfficialDecksForDisplay().find((deck) => deck.id === "cet4");
    const runtimeDeck = deckStore.getDeckById("cet4");

    assert.ok(displayDeck);
    assert.equal(displayDeck.cardCount, 1);
    assert.equal(Array.isArray(displayDeck.cards), false);
    assert.ok(runtimeDeck);
    assert.equal(runtimeDeck.cards.length, 1);
    assert.equal(runtimeDeck.cards[0].word, "ability");
  } finally {
    mocked.restore();
  }
});
