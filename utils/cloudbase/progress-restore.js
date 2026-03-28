const localProgressStore = require("../plan-store");
const { readActivationState, saveActivationState } = require("../activation-store");
const { readAuthState, saveAuthState } = require("../auth-store");
const {
  buildHistoryKey,
  buildWordStateKey,
  readScopedDocMap,
  saveScopedDocMap
} = require("./progress-doc-map");
const { getNormalizedActivation } = require("./progress-user-config");
const { saveSyncMeta } = require("./progress-sync-meta");
const { CLOUDBASE_FUNCTIONS } = require("./config");
const { callCloudFunction } = require("./client");

const ACTIVE_DECK_KEY = "monster_active_deck_v2";

function getCurrentOpenid() {
  const authState = readAuthState();
  return String((authState && authState.openid) || "").trim();
}

function applyCloudSnapshotToLocal(snapshot) {
  const wordStates = {};
  const dailyHistory = {};

  (snapshot.wordProgressDocs || []).forEach((doc) => {
    if (!doc || !doc.deckId || !doc.wordId) {
      return;
    }

    wordStates[buildWordStateKey(doc.deckId, doc.wordId)] = {
      id: doc.wordId,
      deckId: doc.deckId,
      word: doc.word || "",
      phonetic: doc.phonetic || "",
      meaning: doc.meaning || "",
      type: doc.type || "",
      example: doc.example || "",
      collocation: doc.collocation || "",
      mnemonic: doc.mnemonic || "",
      monsterEmoji: doc.monsterEmoji || "",
      monsterIconKey: doc.monsterIconKey || "",
      monsterAsset: doc.monsterAsset || "",
      status: Number(doc.status) || 0,
      monster: Object.assign(
        {
          level: 0,
          type: "balanced",
          form: "egg"
        },
        doc.monster || {}
      ),
      srs: Object.assign(
        {
          interval: 0,
          nextReviewTime: 0
        },
        doc.srs || {}
      ),
      waveBucket: doc.waveBucket || "",
      wrongCount: Number(doc.wrongCount) || 0,
      mistakeActive: !!doc.mistakeActive,
      repeatToday: !!doc.repeatToday,
      repeatOrder: Number(doc.repeatOrder) || 0,
      hatchedDate: doc.hatchedDate || "",
      lastReviewResult: doc.lastReviewResult || "",
      lastReviewTime: Number(doc.lastReviewTime) || 0,
      masteredAt: Number(doc.masteredAt) || 0,
      firstSeenAt: Number(doc.firstSeenAt) || 0,
      lastSeenAt: Number(doc.lastSeenAt) || 0
    };
  });

  (snapshot.dailyHistoryDocs || []).forEach((doc) => {
    if (!doc || !doc.deckId || !doc.date) {
      return;
    }

    dailyHistory[buildHistoryKey(doc.deckId, doc.date)] = {
      deckId: doc.deckId,
      date: doc.date,
      learnedCount: Number(doc.learnedCount) || 0,
      mainLearnedCount: Number(doc.mainLearnedCount) || 0,
      extraLearnedCount: Number(doc.extraLearnedCount) || 0,
      wrongCount: Number(doc.wrongCount) || 0,
      reviewWaveCount: Number(doc.reviewWaveCount) || 0
    };
  });

  const configDoc = snapshot.userConfigDoc || {};
  const normalizedActivation = getNormalizedActivation(configDoc);
  const localActivation = readActivationState();
  const cloudActivated = normalizedActivation.activationStatus === "activated";
  const keepLocalActivation =
    localActivation.activationStatus === "activated" && !cloudActivated;

  wx.setStorageSync(localProgressStore.STORAGE_KEYS.settings, configDoc.settings || {});
  wx.setStorageSync(localProgressStore.STORAGE_KEYS.currentPlan, configDoc.currentPlan || null);
  wx.setStorageSync(localProgressStore.STORAGE_KEYS.wordStates, wordStates);
  wx.setStorageSync(localProgressStore.STORAGE_KEYS.dailyHistory, dailyHistory);
  wx.setStorageSync(localProgressStore.STORAGE_KEYS.learningQueues, configDoc.learningQueues || {});
  wx.setStorageSync(localProgressStore.STORAGE_KEYS.reviewWaves, configDoc.reviewWaves || {});
  if (keepLocalActivation) {
    saveActivationState(localActivation);
  } else {
    saveActivationState({
      activationStatus: normalizedActivation.activationStatus,
      inviteCode: normalizedActivation.inviteCode,
      inviteCodeId: normalizedActivation.inviteCodeId,
      activatedAt: normalizedActivation.activatedAt,
      updatedAt: normalizedActivation.updatedAt || Date.now()
    });
  }
  const authSource =
    configDoc.auth && typeof configDoc.auth === "object"
      ? configDoc.auth
      : {
          loginStatus: configDoc.loginStatus,
          openid: configDoc.openid,
          unionid: configDoc.unionid,
          appid: configDoc.appid,
          lastLoginAt: configDoc.lastLoginAt
        };
  const hasCloudOpenid = String(authSource.openid || "").trim().length > 0;

  if (hasCloudOpenid) {
    saveAuthState({
      loginStatus: authSource.loginStatus,
      openid: authSource.openid,
      unionid: authSource.unionid,
      appid: authSource.appid,
      lastLoginAt: Number(authSource.lastLoginAt) || 0,
      updatedAt: Number(configDoc.updatedAt) || Date.now()
    });
  }

  if (configDoc.activeDeckId) {
    wx.setStorageSync(ACTIVE_DECK_KEY, String(configDoc.activeDeckId).trim());
  } else {
    wx.removeStorageSync(ACTIVE_DECK_KEY);
  }

  const docMap = readScopedDocMap();
  docMap.userConfigId = configDoc._id || docMap.userConfigId;
  docMap.wordProgressIds = {};
  docMap.dailyHistoryIds = {};

  (snapshot.wordProgressDocs || []).forEach((doc) => {
    if (doc && doc._id && doc.deckId && doc.wordId) {
      docMap.wordProgressIds[buildWordStateKey(doc.deckId, doc.wordId)] = doc._id;
    }
  });

  (snapshot.dailyHistoryDocs || []).forEach((doc) => {
    if (doc && doc._id && doc.deckId && doc.date) {
      docMap.dailyHistoryIds[buildHistoryKey(doc.deckId, doc.date)] = doc._id;
    }
  });

  saveScopedDocMap(docMap);
  saveSyncMeta({
    lastLocalMutationAt: Number(configDoc.updatedAt) || Date.now(),
    lastCloudSyncAt: Number(configDoc.updatedAt) || Date.now()
  });
}

async function fetchCloudSnapshot(openid) {
  const resolvedOpenid = String(openid || getCurrentOpenid()).trim();
  if (!resolvedOpenid) {
    return {
      userConfigDoc: null,
      wordProgressDocs: [],
      dailyHistoryDocs: []
    };
  }

  const response = await callCloudFunction(CLOUDBASE_FUNCTIONS.getProgressSnapshot, {});
  const result = response && response.result;
  const data = (result && result.data) || {};

  if (!result || result.success !== true) {
    throw new Error((result && result.message) || "get-progress-snapshot-failed");
  }

  return {
    userConfigDoc: data.userConfigDoc || null,
    wordProgressDocs: Array.isArray(data.wordProgressDocs) ? data.wordProgressDocs : [],
    dailyHistoryDocs: Array.isArray(data.dailyHistoryDocs) ? data.dailyHistoryDocs : []
  };
}

module.exports = {
  applyCloudSnapshotToLocal,
  fetchCloudSnapshot
};
