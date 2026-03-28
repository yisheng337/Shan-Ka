const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const progressDocMapPath = path.resolve(__dirname, "../utils/cloudbase/progress-doc-map.js");

function withProgressDocMapMocks(openid) {
  const originalLoad = Module._load;
  const storage = {};

  global.wx = {
    getStorageSync(key) {
      return storage[key];
    },
    setStorageSync(key, value) {
      storage[key] = value;
    }
  };

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent && parent.filename === progressDocMapPath) {
      if (request === "../auth-store") {
        return {
          readAuthState() {
            return { openid: openid || "" };
          }
        };
      }
    }

    return originalLoad.apply(this, arguments);
  };

  delete require.cache[progressDocMapPath];

  return {
    storage,
    load() {
      return require(progressDocMapPath);
    },
    restore() {
      Module._load = originalLoad;
      delete require.cache[progressDocMapPath];
      delete global.wx;
    }
  };
}

test("readDocMap resets mismatched owner to current openid", function () {
  const mocked = withProgressDocMapMocks("openid-a");

  try {
    mocked.storage.monster_cloud_doc_map_v1 = {
      ownerOpenid: "openid-b",
      userConfigId: "usercfg_old",
      wordProgressIds: { stale: "1" },
      dailyHistoryIds: { stale: "2" }
    };

    const progressDocMap = mocked.load();
    const docMap = progressDocMap.readDocMap();

    assert.deepEqual(docMap, {
      ownerOpenid: "openid-a",
      userConfigId: "",
      wordProgressIds: {},
      dailyHistoryIds: {}
    });
  } finally {
    mocked.restore();
  }
});

test("saveScopedDocMap normalizes owner before persisting", function () {
  const mocked = withProgressDocMapMocks("openid-a");

  try {
    const progressDocMap = mocked.load();
    const saved = progressDocMap.saveScopedDocMap({
      ownerOpenid: "",
      userConfigId: "usercfg_123",
      wordProgressIds: { key: "doc1" },
      dailyHistoryIds: {}
    });

    assert.equal(saved.ownerOpenid, "openid-a");
    assert.equal(mocked.storage.monster_cloud_doc_map_v1.ownerOpenid, "openid-a");
    assert.equal(mocked.storage.monster_cloud_doc_map_v1.userConfigId, "usercfg_123");
  } finally {
    mocked.restore();
  }
});

test("doc map helpers build stable local keys", function () {
  const mocked = withProgressDocMapMocks("openid-a");

  try {
    const progressDocMap = mocked.load();

    assert.equal(progressDocMap.buildWordStateKey("deck-1", "word-1"), "deck-1::word-1");
    assert.equal(progressDocMap.buildHistoryKey("deck-1", "2026-03-20"), "deck-1__2026-03-20");
  } finally {
    mocked.restore();
  }
});
