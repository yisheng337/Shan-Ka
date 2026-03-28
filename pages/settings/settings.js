const { getDeckById } = require("../../utils/deck-store");
const { readActiveDeckId } = require("../../utils/learning-store");
const { readActivationState } = require("../../utils/invite-access");
const { isCloudbaseEnabled } = require("../../utils/cloudbase/client");
const { readAuthState } = require("../../utils/auth-store");
const { readMiniProgramEnvVersion, shouldShowDebugTools } = require("../../utils/runtime-env");
const { createGuardedPage } = require("../../utils/page-guard");

function maskOpenid(openid) {
  const value = String(openid || "").trim();
  if (!value) {
    return "未识别";
  }

  if (value.length <= 8) {
    return value;
  }

  return `${value.slice(0, 4)}****${value.slice(-4)}`;
}

function getSyncStageLabel() {
  if (!isCloudbaseEnabled()) {
    return "仅本地存储";
  }

  const auth = readAuthState();
  if (auth.loginStatus === "ready" && auth.openid) {
    return `CloudBase 已启用 · 账号 ${maskOpenid(auth.openid)}`;
  }

  return "CloudBase 已启用 · 账号未识别";
}

function getDeckDisplayLabel(deckId) {
  if (!deckId) {
    return "未选择";
  }

  const deck = getDeckById(deckId);
  if (!deck) {
    return "题库不存在";
  }

  return deck.title || deck.label || deck.id;
}

function getActivationLabel() {
  const state = readActivationState();
  return state.activationStatus === "activated" ? "已激活" : "待激活";
}

createGuardedPage("pages/settings/settings", {
  data: {
    activeDeckId: "未选择",
    activationLabel: "待激活",
    syncStageLabel: "仅本地存储",
    versionLabel: "2026.03 首发版",
    showDebugTools: false
  },

  onShow() {
      this.setData({
        activeDeckId: getDeckDisplayLabel(readActiveDeckId()),
        activationLabel: getActivationLabel(),
        syncStageLabel: getSyncStageLabel(),
        versionLabel: "2026.03 首发版",
        showDebugTools: shouldShowDebugTools(readMiniProgramEnvVersion())
      });
  },

  handleOpenPrivacy() {
    wx.navigateTo({ url: "/pages/privacy/index" });
  },

  handleOpenAgreement() {
    wx.navigateTo({ url: "/pages/agreement/index" });
  },

  handleOpenDebug() {
    if (!this.data.showDebugTools) {
      return;
    }

    wx.navigateTo({ url: "/pages/debug/debug" });
  }
});
