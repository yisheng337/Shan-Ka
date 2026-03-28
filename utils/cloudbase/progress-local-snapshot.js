const localProgressStore = require("../plan-store");
const { readActivationState } = require("../activation-store");
const { readAuthState } = require("../auth-store");
const { readSyncMeta } = require("./progress-sync-meta");

const ACTIVE_DECK_KEY = "monster_active_deck_v2";

function getActiveDeckId() {
  return String(wx.getStorageSync(ACTIVE_DECK_KEY) || "").trim();
}

function getLocalSnapshot() {
  return {
    activeDeckId: getActiveDeckId(),
    activation: readActivationState(),
    auth: readAuthState(),
    settings: localProgressStore.readUserSettings(),
    currentPlan: localProgressStore.readCurrentPlan(),
    wordStates: localProgressStore.readWordStates(),
    dailyHistory: localProgressStore.readDailyHistory(),
    learningQueues: wx.getStorageSync(localProgressStore.STORAGE_KEYS.learningQueues) || {},
    reviewWaves: wx.getStorageSync(localProgressStore.STORAGE_KEYS.reviewWaves) || {}
  };
}

function getSyncableWordStates(wordStates) {
  const source = wordStates || {};
  const items = [];

  Object.keys(source).forEach((key) => {
    const state = source[key];
    if (!state) {
      return;
    }

    if (
      Number(state.status) > 0 ||
      Number(state.firstSeenAt) > 0 ||
      Number(state.lastSeenAt) > 0 ||
      Number(state.masteredAt) > 0 ||
      Number(state.wrongCount) > 0 ||
      !!state.mistakeActive ||
      !!state.repeatToday
    ) {
      items.push(state);
    }
  });

  return items;
}

function getLocalProgressUpdatedAt(snapshot) {
  const source = snapshot || getLocalSnapshot();
  const meta = readSyncMeta();
  let updatedAt = Number(meta.lastLocalMutationAt) || 0;

  const currentPlanUpdatedAt = Number(source.currentPlan && source.currentPlan.updatedAt) || 0;
  if (currentPlanUpdatedAt > updatedAt) {
    updatedAt = currentPlanUpdatedAt;
  }

  getSyncableWordStates(source.wordStates).forEach((state) => {
    updatedAt = Math.max(
      updatedAt,
      Number(state.lastReviewTime) || 0,
      Number(state.lastSeenAt) || 0,
      Number(state.firstSeenAt) || 0,
      Number(state.masteredAt) || 0
    );
  });

  return updatedAt;
}

function hasMeaningfulLocalProgress(snapshot) {
  const source = snapshot || getLocalSnapshot();
  return (
    !!source.currentPlan ||
    getSyncableWordStates(source.wordStates).length > 0 ||
    Object.keys(source.dailyHistory || {}).length > 0
  );
}

module.exports = {
  getLocalProgressUpdatedAt,
  getLocalSnapshot,
  getSyncableWordStates,
  hasMeaningfulLocalProgress
};
