const {
  isCloudbaseEnabled,
  initCloudbase,
  callCloudFunction
} = require("./cloudbase/client");
const { CLOUDBASE_FUNCTIONS } = require("./cloudbase/config");
const {
  ACTIVATION_STATUS,
  normalizeInviteCode,
  readActivationState,
  markActivated,
  isActivated
} = require("./activation-store");
const { ensureUserIdentity } = require("./user-identity");
const {
  ROUTES,
  PUBLIC_ROUTES,
  TAB_ROUTES,
  toPageUrl
} = require("./route-config");

let redirecting = false;
let activationRecoveryPromise = null;
const REDIRECT_RESET_DELAY = 220;
const INVITE_MESSAGES = Object.freeze({
  emptyCode: "请输入邀请码",
  alreadyActivated: "当前账号已激活",
  cloudDisabled: "CloudBase 未启用，当前无法校验邀请码",
  verifyFailed: "邀请码校验失败",
  verifyFailedRetry: "邀请码校验失败，请稍后再试",
  activateSuccess: "激活成功"
});

function buildActivationResult(success, message, state) {
  const result = {
    success: !!success,
    message
  };

  if (typeof state !== "undefined") {
    result.state = state;
  }

  return result;
}

function getPendingActivationPromise() {
  const app = typeof getApp === "function" ? getApp() : null;
  return app && app.activationReadyPromise;
}

function getCurrentRoute(route) {
  if (route) {
    return route;
  }

  const pages = getCurrentPages();
  const currentPage = pages[pages.length - 1];
  return (currentPage && currentPage.route) || "";
}

function canSkipInviteRedirect(route) {
  return !route || PUBLIC_ROUTES[route];
}

function recoverActivationState() {
  if (isActivated()) {
    return Promise.resolve(true);
  }

  if (activationRecoveryPromise) {
    return activationRecoveryPromise;
  }

  activationRecoveryPromise = Promise.resolve(ensureUserIdentity())
    .then((result) => {
      if (result && result.success === true && isActivated()) {
        return true;
      }

      return false;
    })
    .catch((error) => {
      console.warn("recover-user-identity", error);
      return false;
    })
    .finally(() => {
      activationRecoveryPromise = null;
    });

  return activationRecoveryPromise;
}

function waitForActivationBootstrap() {
  const pendingPromise = getPendingActivationPromise();

  if (!pendingPromise || typeof pendingPromise.then !== "function") {
    return recoverActivationState();
  }

  return pendingPromise
    .catch(() => false)
    .then((bootstrapReady) => {
      if (isActivated()) {
        return bootstrapReady;
      }

      return recoverActivationState().then((recovered) => recovered || bootstrapReady);
    });
}

function getInvitePageUrl(route) {
  const from = route ? `?from=${encodeURIComponent(route)}` : "";
  return `${toPageUrl(ROUTES.invite)}${from}`;
}

function redirectToInvite(route) {
  if (redirecting) {
    return true;
  }

  const currentRoute = getCurrentRoute(route);

  if (canSkipInviteRedirect(currentRoute)) {
    return false;
  }

  redirecting = true;
  const finish = () => {
    setTimeout(() => {
      redirecting = false;
    }, REDIRECT_RESET_DELAY);
  };
  const url = getInvitePageUrl(currentRoute);

  if (TAB_ROUTES[currentRoute]) {
    wx.reLaunch({ url, complete: finish });
    return true;
  }

  wx.redirectTo({ url, complete: finish });
  return true;
}

function guardRouteAccess(route) {
  return waitForActivationBootstrap().then(() => {
    if (PUBLIC_ROUTES[route] || isActivated()) {
      return false;
    }

    return redirectToInvite(route);
  });
}

async function activateWithInviteCode(inviteCode) {
  const normalizedCode = normalizeInviteCode(inviteCode);

  if (!normalizedCode) {
    return buildActivationResult(false, INVITE_MESSAGES.emptyCode);
  }

  await waitForActivationBootstrap();

  const currentState = readActivationState();
  if (currentState.activationStatus === ACTIVATION_STATUS.ACTIVATED) {
    return buildActivationResult(true, INVITE_MESSAGES.alreadyActivated, currentState);
  }

  if (!isCloudbaseEnabled()) {
    return buildActivationResult(false, INVITE_MESSAGES.cloudDisabled);
  }

  try {
    initCloudbase();
    const response = await callCloudFunction(CLOUDBASE_FUNCTIONS.activateInviteCode, {
      inviteCode: normalizedCode
    });
    const result = response && response.result;

    if (!result || result.success !== true) {
      return buildActivationResult(false, (result && result.message) || INVITE_MESSAGES.verifyFailed);
    }

    const cloudState = markActivated(
      (result.data && result.data.inviteCode) || normalizedCode,
      (result.data && result.data.inviteCodeId) || ""
    );

    return buildActivationResult(true, result.message || INVITE_MESSAGES.activateSuccess, cloudState);
  } catch (error) {
    console.warn("invite-activation", error);
    return buildActivationResult(false, INVITE_MESSAGES.verifyFailedRetry);
  }
}

module.exports = {
  PUBLIC_ROUTES,
  waitForActivationBootstrap,
  guardRouteAccess,
  redirectToInvite,
  activateWithInviteCode,
  readActivationState,
  isActivated
};
