const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const deckSyncPath = path.resolve(__dirname, "../utils/cloudbase/deck-sync.js");

function withDeckSyncMocks(overrides) {
  const originalLoad = Module._load;
  const warnCalls = [];
  const deckStore = {
    readCloudDecks() {
      return ["local-decks"];
    },
    saveCloudDecks() {}
  };
  const client = Object.assign({
    isCloudbaseEnabled() {
      return true;
    },
    getCloudDatabase() {
      return {
        collection() {
          return {
            skip() {
              return this;
            },
            limit() {
              return this;
            },
            get() {
              return Promise.resolve({ data: [] });
            }
          };
        }
      };
    }
  }, overrides || {});

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent && parent.filename === deckSyncPath) {
      if (request === "./config") {
        return { CLOUDBASE_COLLECTIONS: { deckCatalog: "deck_catalog" } };
      }

      if (request === "./client") {
        return client;
      }

      if (request === "../deck-store") {
        return deckStore;
      }
    }

    return originalLoad.apply(this, arguments);
  };

  delete require.cache[deckSyncPath];
  const originalWarn = console.warn;
  console.warn = function mockedWarn() {
    warnCalls.push(Array.from(arguments));
  };

  return {
    warnCalls,
    load() {
      return require(deckSyncPath);
    },
    restore() {
      console.warn = originalWarn;
      Module._load = originalLoad;
      delete require.cache[deckSyncPath];
    }
  };
}

test("syncCloudDeckCatalog logs and falls back when database init fails", async function () {
  const mocked = withDeckSyncMocks({
    getCloudDatabase() {
      throw new Error("db-init-failed");
    }
  });

  try {
    const deckSync = mocked.load();
    const result = await deckSync.syncCloudDeckCatalog();

    assert.deepEqual(result, ["local-decks"]);
    assert.equal(mocked.warnCalls.length, 1);
    assert.equal(mocked.warnCalls[0][0], "sync-cloud-deck-db");
  } finally {
    mocked.restore();
  }
});

test("syncCloudDeckCatalog logs and falls back when cloud fetch fails", async function () {
  const mocked = withDeckSyncMocks({
    getCloudDatabase() {
      return {
        collection() {
          return {
            skip() {
              return this;
            },
            limit() {
              return this;
            },
            get() {
              return Promise.reject(new Error("cloud-fetch-failed"));
            }
          };
        }
      };
    }
  });

  try {
    const deckSync = mocked.load();
    const result = await deckSync.syncCloudDeckCatalog();

    assert.deepEqual(result, ["local-decks"]);
    assert.equal(mocked.warnCalls.length, 1);
    assert.equal(mocked.warnCalls[0][0], "sync-cloud-deck-fetch");
  } finally {
    mocked.restore();
  }
});
