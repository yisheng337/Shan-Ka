const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const progressLocalSnapshotPath = path.resolve(__dirname, "../utils/cloudbase/progress-local-snapshot.js");

function withProgressLocalSnapshotMocks(options) {
  const originalLoad = Module._load;
  const storage = Object.assign({}, (options && options.storage) || {});
  const meta = Object.assign({ lastLocalMutationAt: 0, lastCloudSyncAt: 0 }, (options && options.meta) || {});

  global.wx = {
    getStorageSync(key) {
      return storage[key];
    }
  };

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent && parent.filename === progressLocalSnapshotPath) {
      if (request === "../plan-store") {
        return {
          STORAGE_KEYS: {
            learningQueues: "learningQueuesKey",
            reviewWaves: "reviewWavesKey"
          },
          readUserSettings() {
            return (options && options.settings) || {};
          },
          readCurrentPlan() {
            return (options && options.currentPlan) || null;
          },
          readWordStates() {
            return (options && options.wordStates) || {};
          },
          readDailyHistory() {
            return (options && options.dailyHistory) || {};
          }
        };
      }

      if (request === "../activation-store") {
        return {
          readActivationState() {
            return (options && options.activation) || { activationStatus: "pending" };
          }
        };
      }

      if (request === "../auth-store") {
        return {
          readAuthState() {
            return (options && options.auth) || { openid: "" };
          }
        };
      }

      if (request === "./progress-sync-meta") {
        return {
          readSyncMeta() {
            return meta;
          }
        };
      }
    }

    return originalLoad.apply(this, arguments);
  };

  delete require.cache[progressLocalSnapshotPath];

  return {
    load() {
      return require(progressLocalSnapshotPath);
    },
    restore() {
      Module._load = originalLoad;
      delete require.cache[progressLocalSnapshotPath];
      delete global.wx;
    }
  };
}

test("getLocalSnapshot combines local stores and storage-backed queues", function () {
  const mocked = withProgressLocalSnapshotMocks({
    storage: {
      monster_active_deck_v2: "deck-1",
      learningQueuesKey: { deck1: [1, 2] },
      reviewWavesKey: { deck1: ["wave-a"] }
    },
    activation: { activationStatus: "activated" },
    auth: { openid: "openid-a" },
    settings: { planSize: 10 },
    currentPlan: { deckId: "deck-1" },
    wordStates: { "deck-1::word-1": { id: "word-1" } },
    dailyHistory: { "deck-1__2026-03-20": { date: "2026-03-20" } }
  });

  try {
    const snapshotModule = mocked.load();
    const snapshot = snapshotModule.getLocalSnapshot();

    assert.equal(snapshot.activeDeckId, "deck-1");
    assert.equal(snapshot.activation.activationStatus, "activated");
    assert.equal(snapshot.auth.openid, "openid-a");
    assert.deepEqual(snapshot.learningQueues, { deck1: [1, 2] });
    assert.deepEqual(snapshot.reviewWaves, { deck1: ["wave-a"] });
  } finally {
    mocked.restore();
  }
});

test("getSyncableWordStates keeps only meaningful word progress states", function () {
  const mocked = withProgressLocalSnapshotMocks();

  try {
    const snapshotModule = mocked.load();
    const result = snapshotModule.getSyncableWordStates({
      a: { id: "a", status: 0, wrongCount: 0 },
      b: { id: "b", status: 1, wrongCount: 0 },
      c: { id: "c", status: 0, wrongCount: 2 },
      d: { id: "d", status: 0, repeatToday: true }
    });

    assert.deepEqual(result.map((item) => item.id), ["b", "c", "d"]);
  } finally {
    mocked.restore();
  }
});

test("getLocalProgressUpdatedAt uses the largest local progress timestamp", function () {
  const mocked = withProgressLocalSnapshotMocks({
    meta: { lastLocalMutationAt: 100, lastCloudSyncAt: 50 }
  });

  try {
    const snapshotModule = mocked.load();
    const updatedAt = snapshotModule.getLocalProgressUpdatedAt({
      currentPlan: { updatedAt: 200 },
      wordStates: {
        a: { status: 1, firstSeenAt: 150, lastSeenAt: 220, masteredAt: 180, lastReviewTime: 210 }
      }
    });

    assert.equal(updatedAt, 220);
  } finally {
    mocked.restore();
  }
});

test("hasMeaningfulLocalProgress reflects plan, word states, or daily history presence", function () {
  const mocked = withProgressLocalSnapshotMocks();

  try {
    const snapshotModule = mocked.load();

    assert.equal(snapshotModule.hasMeaningfulLocalProgress({
      currentPlan: null,
      wordStates: {},
      dailyHistory: {}
    }), false);

    assert.equal(snapshotModule.hasMeaningfulLocalProgress({
      currentPlan: { deckId: "deck-1" },
      wordStates: {},
      dailyHistory: {}
    }), true);
  } finally {
    mocked.restore();
  }
});
