const { CLOUDBASE_ENABLED, CLOUDBASE_ENV_ID } = require("./config");

let initialized = false;

function isCloudbaseEnabled() {
  return !!(CLOUDBASE_ENABLED && CLOUDBASE_ENV_ID);
}

function initCloudbase() {
  if (initialized || !isCloudbaseEnabled()) {
    return false;
  }

  if (!wx.cloud || typeof wx.cloud.init !== "function") {
    return false;
  }

  wx.cloud.init({
    env: CLOUDBASE_ENV_ID,
    traceUser: true
  });

  initialized = true;
  return true;
}

function assertCloudbaseReady() {
  if (!isCloudbaseEnabled()) {
    throw new Error("CloudBase is not enabled.");
  }

  if (!initialized) {
    initCloudbase();
  }

  if (!wx.cloud || typeof wx.cloud.callFunction !== "function") {
    throw new Error("wx.cloud.callFunction is unavailable.");
  }
}

function getCloudDatabase() {
  assertCloudbaseReady();

  if (!wx.cloud || typeof wx.cloud.database !== "function") {
    throw new Error("wx.cloud.database is unavailable.");
  }

  return wx.cloud.database();
}

function callCloudFunction(name, data) {
  assertCloudbaseReady();

  return wx.cloud.callFunction({
    name,
    data: data || {}
  });
}

module.exports = {
  isCloudbaseEnabled,
  initCloudbase,
  getCloudDatabase,
  callCloudFunction
};
