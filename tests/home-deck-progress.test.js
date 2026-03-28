const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const learningStorePath = path.resolve(__dirname, "../utils/learning-store.js");

function withLearningStoreMocks() {
  const originalLoad = Module._load;
  const calls = {
    snapshotReadOnly: [],
    snapshotHeavy: [],
    statesForDeck: [],
    archive: []
  };

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent && parent.filename === learningStorePath) {
      if (request === "./deck-store") {
        return {
          getAllDecks() {
            return [];
          }
        };
      }

      if (request === "./srs") {
        return {
          DAY_BOUNDARY_HOUR: 4,
          getCycleDateString() {
            return "2026-03-22";
          }
        };
      }

      if (request === "./cloudbase/client") {
        return {
          isCloudbaseEnabled() {
            return false;
          }
        };
      }

      if (request === "./cloudbase/progress-sync") {
        return {
          touchLocalMutation() {},
          queueConfigSync() {}
        };
      }

      if (request === "./progress-repository") {
        return {
          getHistoryRecord() {
            return null;
          },
          getDeckSnapshot(deckId) {
            calls.snapshotHeavy.push(deckId);
            return {
              mistakeCount: 99,
              activeLearningCount: 88
            };
          },
          getDeckSnapshotReadOnly(deckId) {
            calls.snapshotReadOnly.push(deckId);
            return {
              mistakeCount: 2,
              activeLearningCount: 3,
              masteredCount: 4,
              activatedCount: 5
            };
          },
          getMonsterArchive(deckId) {
            calls.archive.push(deckId);
            return new Array(4).fill(null);
          },
          getStatesForDeck(deckId) {
            calls.statesForDeck.push(deckId);
            return new Array(5).fill(null).map(() => ({ status: 2 }));
          },
          readDailyHistory() {
            return {};
          },
          readWordStates() {
            return {};
          }
        };
      }
    }

    return originalLoad.apply(this, arguments);
  };

  delete require.cache[learningStorePath];

  return {
    calls,
    load() {
      return require(learningStorePath);
    },
    restore() {
      Module._load = originalLoad;
      delete require.cache[learningStorePath];
      delete global.wx;
    }
  };
}

test("buildDeckProgressSummary uses read-only snapshot path without initializing deck states", function () {
  global.wx = {
    getStorageSync() {
      return "";
    },
    setStorageSync() {
      throw new Error("homepage summary should not write storage");
    },
    removeStorageSync() {}
  };

  const mocked = withLearningStoreMocks();

  try {
    const learningStore = mocked.load();
    const result = learningStore.buildDeckProgressSummary({
      id: "cet4",
      cardCount: 500,
      cards: new Array(500).fill(null)
    });

    assert.equal(result.masteredCount, 4);
    assert.equal(result.mistakeCount, 2);
    assert.equal(result.activeLearningCount, 3);
    assert.equal(result.progressPercent, 1);
    assert.deepEqual(mocked.calls.snapshotReadOnly, ["cet4"]);
    assert.deepEqual(mocked.calls.snapshotHeavy, []);
    assert.deepEqual(mocked.calls.statesForDeck, []);
  } finally {
    mocked.restore();
  }
});
