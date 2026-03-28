const ACTIVATION_STORAGE_KEY = "monster_activation_state_v1";

const ACTIVATION_STATUS = {
  PENDING: "pending",
  ACTIVATED: "activated"
};

function normalizeInviteCode(code) {
  return String(code || "")
    .trim()
    .replace(/\s+/g, "")
    .toUpperCase();
}

function readActivationState() {
  const stored = wx.getStorageSync(ACTIVATION_STORAGE_KEY);
  const source = stored && typeof stored === "object" ? stored : {};
  const activationStatus =
    source.activationStatus === ACTIVATION_STATUS.ACTIVATED
      ? ACTIVATION_STATUS.ACTIVATED
      : ACTIVATION_STATUS.PENDING;

  return {
    activationStatus,
    inviteCode: normalizeInviteCode(source.inviteCode),
    inviteCodeId: String(source.inviteCodeId || "").trim(),
    activatedAt: Number(source.activatedAt) || 0,
    updatedAt: Number(source.updatedAt) || 0
  };
}

function saveActivationState(nextState) {
  const source = nextState && typeof nextState === "object" ? nextState : {};
  const normalized = {
    activationStatus:
      source.activationStatus === ACTIVATION_STATUS.ACTIVATED
        ? ACTIVATION_STATUS.ACTIVATED
        : ACTIVATION_STATUS.PENDING,
    inviteCode: normalizeInviteCode(source.inviteCode),
    inviteCodeId: String(source.inviteCodeId || "").trim(),
    activatedAt: Number(source.activatedAt) || 0,
    updatedAt: Number(source.updatedAt) || Date.now()
  };

  if (normalized.activationStatus !== ACTIVATION_STATUS.ACTIVATED) {
    normalized.inviteCode = "";
    normalized.inviteCodeId = "";
    normalized.activatedAt = 0;
  }

  wx.setStorageSync(ACTIVATION_STORAGE_KEY, normalized);
  return normalized;
}

function markActivated(inviteCode, inviteCodeId) {
  return saveActivationState({
    activationStatus: ACTIVATION_STATUS.ACTIVATED,
    inviteCode,
    inviteCodeId,
    activatedAt: Date.now(),
    updatedAt: Date.now()
  });
}

function clearActivationState() {
  return saveActivationState({
    activationStatus: ACTIVATION_STATUS.PENDING,
    updatedAt: Date.now()
  });
}

function isActivated() {
  return readActivationState().activationStatus === ACTIVATION_STATUS.ACTIVATED;
}

module.exports = {
  ACTIVATION_STORAGE_KEY,
  ACTIVATION_STATUS,
  normalizeInviteCode,
  readActivationState,
  saveActivationState,
  markActivated,
  clearActivationState,
  isActivated
};
