const { initCloudbase } = require("./utils/cloudbase/client");
const { syncCloudDeckCatalog } = require("./utils/cloudbase/deck-sync");
const {
  hydrateMonsterAssetCache,
  syncMonsterAssetCache
} = require("./utils/cloudbase/monster-assets");
const { bootstrapCloudProgress } = require("./utils/cloudbase/progress-sync");
const { ensureUserIdentity } = require("./utils/user-identity");

App({
  onLaunch() {
    initCloudbase();
    hydrateMonsterAssetCache();
    this.identityReadyPromise = Promise.resolve(ensureUserIdentity())
      .catch((error) => {
        console.warn("bootstrap-user-identity", error);
        return false;
      });
    this.activationReadyPromise = this.identityReadyPromise
      .then((identityResult) => !!(identityResult && identityResult.success === true))
      .catch((error) => {
        console.warn("bootstrap-activation-ready", error);
        return false;
      });
    this.progressBootstrapPromise = this.identityReadyPromise
      .then((identityResult) => {
        if (!identityResult || identityResult.success !== true) {
          return false;
        }

        return bootstrapCloudProgress();
      })
      .catch((error) => {
        console.warn("bootstrap-cloud-progress", error);
        return false;
      });
    syncCloudDeckCatalog();
    syncMonsterAssetCache();
  }
});
