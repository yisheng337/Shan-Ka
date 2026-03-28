const { markAuthenticated, readAuthState } = require("./auth-store");
const {
  ACTIVATION_STATUS,
  readActivationState,
  saveActivationState
} = require("./activation-store");
const {
  isCloudbaseEnabled,
  initCloudbase,
  callCloudFunction
} = require("./cloudbase/client");
const { CLOUDBASE_FUNCTIONS } = require("./cloudbase/config");

function hasOwn(source, key) {
  return Object.prototype.hasOwnProperty.call(source || {}, key);
}

function normalizeActivationPayload(payload) {
  const source = payload && typeof payload === "object" ? payload : {};
  const nested =
    source.activation && typeof source.activation === "object" ? source.activation : {};
  const hasActivationPayload =
    hasOwn(source, "activationStatus") ||
    hasOwn(source, "inviteCode") ||
    hasOwn(source, "inviteCodeId") ||
    hasOwn(source, "activatedAt") ||
    hasOwn(source, "activation") ||
    Object.keys(nested).length > 0;
  const activationStatus =
    String(source.activationStatus || nested.activationStatus).trim().toLowerCase() === "activated"
      ? ACTIVATION_STATUS.ACTIVATED
      : ACTIVATION_STATUS.PENDING;

  return {
    hasActivationPayload,
    activationStatus,
    inviteCode: String(source.inviteCode || nested.inviteCode || "").trim(),
    inviteCodeId: String(source.inviteCodeId || nested.inviteCodeId || "").trim(),
    activatedAt: Number(source.activatedAt || nested.activatedAt) || 0
  };
}

function normalizeResponsePayload(response) {
  const result = (response && response.result) || {};
  const data = (result && result.data) || {};

  return {
    success: !!result.success,
    openid: String(data.openid || "").trim(),
    unionid: String(data.unionid || "").trim(),
    appid: String(data.appid || "").trim(),
    activation: normalizeActivationPayload(data)
  };
}

function syncActivationState(activation) {
  const current = readActivationState();

  if (!activation || !activation.hasActivationPayload) {
    return {
      changed: false,
      state: current
    };
  }

  const cloudActivated = activation.activationStatus === ACTIVATION_STATUS.ACTIVATED;
  if (current.activationStatus === ACTIVATION_STATUS.ACTIVATED && !cloudActivated) {
    return {
      changed: false,
      state: current
    };
  }

  const nextState = saveActivationState({
    activationStatus: activation.activationStatus,
    inviteCode: activation.inviteCode,
    inviteCodeId: activation.inviteCodeId,
    activatedAt: activation.activatedAt,
    updatedAt: Date.now()
  });
  const changed =
    current.activationStatus !== nextState.activationStatus ||
    current.inviteCode !== nextState.inviteCode ||
    current.inviteCodeId !== nextState.inviteCodeId ||
    current.activatedAt !== nextState.activatedAt;

  return {
    changed,
    state: nextState
  };
}

async function ensureUserIdentity() {
  if (!isCloudbaseEnabled()) {
    return {
      success: false,
      skipped: true,
      reason: "cloudbase-disabled"
    };
  }

  initCloudbase();

  try {
    const response = await callCloudFunction(CLOUDBASE_FUNCTIONS.getCurrentUser, {});
    const normalized = normalizeResponsePayload(response);
    const activationResult = syncActivationState(normalized.activation);

    if (!normalized.success || !normalized.openid) {
      return {
        success: false,
        message: "identity-empty",
        activationState: activationResult.state
      };
    }

    const current = readAuthState();
    const unchanged =
      current.openid === normalized.openid &&
      current.unionid === normalized.unionid &&
      current.appid === normalized.appid;

    if (unchanged && current.loginStatus === "ready") {
      return {
        success: true,
        changed: false,
        activationChanged: activationResult.changed,
        state: current,
        activationState: activationResult.state
      };
    }

    const nextState = markAuthenticated({
      openid: normalized.openid,
      unionid: normalized.unionid,
      appid: normalized.appid
    });

    return {
      success: true,
      changed: true,
      activationChanged: activationResult.changed,
      state: nextState,
      activationState: activationResult.state
    };
  } catch (error) {
    console.warn("ensure-user-identity", error);
    return {
      success: false,
      message: "identity-error",
      error
    };
  }
}

module.exports = {
  ensureUserIdentity
};
