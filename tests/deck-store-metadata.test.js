const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const deckStorePath = path.resolve(__dirname, "../utils/deck-store.js");

test("official decks with populated cards are marked as available, not planning", function () {
  const deckStore = require(deckStorePath);
  const decks = deckStore.OFFICIAL_ENGLISH_DECKS;

  const ids = ["cet4", "cet6", "gaokao", "zhongkao"];

  for (const id of ids) {
    const deck = decks.find((item) => item.id === id);
    assert.ok(deck, `missing deck ${id}`);
    assert.equal(deck.available, true);
    assert.notEqual(deck.badge, "规划中");
    assert.equal(/预留接入位|规划中|测试用/.test(deck.description), false);
  }
});
