const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const zhongkaoDeckPath = path.resolve(__dirname, "../scripts/deck-sources/zhongkao.js");

test("zhongkao deck exposes 500 complete IELTS-style entries", function () {
  const deck = require(zhongkaoDeckPath);

  assert.equal(deck.length, 500);

  for (const entry of deck) {
    assert.equal(typeof entry.word, "string");
    assert.ok(entry.word.trim().length > 0);

    assert.equal(typeof entry.phonetic, "string");
    assert.ok(entry.phonetic.trim().length > 2);
    assert.notEqual(entry.phonetic, "/-/");

    assert.equal(typeof entry.meaning, "string");
    assert.ok(entry.meaning.trim().length > 0);

    assert.equal(typeof entry.type, "string");
    assert.ok(entry.type.trim().length > 0);

    assert.equal(typeof entry.example, "string");
    assert.ok(entry.example.trim().length > 0);

    assert.equal(typeof entry.collocation, "string");
    assert.ok(entry.collocation.trim().length > 0);

    assert.equal(typeof entry.mnemonic, "string");
    assert.ok(entry.mnemonic.trim().length > 0);
  }
});
