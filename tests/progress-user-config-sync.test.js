const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const progressUserConfigSyncPath = path.resolve(__dirname, "../utils/cloudbase/progress-user-config-sync.js");

function withProgressUserConfigSyncMocks(options) {
  const originalLoad = Module._load;
  const savedDocMaps = [];
  const callPayloads = [];

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent && parent.filename === progressUserConfigSyncPath) {
      if (request === "./mappers") {
        return {
          buildUserConfigDoc(payload) {
            return {
              userId: payload.userId,
              activeDeckId: payload.activeDeckId,
              updatedAt: payload.updatedAt
            };
          }
        };
      }

      if (request === "./config") {
        return {
          CLOUDBASE_FUNCTIONS: {
            syncUserConfig: "syncUserConfig"
          }
        };
      }

      if (request === "./client") {
        return {
          callCloudFunction(name, payload) {
            callPayloads.push([name, payload]);
            return Promise.resolve({
              result: {
                success: true,
                data: {
                  _id: (options && options.resultDocId) || "usercfg_openid-a"
                }
              }
            });
          }
        };
      }

      if (request === "./progress-doc-map") {
        return {
          readScopedDocMap() {
            return Object.assign({
              ownerOpenid: "openid-a",
              userConfigId: "",
              wordProgressIds: {},
              dailyHistoryIds: {}
            }, (options && options.docMap) || {});
          },
          saveScopedDocMap(docMap) {
            savedDocMaps.push(docMap);
            return docMap;
          }
        };
      }
    }

    return originalLoad.apply(this, arguments);
  };

  delete require.cache[progressUserConfigSyncPath];

  return {
    callPayloads,
    savedDocMaps,
    load() {
      return require(progressUserConfigSyncPath);
    },
    restore() {
      Module._load = originalLoad;
      delete require.cache[progressUserConfigSyncPath];
    }
  };
}

test("toUserConfigCloudDoc maps snapshot to sync payload with default scope", function () {
  const mocked = withProgressUserConfigSyncMocks();

  try {
    const moduleApi = mocked.load();
    const payload = moduleApi.toUserConfigCloudDoc("openid-a", {
      activeDeckId: "deck-1",
      activation: { activationStatus: "activated" },
      auth: { openid: "openid-a" },
      settings: { planSize: 10 },
      currentPlan: { deckId: "deck-1" },
      learningQueues: { deck1: [1] },
      reviewWaves: { deck1: ["wave-a"] }
    }, 123);

    assert.deepEqual(payload, {
      userId: "openid-a",
      activeDeckId: "deck-1",
      updatedAt: 123,
      scope: "default",
      activation: { activationStatus: "activated" },
      auth: { openid: "openid-a" },
      settings: { planSize: 10 },
      currentPlan: { deckId: "deck-1" },
      learningQueues: { deck1: [1] },
      reviewWaves: { deck1: ["wave-a"] }
    });
  } finally {
    mocked.restore();
  }
});

test("upsertUserConfigDoc writes returned fixed doc id back into doc map", async function () {
  const mocked = withProgressUserConfigSyncMocks({
    resultDocId: "usercfg_openid-a"
  });

  try {
    const moduleApi = mocked.load();
    const result = await moduleApi.upsertUserConfigDoc({
      openid: "openid-a",
      snapshot: {
        activeDeckId: "deck-1",
        activation: { activationStatus: "activated" },
        auth: { openid: "openid-a" },
        settings: {},
        currentPlan: null,
        learningQueues: {},
        reviewWaves: {}
      },
      updatedAt: 555
    });

    assert.equal(result, "usercfg_openid-a");
    assert.equal(mocked.callPayloads.length, 1);
    assert.equal(mocked.callPayloads[0][0], "syncUserConfig");
    assert.equal(mocked.savedDocMaps.length, 1);
    assert.equal(mocked.savedDocMaps[0].userConfigId, "usercfg_openid-a");
  } finally {
    mocked.restore();
  }
});
