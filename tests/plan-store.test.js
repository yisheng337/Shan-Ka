const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const planStorePath = path.resolve(__dirname, "../utils/plan-store.js");

function withPlanStoreStorage(initialStorage) {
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

  delete require.cache[planStorePath];

  return {
    storage,
    load() {
      return require(planStorePath);
    },
    restore() {
      delete require.cache[planStorePath];
      delete global.wx;
    }
  };
}

test("getLearningWordsForDeck invalidates stale queue and clears broken current plan", function () {
  const mocked = withPlanStoreStorage({
    monster_current_plan_v2: {
      deckId: "cet4",
      dailyGoal: 10,
      waveSize: 10,
      mainAssignedCount: 10,
      mainCompletedCount: 7,
      extraTargetCount: 0,
      extraAssignedCount: 0,
      extraCompletedCount: 0,
      createdDate: "2026-03-21",
      updatedAt: 1,
      status: "active"
    },
    monster_learning_queues_v2: {
      cet4: ["old-1", "old-2", "old-3"]
    },
    monster_word_states_v2: {},
    monster_daily_history_v2: {},
    monster_review_waves_v2: {}
  });

  try {
    const planStore = mocked.load();
    const words = planStore.getLearningWordsForDeck("cet4", [
      { id: "new-1", word: "able", type: "形容词" },
      { id: "new-2", word: "accept", type: "动词" }
    ]);

    assert.deepEqual(words, []);
    assert.equal(planStore.readCurrentPlan(), null);
    assert.deepEqual(mocked.storage.monster_learning_queues_v2.cet4, []);
  } finally {
    mocked.restore();
  }
});
