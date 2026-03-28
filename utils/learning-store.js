const { getAllDecks } = require("./deck-store");
const { getCycleDateString, DAY_BOUNDARY_HOUR } = require("./srs");
const { isCloudbaseEnabled } = require("./cloudbase/client");
const { touchLocalMutation, queueConfigSync } = require("./cloudbase/progress-sync");
const {
  getHistoryRecord,
  getDeckSnapshot,
  getDeckSnapshotReadOnly,
  getMonsterArchive,
  getStatesForDeck,
  readDailyHistory,
  readWordStates
} = require("./progress-repository");

const STORAGE_KEYS = {
  activeDeck: "monster_active_deck_v2",
  deckOnboardingSeen: "monster_deck_onboarding_seen_v1"
};

function getCurrentTimestamp() {
  const offset = wx.getStorageSync("DEBUG_TIME_OFFSET") || 0;
  return Date.now() + Number(offset);
}

function getTodayString() {
  return getCycleDateString(getCurrentTimestamp());
}

function getCycleDateObject(timestamp) {
  return new Date(timestamp - DAY_BOUNDARY_HOUR * 60 * 60 * 1000);
}

function formatDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function hasValidDeckSelection(deckId) {
  return getTrackableDecks().some((deck) => deck.id === deckId);
}

function readActiveDeckId() {
  const deckId = String(wx.getStorageSync(STORAGE_KEYS.activeDeck) || "").trim();

  if (!deckId) {
    return "";
  }

  // 题库如果已经被删除或不再可用，就顺手把本地选择清掉，避免页面落入半坏状态。
  if (!hasValidDeckSelection(deckId)) {
    saveActiveDeckId("");
    return "";
  }

  return deckId;
}

function hasActiveDeckSelection() {
  return !!readActiveDeckId();
}

function hasSeenDeckOnboarding() {
  return !!wx.getStorageSync(STORAGE_KEYS.deckOnboardingSeen);
}

function markDeckOnboardingSeen() {
  wx.setStorageSync(STORAGE_KEYS.deckOnboardingSeen, true);
  return true;
}

function saveActiveDeckId(deckId) {
  const nextDeckId = String(deckId || "").trim();

  if (nextDeckId) {
    wx.setStorageSync(STORAGE_KEYS.activeDeck, nextDeckId);
  } else {
    wx.removeStorageSync(STORAGE_KEYS.activeDeck);
  }

  if (isCloudbaseEnabled()) {
    touchLocalMutation();
    queueConfigSync();
  }

  return nextDeckId;
}

function getTrackableDecks() {
  return getAllDecks();
}

function readDailyStats(deckId) {
  return getHistoryRecord(deckId, getTodayString()) || {
    deckId,
    date: getTodayString(),
    learnedCount: 0,
    mainLearnedCount: 0,
    extraLearnedCount: 0,
    wrongCount: 0,
    reviewWaveCount: 0
  };
}

function buildHeatmap(mergedHistory, totalDays) {
  const days = [];
  const today = getCycleDateObject(getCurrentTimestamp());

  // 这里按“学习日”切分，不按自然日 0 点切分，所以会和凌晨 4 点边界保持一致。
  for (let offset = totalDays - 1; offset >= 0; offset -= 1) {
    const cursor = new Date(today.getTime() - offset * 24 * 60 * 60 * 1000);
    const date = formatDateKey(cursor);
    const count = mergedHistory[date] || 0;

    days.push({
      date,
      level: count >= 16 ? 4 : count >= 11 ? 3 : count >= 6 ? 2 : count > 0 ? 1 : 0,
      isToday: offset === 0,
      isPlaceholder: false
    });
  }

  const weeks = [];
  for (let index = 0; index < days.length; index += 3) {
    weeks.push({
      label: `week-${index / 3}`,
      days: days.slice(index, index + 3)
    });
  }

  return weeks;
}

function buildOverview(targetDeckId) {
  const allDecks = getTrackableDecks();
  const decks = targetDeckId ? allDecks.filter((deck) => deck.id === targetDeckId) : allDecks;
  const history = readDailyHistory();
  const wordStates = readWordStates();
  const mergedHistory = {};
  const today = getTodayString();
  let masteredCount = 0;
  let mistakeCount = 0;
  let hatchingCount = 0;
  let trainingCount = 0;

  Object.keys(history).forEach((key) => {
    const item = history[key];
    if (targetDeckId && item.deckId !== targetDeckId) {
      return;
    }

    if (!mergedHistory[item.date]) {
      mergedHistory[item.date] = 0;
    }
    mergedHistory[item.date] += item.learnedCount || 0;
  });

  Object.keys(wordStates).forEach((key) => {
    const item = wordStates[key];
    if (targetDeckId && item.deckId !== targetDeckId) {
      return;
    }

    if (item.status === 2 || item.status === 3) {
      masteredCount += 1;
    }

    if (item.mistakeActive) {
      mistakeCount += 1;
    }

    if (
      item.status === 2 &&
      item.monster &&
      item.monster.level === 0 &&
      item.hatchedDate === today &&
      item.srs &&
      item.srs.nextReviewTime > getCurrentTimestamp()
    ) {
      hatchingCount += 1;
    }

    if (item.status === 2 && item.monster && item.monster.level > 0) {
      trainingCount += 1;
    }
  });

  let streak = 0;
  let cursor = getCycleDateObject(getCurrentTimestamp());

  if (!mergedHistory[formatDateKey(cursor)]) {
    cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
  }

  while (true) {
    const date = formatDateKey(cursor);

    if (!mergedHistory[date]) {
      break;
    }

    streak += 1;
    cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
  }

  return {
    todayCount: mergedHistory[today] || 0,
    masteredCount,
    mistakeCount,
    hatchingCount,
    trainingCount,
    streak,
    todayWrongCount: decks.reduce((total, deck) => total + readDailyStats(deck.id).wrongCount, 0),
    heatmapWeeks: buildHeatmap(mergedHistory, 36)
  };
}

function buildDeckProgress(deck) {
  const snapshot = getDeckSnapshot(deck.id, deck.cards || []);
  const total = deck.cardCount || (Array.isArray(deck.cards) ? deck.cards.length : 0);
  const archiveCount = getMonsterArchive(deck.id, "overview").length;
  const activated = getStatesForDeck(deck.id, deck.cards || []).filter((item) => item.status >= 2).length;

  return Object.assign({}, deck, {
    masteredCount: archiveCount,
    mistakeCount: snapshot.mistakeCount,
    activeLearningCount: snapshot.activeLearningCount,
    progressPercent: total ? Math.min(100, Math.round((activated / total) * 100)) : 0
  });
}

function buildDeckProgressSummary(deck) {
  const snapshot = getDeckSnapshotReadOnly(deck.id);
  const total = deck.cardCount || (Array.isArray(deck.cards) ? deck.cards.length : 0);

  return Object.assign({}, deck, {
    masteredCount: snapshot.masteredCount || 0,
    mistakeCount: snapshot.mistakeCount || 0,
    activeLearningCount: snapshot.activeLearningCount || 0,
    progressPercent: total ? Math.min(100, Math.round(((snapshot.activatedCount || 0) / total) * 100)) : 0
  });
}

module.exports = {
  STORAGE_KEYS,
  readActiveDeckId,
  hasActiveDeckSelection,
  hasSeenDeckOnboarding,
  markDeckOnboardingSeen,
  saveActiveDeckId,
  readDailyStats,
  buildOverview,
  buildDeckProgress,
  buildDeckProgressSummary
};
