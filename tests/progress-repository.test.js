const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const progressRepositoryPath = path.resolve(__dirname, "../utils/progress-repository.js");

function withProgressRepositoryMocks(options) {
  const originalLoad = Module._load;
  const calls = {
    touch: 0,
    queueConfig: 0,
    queueDeck: [],
    queueWord: [],
    queueDelete: [],
    buildLearningPool: [],
    applyReviewAction: []
  };

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent && parent.filename === progressRepositoryPath) {
      if (request === "./plan-store") {
        return {
          STORAGE_KEYS: {},
          DEFAULT_PLAN_SIZE: 10,
          PLAN_SIZE_MIN: 10,
          PLAN_SIZE_MAX: 100,
          DEFAULT_WAVE_SIZE: 10,
          saveUserSettings(nextSettings) {
            return { saved: nextSettings };
          },
          buildLearningPool(deckId, cards, requestedPlanSize) {
            calls.buildLearningPool.push([deckId, cards, requestedPlanSize]);
            return (options && options.buildLearningPoolResult) || { deckId, requestedPlanSize };
          },
          appendLearningPool() {},
          activateNextWave() {},
          markWordKnown() {},
          markWordUnknown() {},
          applyReviewAction(deckId, wordId, action, isCrit) {
            calls.applyReviewAction.push([deckId, wordId, action, isCrit]);
            return (options && options.applyReviewActionResult) || null;
          },
          resetDeckProgress() {},
          clampPlanSize() {},
          readUserSettings() {},
          readCurrentPlan() {},
          readDailyHistory() {},
          readWordStates() {},
          getLearningWordsForDeck() {},
          getReviewQueue() {},
          countDueReview() {},
          getReviewWaveMeta() {},
          getMonstersForDeck() {},
          getMonsterArchive() {},
          getDeckSnapshot() {},
          getHistoryRecord() {},
          getStatesForDeck() {},
          getWordState() {},
          readLearningSession() {},
          isPlanCompleted() {},
          searchMonsters() {},
          searchMonsterArchive() {},
          getMistakeArchive() {},
          searchMistakeArchive() {}
        };
      }

      if (request === "./cloudbase/client") {
        return {
          isCloudbaseEnabled() {
            return !options || options.cloudEnabled !== false;
          }
        };
      }

      if (request === "./cloudbase/progress-sync") {
        return {
          touchLocalMutation() {
            calls.touch += 1;
          },
          queueConfigSync() {
            calls.queueConfig += 1;
          },
          queueDeckSync(deckId) {
            calls.queueDeck.push(deckId);
          },
          queueWordStateSync(deckId, wordId) {
            calls.queueWord.push([deckId, wordId]);
          },
          queueDeckDeletion(deckId) {
            calls.queueDelete.push(deckId);
          },
          queueFullSnapshotSync() {}
        };
      }
    }

    return originalLoad.apply(this, arguments);
  };

  delete require.cache[progressRepositoryPath];

  return {
    calls,
    load() {
      return require(progressRepositoryPath);
    },
    restore() {
      Module._load = originalLoad;
      delete require.cache[progressRepositoryPath];
    }
  };
}

test("saveUserSettings triggers config sync when cloud is enabled", function () {
  const mocked = withProgressRepositoryMocks();

  try {
    const repository = mocked.load();
    const result = repository.saveUserSettings({ defaultPlanSize: 20 });

    assert.deepEqual(result, { saved: { defaultPlanSize: 20 } });
    assert.equal(mocked.calls.touch, 1);
    assert.equal(mocked.calls.queueConfig, 1);
  } finally {
    mocked.restore();
  }
});

test("buildLearningPool skips cloud sync when cloud is disabled", function () {
  const mocked = withProgressRepositoryMocks({
    cloudEnabled: false
  });

  try {
    const repository = mocked.load();
    repository.buildLearningPool("deck-a", [{ id: "w1" }], 20);

    assert.equal(mocked.calls.touch, 0);
    assert.deepEqual(mocked.calls.queueDeck, []);
  } finally {
    mocked.restore();
  }
});

test("applyReviewAction queues deck sync when review queue closes", function () {
  const mocked = withProgressRepositoryMocks({
    applyReviewActionResult: {
      result: {
        queueClosed: true
      }
    }
  });

  try {
    const repository = mocked.load();
    const result = repository.applyReviewAction("deck-a", "word-a", "known", false);

    assert.deepEqual(result, {
      result: {
        queueClosed: true
      }
    });
    assert.equal(mocked.calls.touch, 1);
    assert.deepEqual(mocked.calls.queueDeck, ["deck-a"]);
    assert.deepEqual(mocked.calls.queueWord, []);
  } finally {
    mocked.restore();
  }
});

test("applyReviewAction queues word sync when review queue stays open", function () {
  const mocked = withProgressRepositoryMocks({
    applyReviewActionResult: {
      result: {
        queueClosed: false
      }
    }
  });

  try {
    const repository = mocked.load();
    repository.applyReviewAction("deck-a", "word-a", "known", false);

    assert.equal(mocked.calls.touch, 1);
    assert.deepEqual(mocked.calls.queueDeck, []);
    assert.deepEqual(mocked.calls.queueWord, [["deck-a", "word-a"]]);
  } finally {
    mocked.restore();
  }
});
