const localProgressStore = require("./plan-store");
const { isCloudbaseEnabled } = require("./cloudbase/client");
const {
  touchLocalMutation,
  queueConfigSync,
  queueDeckSync,
  queueWordStateSync,
  queueDeckDeletion,
  queueFullSnapshotSync
} = require("./cloudbase/progress-sync");

function getProgressDriver() {
  return localProgressStore;
}

function delegate(methodName) {
  return function delegatedMethod() {
    const driver = getProgressDriver();
    return driver[methodName].apply(driver, arguments);
  };
}

function syncIfCloudEnabled(syncRunner) {
  if (!isCloudbaseEnabled()) {
    return;
  }

  touchLocalMutation();
  syncRunner();
}

function runWithSync(operation, syncRunner) {
  const result = operation();

  syncIfCloudEnabled(syncRunner);
  return result;
}

function runWithConditionalSync(operation, shouldSync, syncRunner) {
  const result = operation();

  if (shouldSync(result)) {
    syncIfCloudEnabled(() => syncRunner(result));
  }

  return result;
}

function saveUserSettings(nextSettings) {
  return runWithSync(() => localProgressStore.saveUserSettings(nextSettings), function queueConfig() {
    queueConfigSync();
  });
}

function buildLearningPool(deckId, cards, requestedPlanSize) {
  return runWithSync(
    () => localProgressStore.buildLearningPool(deckId, cards, requestedPlanSize),
    function queueDeck() {
      queueDeckSync(deckId);
    }
  );
}

function appendLearningPool(deckId, cards, requestedAppendSize) {
  return runWithSync(
    () => localProgressStore.appendLearningPool(deckId, cards, requestedAppendSize),
    function queueDeck() {
      queueDeckSync(deckId);
    }
  );
}

function activateNextWave(deckId, cards) {
  return runWithSync(
    () => localProgressStore.activateNextWave(deckId, cards),
    function queueDeck() {
      queueDeckSync(deckId);
    }
  );
}

function markWordKnown(deckId, wordId) {
  return runWithConditionalSync(
    () => localProgressStore.markWordKnown(deckId, wordId),
    Boolean,
    function queueWord() {
      queueWordStateSync(deckId, wordId);
    }
  );
}

function markWordUnknown(deckId, wordId) {
  return runWithConditionalSync(
    () => localProgressStore.markWordUnknown(deckId, wordId),
    Boolean,
    function queueWord() {
      queueWordStateSync(deckId, wordId);
    }
  );
}

function applyReviewAction(deckId, wordId, action, isCrit) {
  return runWithConditionalSync(
    () => localProgressStore.applyReviewAction(deckId, wordId, action, isCrit),
    Boolean,
    function queueReviewSync(result) {
      // 复习答题一定会改单词状态；只有整波清空时，才需要整套 deck 一起重刷。
      if (result.result && result.result.queueClosed) {
        queueDeckSync(deckId);
        return;
      }

      queueWordStateSync(deckId, wordId);
    }
  );
}

function resetDeckProgress(deckId) {
  return runWithSync(() => localProgressStore.resetDeckProgress(deckId), function queueDeletion() {
    queueDeckDeletion(deckId);
  });
}

module.exports = {
  STORAGE_KEYS: localProgressStore.STORAGE_KEYS,
  DEFAULT_PLAN_SIZE: localProgressStore.DEFAULT_PLAN_SIZE,
  PLAN_SIZE_MIN: localProgressStore.PLAN_SIZE_MIN,
  PLAN_SIZE_MAX: localProgressStore.PLAN_SIZE_MAX,
  DEFAULT_WAVE_SIZE: localProgressStore.DEFAULT_WAVE_SIZE,
  clampPlanSize: delegate("clampPlanSize"),
  readUserSettings: delegate("readUserSettings"),
  saveUserSettings,
  readCurrentPlan: delegate("readCurrentPlan"),
  readDailyHistory: delegate("readDailyHistory"),
  readWordStates: delegate("readWordStates"),
  buildLearningPool,
  appendLearningPool,
  activateNextWave,
  getLearningWordsForDeck: delegate("getLearningWordsForDeck"),
  getReviewQueue: delegate("getReviewQueue"),
  countDueReview: delegate("countDueReview"),
  getReviewWaveMeta: delegate("getReviewWaveMeta"),
  getMonstersForDeck: delegate("getMonstersForDeck"),
  getMonsterArchive: delegate("getMonsterArchive"),
  getDeckSnapshot: delegate("getDeckSnapshot"),
  getDeckSnapshotReadOnly: delegate("getDeckSnapshotReadOnly"),
  getHistoryRecord: delegate("getHistoryRecord"),
  getStatesForDeck: delegate("getStatesForDeck"),
  getExistingStatesForDeck: delegate("getExistingStatesForDeck"),
  getWordState: delegate("getWordState"),
  readLearningSession: delegate("readLearningSession"),
  markWordKnown,
  markWordUnknown,
  isPlanCompleted: delegate("isPlanCompleted"),
  applyReviewAction,
  searchMonsters: delegate("searchMonsters"),
  searchMonsterArchive: delegate("searchMonsterArchive"),
  getMistakeArchive: delegate("getMistakeArchive"),
  searchMistakeArchive: delegate("searchMistakeArchive"),
  resetDeckProgress,
  queueFullSnapshotSync,
  getProgressDriver
};
