const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const appPath = path.resolve(__dirname, "../app.js");

function withAppBootstrapMocks(options) {
  const originalLoad = Module._load;
  const calls = {
    initCloudbase: 0,
    hydrateMonsterAssetCache: 0,
    ensureUserIdentity: 0,
    bootstrapCloudProgress: 0,
    syncCloudDeckCatalog: 0,
    syncMonsterAssetCache: 0
  };

  let capturedAppConfig = null;
  global.App = function App(config) {
    capturedAppConfig = config;
  };

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent && parent.filename === appPath) {
      if (request === "./utils/cloudbase/client") {
        return {
          initCloudbase() {
            calls.initCloudbase += 1;
          }
        };
      }

      if (request === "./utils/cloudbase/deck-sync") {
        return {
          syncCloudDeckCatalog() {
            calls.syncCloudDeckCatalog += 1;
          }
        };
      }

      if (request === "./utils/cloudbase/monster-assets") {
        return {
          hydrateMonsterAssetCache() {
            calls.hydrateMonsterAssetCache += 1;
          },
          syncMonsterAssetCache() {
            calls.syncMonsterAssetCache += 1;
          }
        };
      }

      if (request === "./utils/cloudbase/progress-sync") {
        return {
          bootstrapCloudProgress() {
            calls.bootstrapCloudProgress += 1;
            return Promise.resolve((options && options.bootstrapResult) || true);
          }
        };
      }

      if (request === "./utils/user-identity") {
        return {
          ensureUserIdentity() {
            calls.ensureUserIdentity += 1;
            if (options && options.identityReject) {
              return Promise.reject(options.identityReject);
            }

            return Promise.resolve(
              Object.prototype.hasOwnProperty.call(options || {}, "identityResult")
                ? options.identityResult
                : { success: true }
            );
          }
        };
      }
    }

    return originalLoad.apply(this, arguments);
  };

  delete require.cache[appPath];

  return {
    calls,
    load() {
      require(appPath);
      return capturedAppConfig;
    },
    restore() {
      Module._load = originalLoad;
      delete require.cache[appPath];
      delete global.App;
    }
  };
}

test("app launch keeps activation wait narrow and runs progress bootstrap in background after identity success", async function () {
  const mocked = withAppBootstrapMocks({
    identityResult: { success: true },
    bootstrapResult: "bootstrapped"
  });

  try {
    const app = mocked.load();

    app.onLaunch();

    assert.equal(mocked.calls.initCloudbase, 1);
    assert.equal(mocked.calls.hydrateMonsterAssetCache, 1);
    assert.equal(mocked.calls.syncCloudDeckCatalog, 1);
    assert.equal(mocked.calls.syncMonsterAssetCache, 1);
    assert.equal(mocked.calls.ensureUserIdentity, 1);

    const identityResult = await app.identityReadyPromise;
    const activationResult = await app.activationReadyPromise;
    const progressResult = await app.progressBootstrapPromise;

    assert.deepEqual(identityResult, { success: true });
    assert.equal(activationResult, true);
    assert.equal(progressResult, "bootstrapped");
    assert.equal(mocked.calls.bootstrapCloudProgress, 1);
  } finally {
    mocked.restore();
  }
});

test("app launch skips progress bootstrap when identity is not successful", async function () {
  const mocked = withAppBootstrapMocks({
    identityResult: { success: false }
  });

  try {
    const app = mocked.load();

    app.onLaunch();

    const activationResult = await app.activationReadyPromise;
    const progressResult = await app.progressBootstrapPromise;

    assert.equal(activationResult, false);
    assert.equal(progressResult, false);
    assert.equal(mocked.calls.bootstrapCloudProgress, 0);
  } finally {
    mocked.restore();
  }
});
