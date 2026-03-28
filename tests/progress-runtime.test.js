const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const progressSyncPath = path.resolve(__dirname, "../utils/cloudbase/progress-sync.js");

function withProgressRuntimeMocks(options) {
  const originalLoad = Module._load;
  const cloudCalls = [];
  const noteCalls = [];
  const restoreCalls = [];
  const upsertCalls = [];

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent && parent.filename === progressSyncPath) {
      if (request === "./config") {
        return {
          CLOUDBASE_FUNCTIONS: {
            syncProgress: "syncProgress"
          }
        };
      }

      if (request === "./client") {
        return {
          isCloudbaseEnabled() {
            return options && options.cloudEnabled !== false;
          },
          initCloudbase() {},
          callCloudFunction(name, payload) {
            cloudCalls.push([name, payload]);
            return Promise.resolve({
              result: {
                success: true,
                data: {}
              }
            });
          }
        };
      }

      if (request === "./progress-cloud-store") {
        return {
          getCurrentOpenid() {
            return (options && options.openid) || "openid-a";
          }
        };
      }

      if (request === "./progress-local-snapshot") {
        return {
          getLocalProgressUpdatedAt(snapshot) {
            return (options && options.localUpdatedAt) || 0;
          },
          getLocalSnapshot() {
            return (options && options.localSnapshot) || {};
          },
          getSyncableWordStates(wordStates) {
            const values = Object.keys(wordStates || {}).map((key) => wordStates[key]);
            return values.filter(Boolean);
          },
          hasMeaningfulLocalProgress() {
            return !!(options && options.hasLocal);
          }
        };
      }

      if (request === "./progress-sync-meta") {
        return {
          touchLocalMutation() {},
          noteCloudSyncSuccess(value) {
            noteCalls.push(value);
            return value;
          }
        };
      }

      if (request === "./progress-user-config-sync") {
        return {
          upsertUserConfigDoc(payload) {
            upsertCalls.push(payload);
            return Promise.resolve("usercfg_openid-a");
          }
        };
      }

      if (request === "./progress-restore") {
        return {
          applyCloudSnapshotToLocal(snapshot) {
            restoreCalls.push(snapshot);
          },
          fetchCloudSnapshot() {
            return Promise.resolve((options && options.cloudSnapshot) || {
              userConfigDoc: null,
              wordProgressDocs: [],
              dailyHistoryDocs: []
            });
          }
        };
      }

      if (request === "./progress-doc-map") {
        return {
          buildWordStateKey(deckId, wordId) {
            return `${deckId}::${wordId}`;
          }
        };
      }
    }

    return originalLoad.apply(this, arguments);
  };

  delete require.cache[progressSyncPath];

  return {
    cloudCalls,
    noteCalls,
    restoreCalls,
    upsertCalls,
    load() {
      return require(progressSyncPath);
    },
    restore() {
      Module._load = originalLoad;
      delete require.cache[progressSyncPath];
    }
  };
}

test("bootstrapCloudProgress pushes full snapshot when cloud is empty but local progress exists", async function () {
  const mocked = withProgressRuntimeMocks({
    hasLocal: true,
    localSnapshot: {
      wordStates: {
        "deck-1::word-1": { deckId: "deck-1", id: "word-1" }
      },
      dailyHistory: {}
    },
    cloudSnapshot: {
      userConfigDoc: null,
      wordProgressDocs: [],
      dailyHistoryDocs: []
    }
  });
  const originalNow = Date.now;
  Date.now = function () {
    return 123;
  };

  try {
    const runtime = mocked.load();
    const result = await runtime.bootstrapCloudProgress();

    assert.equal(result, true);
    assert.equal(mocked.cloudCalls.length, 1);
    assert.equal(mocked.cloudCalls[0][0], "syncProgress");
    assert.equal(mocked.cloudCalls[0][1].action, "full");
    assert.equal(mocked.upsertCalls.length, 1);
    assert.deepEqual(mocked.noteCalls, [123]);
  } finally {
    Date.now = originalNow;
    mocked.restore();
  }
});

test("bootstrapCloudProgress restores cloud snapshot when local progress is empty", async function () {
  const cloudSnapshot = {
    userConfigDoc: { updatedAt: 500 },
    wordProgressDocs: [{ _id: "w1" }],
    dailyHistoryDocs: []
  };
  const mocked = withProgressRuntimeMocks({
    hasLocal: false,
    localSnapshot: {
      wordStates: {},
      dailyHistory: {}
    },
    cloudSnapshot
  });

  try {
    const runtime = mocked.load();
    const result = await runtime.bootstrapCloudProgress();

    assert.equal(result, true);
    assert.deepEqual(mocked.restoreCalls, [cloudSnapshot]);
    assert.equal(mocked.cloudCalls.length, 0);
  } finally {
    mocked.restore();
  }
});
