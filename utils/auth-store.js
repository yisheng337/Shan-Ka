const AUTH_STORAGE_KEY = "monster_auth_state_v1";

const LOGIN_STATUS = {
  UNKNOWN: "unknown",
  READY: "ready"
};

function normalizeString(value) {
  return String(value || "").trim();
}

function readAuthState() {
  const stored = wx.getStorageSync(AUTH_STORAGE_KEY);
  const source = stored && typeof stored === "object" ? stored : {};
  const openid = normalizeString(source.openid);

  return {
    loginStatus: openid ? LOGIN_STATUS.READY : LOGIN_STATUS.UNKNOWN,
    openid,
    unionid: normalizeString(source.unionid),
    appid: normalizeString(source.appid),
    sessionKey: normalizeString(source.sessionKey),
    lastLoginAt: Number(source.lastLoginAt) || 0,
    updatedAt: Number(source.updatedAt) || 0
  };
}

function saveAuthState(nextState) {
  const source = nextState && typeof nextState === "object" ? nextState : {};
  const normalized = {
    openid: normalizeString(source.openid),
    unionid: normalizeString(source.unionid),
    appid: normalizeString(source.appid),
    sessionKey: normalizeString(source.sessionKey),
    lastLoginAt: Number(source.lastLoginAt) || Date.now(),
    updatedAt: Number(source.updatedAt) || Date.now()
  };

  normalized.loginStatus = normalized.openid
    ? LOGIN_STATUS.READY
    : LOGIN_STATUS.UNKNOWN;

  wx.setStorageSync(AUTH_STORAGE_KEY, normalized);
  return normalized;
}

function markAuthenticated(payload) {
  const source = payload && typeof payload === "object" ? payload : {};
  return saveAuthState({
    openid: source.openid,
    unionid: source.unionid,
    appid: source.appid,
    sessionKey: source.sessionKey,
    lastLoginAt: Date.now(),
    updatedAt: Date.now()
  });
}

module.exports = {
  AUTH_STORAGE_KEY,
  LOGIN_STATUS,
  readAuthState,
  saveAuthState,
  markAuthenticated
};
