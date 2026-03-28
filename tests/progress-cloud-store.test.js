const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const progressCloudStorePath = path.resolve(__dirname, "../utils/cloudbase/progress-cloud-store.js");

function withProgressCloudStoreMocks(options) {
  const originalLoad = Module._load;
  const whereCalls = [];
  const docCalls = [];
  const collectionCalls = [];

  const db = {
    collection(name) {
      collectionCalls.push(name);
      return (options && options.collection) || {};
    }
  };

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent && parent.filename === progressCloudStorePath) {
      if (request === "../auth-store") {
        return {
          readAuthState() {
            return { openid: (options && options.openid) || "" };
          }
        };
      }

      if (request === "./config") {
        return {
          CLOUDBASE_COLLECTIONS: {
            userConfig: "user_config",
            wordProgress: "word_progress"
          }
        };
      }

      if (request === "./client") {
        return {
          getCloudDatabase() {
            return db;
          }
        };
      }

      if (request === "./progress-user-config-sync") {
        return {
          getUserConfigDocId(openid) {
            return `usercfg_${openid}`;
          }
        };
      }
    }

    return originalLoad.apply(this, arguments);
  };

  delete require.cache[progressCloudStorePath];

  return {
    collectionCalls,
    docCalls,
    whereCalls,
    load() {
      return require(progressCloudStorePath);
    },
    restore() {
      Module._load = originalLoad;
      delete require.cache[progressCloudStorePath];
    }
  };
}

test("fetchAllFromCollection paginates until batch size is smaller than page size", async function () {
  const mocked = withProgressCloudStoreMocks();

  try {
    const moduleApi = mocked.load();
    const pages = [
      Array.from({ length: 100 }, (_, index) => ({ _id: `doc-${index}` })),
      [{ _id: "doc-100" }]
    ];
    let callIndex = 0;
    const collection = {
      skip() {
        return this;
      },
      limit() {
        return this;
      },
      get() {
        return Promise.resolve({ data: pages[callIndex++] || [] });
      }
    };

    const result = await moduleApi.fetchAllFromCollection(collection);

    assert.equal(result.length, 101);
    assert.equal(result[0]._id, "doc-0");
    assert.equal(result[100]._id, "doc-100");
  } finally {
    mocked.restore();
  }
});

test("findDocsByCurrentUser queries userId and _openid then dedupes by _id", async function () {
  const collection = {
    where(query) {
      return {
        skip() {
          return this;
        },
        limit() {
          return this;
        },
        get() {
          if (query.userId) {
            return Promise.resolve({ data: [{ _id: "a" }, { _id: "b" }] });
          }

          return Promise.resolve({ data: [{ _id: "b" }, { _id: "c" }] });
        }
      };
    }
  };
  const mocked = withProgressCloudStoreMocks({
    openid: "openid-a",
    collection
  });

  try {
    const moduleApi = mocked.load();
    const result = await moduleApi.findDocsByCurrentUser(collection, { deckId: "deck-1" });

    assert.deepEqual(result.map((item) => item._id), ["a", "b", "c"]);
  } finally {
    mocked.restore();
  }
});

test("getFixedUserConfigDoc reads fixed user config doc by openid", async function () {
  const collection = {
    doc(id) {
      return {
        get() {
          return Promise.resolve({ data: { _id: id, scope: "default" } });
        }
      };
    }
  };
  const mocked = withProgressCloudStoreMocks();

  try {
    const moduleApi = mocked.load();
    const result = await moduleApi.getFixedUserConfigDoc(collection, "openid-a");

    assert.deepEqual(result, {
      _id: "usercfg_openid-a",
      scope: "default"
    });
  } finally {
    mocked.restore();
  }
});

test("getCollection maps logical name to configured collection name", function () {
  const mocked = withProgressCloudStoreMocks();

  try {
    const moduleApi = mocked.load();
    moduleApi.getCollection("wordProgress");

    assert.deepEqual(mocked.collectionCalls, ["word_progress"]);
  } finally {
    mocked.restore();
  }
});
