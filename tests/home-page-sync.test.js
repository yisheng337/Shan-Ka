const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const homePagePath = path.resolve(__dirname, "../pages/home/home.js");

function withHomePageMocks() {
  const originalLoad = Module._load;
  let pageConfig = null;
  const calls = {
    heavy: [],
    summary: []
  };

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent && parent.filename === homePagePath) {
      if (request === "../../utils/deck-store") {
        return {
          getOfficialDecksForDisplay() {
            return [{ id: "cet4", title: "四级", cardCount: 500 }];
          },
          getStandaloneCloudDecks() {
            return [];
          },
          readCustomDecks() {
            return [];
          }
        };
      }

      if (request === "../../utils/cloudbase/deck-sync") {
        return {
          syncCloudDeckCatalog() {
            return Promise.resolve([]);
          }
        };
      }

      if (request === "../../utils/learning-store") {
        return {
          buildDeckProgress(deck) {
            calls.heavy.push(deck.id);
            return Object.assign({}, deck, { progressPercent: 10 });
          },
          buildDeckProgressSummary(deck) {
            calls.summary.push(deck.id);
            return Object.assign({}, deck, { progressPercent: 1 });
          },
          saveActiveDeckId() {},
          readActiveDeckId() {
            return "";
          }
        };
      }

      if (request === "../../utils/page-guard") {
        return {
          createGuardedPage(route, config) {
            pageConfig = config;
            return config;
          }
        };
      }
    }

    return originalLoad.apply(this, arguments);
  };

  delete require.cache[homePagePath];

  return {
    calls,
    load() {
      require(homePagePath);
      return pageConfig;
    },
    restore() {
      Module._load = originalLoad;
      delete require.cache[homePagePath];
    }
  };
}

test("home syncDeckState uses lightweight deck progress summary", function () {
  const mocked = withHomePageMocks();

  try {
    const page = mocked.load();
    const ctx = {
      setData(payload) {
        this.data = payload;
      }
    };

    page.syncDeckState.call(ctx, "");

    assert.equal(ctx.data.officialDecks[0].progressPercent, 1);
    assert.deepEqual(mocked.calls.summary, ["cet4"]);
    assert.deepEqual(mocked.calls.heavy, []);
  } finally {
    mocked.restore();
  }
});
