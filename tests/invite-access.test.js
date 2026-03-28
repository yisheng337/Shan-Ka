const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const inviteAccessPath = path.resolve(__dirname, "../utils/invite-access.js");

function withInviteAccessMocks(options) {
  const originalLoad = Module._load;
  const calls = {
    initCloudbase: 0,
    callCloudFunction: [],
    markActivated: [],
    reLaunch: [],
    redirectTo: []
  };

  global.wx = {
    reLaunch(payload) {
      calls.reLaunch.push(payload);
      if (payload && typeof payload.complete === "function") {
        payload.complete();
      }
    },
    redirectTo(payload) {
      calls.redirectTo.push(payload);
      if (payload && typeof payload.complete === "function") {
        payload.complete();
      }
    }
  };
  global.getApp = function getApp() {
    return (options && options.app) || null;
  };
  global.getCurrentPages = function getCurrentPages() {
    return (options && options.pages) || [];
  };

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent && parent.filename === inviteAccessPath) {
      if (request === "./cloudbase/client") {
        return {
          isCloudbaseEnabled() {
            return !options || options.cloudEnabled !== false;
          },
          initCloudbase() {
            calls.initCloudbase += 1;
          },
          callCloudFunction(name, payload) {
            calls.callCloudFunction.push([name, payload]);
            return Promise.resolve(
              (options && options.cloudResponse) || {
                result: {
                  success: true,
                  data: {
                    inviteCode: payload.inviteCode,
                    inviteCodeId: "invite-id"
                  }
                }
              }
            );
          }
        };
      }

      if (request === "./cloudbase/config") {
        return {
          CLOUDBASE_FUNCTIONS: {
            activateInviteCode: "activateInviteCode"
          }
        };
      }

      if (request === "./activation-store") {
        return {
          ACTIVATION_STATUS: {
            ACTIVATED: "activated"
          },
          normalizeInviteCode(code) {
            return String(code || "").trim().toUpperCase();
          },
          readActivationState() {
            return (options && options.activationState) || {
              activationStatus: "pending"
            };
          },
          markActivated(inviteCode, inviteCodeId) {
            const state = {
              activationStatus: "activated",
              inviteCode,
              inviteCodeId
            };
            calls.markActivated.push(state);
            return state;
          },
          isActivated() {
            return !!(options && options.isActivated);
          }
        };
      }

      if (request === "./user-identity") {
        return {
          ensureUserIdentity() {
            return Promise.resolve(
              (options && options.identityResult) || {
                success: true
              }
            );
          }
        };
      }

      if (request === "./route-config") {
        return {
          ROUTES: {
            invite: "pages/invite/index"
          },
          PUBLIC_ROUTES: {
            "pages/boot/index": true
          },
          TAB_ROUTES: {
            "pages/home/home": true
          },
          toPageUrl(route) {
            return `/${route}`;
          }
        };
      }
    }

    return originalLoad.apply(this, arguments);
  };

  delete require.cache[inviteAccessPath];

  return {
    calls,
    load() {
      return require(inviteAccessPath);
    },
    restore() {
      Module._load = originalLoad;
      delete require.cache[inviteAccessPath];
      delete global.wx;
      delete global.getApp;
      delete global.getCurrentPages;
    }
  };
}

test("activateWithInviteCode returns validation message for empty invite code", async function () {
  const mocked = withInviteAccessMocks();

  try {
    const inviteAccess = mocked.load();
    const result = await inviteAccess.activateWithInviteCode("   ");

    assert.deepEqual(result, {
      success: false,
      message: "请输入邀请码"
    });
    assert.equal(mocked.calls.callCloudFunction.length, 0);
  } finally {
    mocked.restore();
  }
});

test("activateWithInviteCode returns current activated state without cloud call", async function () {
  const currentState = {
    activationStatus: "activated",
    inviteCode: "IELTS2026A",
    inviteCodeId: "id-1"
  };
  const mocked = withInviteAccessMocks({
    activationState: currentState
  });

  try {
    const inviteAccess = mocked.load();
    const result = await inviteAccess.activateWithInviteCode("IELTS2026A");

    assert.deepEqual(result, {
      success: true,
      message: "当前账号已激活",
      state: currentState
    });
    assert.equal(mocked.calls.callCloudFunction.length, 0);
  } finally {
    mocked.restore();
  }
});

test("activateWithInviteCode uses default success message and marks activation", async function () {
  const mocked = withInviteAccessMocks({
    cloudResponse: {
      result: {
        success: true,
        data: {
          inviteCode: "IELTS2026A",
          inviteCodeId: "id-1"
        }
      }
    }
  });

  try {
    const inviteAccess = mocked.load();
    const result = await inviteAccess.activateWithInviteCode("IELTS2026A");

    assert.deepEqual(result, {
      success: true,
      message: "激活成功",
      state: {
        activationStatus: "activated",
        inviteCode: "IELTS2026A",
        inviteCodeId: "id-1"
      }
    });
    assert.equal(mocked.calls.initCloudbase, 1);
    assert.equal(mocked.calls.callCloudFunction.length, 1);
  } finally {
    mocked.restore();
  }
});

test("guardRouteAccess redirects tab routes with reLaunch", async function () {
  const mocked = withInviteAccessMocks({
    pages: [{ route: "pages/home/home" }]
  });

  try {
    const inviteAccess = mocked.load();
    const blocked = await inviteAccess.guardRouteAccess("pages/home/home");

    assert.equal(blocked, true);
    assert.equal(mocked.calls.reLaunch.length, 1);
    assert.equal(mocked.calls.redirectTo.length, 0);
    assert.equal(mocked.calls.reLaunch[0].url, "/pages/invite/index?from=pages%2Fhome%2Fhome");
  } finally {
    mocked.restore();
  }
});
