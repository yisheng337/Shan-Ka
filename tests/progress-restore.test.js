const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const progressRestorePath = path.resolve(__dirname, "../utils/cloudbase/progress-restore.js");

function withProgressRestoreMocks(options) {
  const originalLoad = Module._load;
  const storage = {};
  const savedAuthStates = [];
  const savedActivationStates = [];
  const savedDocMaps = [];
  const savedSyncMetas = [];
  const callPayloads = [];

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

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent && parent.filename === progressRestorePath) {
      if (request === "../plan-store") {
        return {
          STORAGE_KEYS: {
            settings: "settingsKey",
            currentPlan: "currentPlanKey",
            wordStates: "wordStatesKey",
            dailyHistory: "dailyHistoryKey",
            learningQueues: "learningQueuesKey",
            reviewWaves: "reviewWavesKey"
          }
        };
      }

      if (request === "../activation-store") {
        return {
          readActivationState() {
            return (options && options.localActivation) || { activationStatus: "pending" };
          },
          saveActivationState(state) {
            savedActivationStates.push(state);
            return state;
          }
        };
      }

      if (request === "../auth-store") {
        return {
          readAuthState() {
            return { openid: (options && options.openid) || "" };
          },
          saveAuthState(state) {
            savedAuthStates.push(state);
            return state;
          }
        };
      }

      if (request === "./progress-doc-map") {
        return {
          buildHistoryKey(deckId, date) {
            return `${deckId}__${date}`;
          },
          buildWordStateKey(deckId, wordId) {
            return `${deckId}::${wordId}`;
          },
          readScopedDocMap() {
            return {
              ownerOpenid: (options && options.openid) || "",
              userConfigId: "",
              wordProgressIds: {},
              dailyHistoryIds: {}
            };
          },
          saveScopedDocMap(docMap) {
            savedDocMaps.push(docMap);
            return docMap;
          }
        };
      }

      if (request === "./progress-user-config") {
        return {
          getNormalizedActivation(doc) {
            const source = doc || {};
            const nested = source.activation || {};
            const activationStatus =
              String(source.activationStatus || nested.activationStatus || "").toLowerCase() === "activated"
                ? "activated"
                : "pending";

            return {
              activationStatus,
              inviteCode: source.inviteCode || nested.inviteCode || "",
              inviteCodeId: source.inviteCodeId || nested.inviteCodeId || "",
              activatedAt: Number(source.activatedAt || nested.activatedAt) || 0,
              updatedAt: Number(source.updatedAt || nested.updatedAt) || 0
            };
          }
        };
      }

      if (request === "./progress-sync-meta") {
        return {
          saveSyncMeta(meta) {
            savedSyncMetas.push(meta);
            return meta;
          }
        };
      }

      if (request === "./config") {
        return {
          CLOUDBASE_FUNCTIONS: {
            getProgressSnapshot: "getProgressSnapshot"
          }
        };
      }

      if (request === "./client") {
        return {
          callCloudFunction(name, payload) {
            callPayloads.push([name, payload]);
            return Promise.resolve((options && options.cloudResponse) || {
              result: {
                success: true,
                data: {}
              }
            });
          }
        };
      }
    }

    return originalLoad.apply(this, arguments);
  };

  delete require.cache[progressRestorePath];

  return {
    callPayloads,
    savedActivationStates,
    savedAuthStates,
    savedDocMaps,
    savedSyncMetas,
    storage,
    load() {
      return require(progressRestorePath);
    },
    restore() {
      Module._load = originalLoad;
      delete require.cache[progressRestorePath];
      delete global.wx;
    }
  };
}

test("fetchCloudSnapshot normalizes cloud function payload shape", async function () {
  const mocked = withProgressRestoreMocks({
    openid: "openid-a",
    cloudResponse: {
      result: {
        success: true,
        data: {
          userConfigDoc: { _id: "usercfg_openid-a" },
          wordProgressDocs: [{ _id: "w1" }],
          dailyHistoryDocs: [{ _id: "h1" }]
        }
      }
    }
  });

  try {
    const moduleApi = mocked.load();
    const result = await moduleApi.fetchCloudSnapshot("openid-a");

    assert.deepEqual(result, {
      userConfigDoc: { _id: "usercfg_openid-a" },
      wordProgressDocs: [{ _id: "w1" }],
      dailyHistoryDocs: [{ _id: "h1" }]
    });
    assert.deepEqual(mocked.callPayloads[0], ["getProgressSnapshot", {}]);
  } finally {
    mocked.restore();
  }
});

test("applyCloudSnapshotToLocal restores storage, doc map, and sync meta", function () {
  const mocked = withProgressRestoreMocks({
    openid: "openid-a",
    localActivation: { activationStatus: "pending" }
  });
  const originalNow = Date.now;
  Date.now = function () {
    return 999;
  };

  try {
    const moduleApi = mocked.load();
    moduleApi.applyCloudSnapshotToLocal({
      userConfigDoc: {
        _id: "usercfg_openid-a",
        activeDeckId: "deck-1",
        activationStatus: "activated",
        inviteCode: "IELTS2026A",
        inviteCodeId: "invite-1",
        activatedAt: 123,
        updatedAt: 555,
        auth: {
          openid: "openid-a",
          lastLoginAt: 444
        },
        settings: { planSize: 10 },
        currentPlan: { deckId: "deck-1" },
        learningQueues: { deck1: [1] },
        reviewWaves: { deck1: ["wave-a"] }
      },
      wordProgressDocs: [
        {
          _id: "word-doc-1",
          deckId: "deck-1",
          wordId: "word-1",
          word: "sustain",
          status: 1
        }
      ],
      dailyHistoryDocs: [
        {
          _id: "history-doc-1",
          deckId: "deck-1",
          date: "2026-03-20",
          learnedCount: 3
        }
      ]
    });

    assert.equal(mocked.storage.settingsKey.planSize, 10);
    assert.equal(mocked.storage.currentPlanKey.deckId, "deck-1");
    assert.equal(mocked.storage.wordStatesKey["deck-1::word-1"].id, "word-1");
    assert.equal(mocked.storage.dailyHistoryKey["deck-1__2026-03-20"].date, "2026-03-20");
    assert.equal(mocked.storage.monster_active_deck_v2, "deck-1");
    assert.equal(mocked.savedActivationStates[0].activationStatus, "activated");
    assert.equal(mocked.savedAuthStates[0].openid, "openid-a");
    assert.equal(mocked.savedDocMaps[0].userConfigId, "usercfg_openid-a");
    assert.equal(mocked.savedDocMaps[0].wordProgressIds["deck-1::word-1"], "word-doc-1");
    assert.equal(mocked.savedDocMaps[0].dailyHistoryIds["deck-1__2026-03-20"], "history-doc-1");
    assert.deepEqual(mocked.savedSyncMetas[0], {
      lastLocalMutationAt: 555,
      lastCloudSyncAt: 555
    });
  } finally {
    Date.now = originalNow;
    mocked.restore();
  }
});
