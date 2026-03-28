const {
  createMonster,
  createSrsState,
  applyReviewSuccess,
  applyReviewFailure,
  getCycleDateString,
  getDisplayLevel,
  getStageLabel,
  getNextIntervalForLevel
} = require("./srs");
const {
  normalizeMonsterType,
  buildMonsterIconKey,
  getMonsterAssetPath,
  resolveMonsterPresentation
} = require("./monster-visuals");

const STORAGE_KEYS = {
  settings: "monster_user_settings_v2",
  currentPlan: "monster_current_plan_v2",
  wordStates: "monster_word_states_v2",
  learningQueues: "monster_learning_queues_v2",
  dailyHistory: "monster_daily_history_v2",
  reviewWaves: "monster_review_waves_v2"
};

const DEFAULT_PLAN_SIZE = 10;
const PLAN_SIZE_MIN = 10;
const PLAN_SIZE_MAX = 100;
const DEFAULT_WAVE_SIZE = 10;

function now() {
  const offset = wx.getStorageSync('DEBUG_TIME_OFFSET') || 0;
  return Date.now() + Number(offset);
}

function getTodayString() {
  return getCycleDateString(now());
}

function clampPlanSize(size) {
  const parsed = Number(size) || DEFAULT_PLAN_SIZE;
  const snapped = Math.round(parsed / DEFAULT_WAVE_SIZE) * DEFAULT_WAVE_SIZE;
  return Math.max(PLAN_SIZE_MIN, Math.min(PLAN_SIZE_MAX, snapped || DEFAULT_PLAN_SIZE));
}

function readStorage(key, fallback) {
  const stored = wx.getStorageSync(key);
  return stored ? stored : fallback;
}

function writeStorage(key, value) {
  wx.setStorageSync(key, value);
  return value;
}

function readUserSettings() {
  const settings = Object.assign(
    {
      defaultPlanSize: DEFAULT_PLAN_SIZE
    },
    readStorage(STORAGE_KEYS.settings, {})
  );

  settings.defaultPlanSize = clampPlanSize(settings.defaultPlanSize);
  return settings;
}

function saveUserSettings(nextSettings) {
  const patch = Object.assign({}, nextSettings || {});

  if (Object.prototype.hasOwnProperty.call(patch, "defaultPlanSize")) {
    patch.defaultPlanSize = clampPlanSize(patch.defaultPlanSize);
  }

  return writeStorage(
    STORAGE_KEYS.settings,
    Object.assign({}, readUserSettings(), patch)
  );
}

function isPlanFinished(plan) {
  if (!plan) {
    return false;
  }

  return (
    (plan.mainCompletedCount || 0) >= (plan.dailyGoal || 0) &&
    (plan.extraCompletedCount || 0) >= (plan.extraTargetCount || 0)
  );
}

function readCurrentPlan() {
  const plan = readStorage(STORAGE_KEYS.currentPlan, null);

  if (!plan) {
    return null;
  }

  if (
    plan.createdDate !== getTodayString() &&
    isPlanFinished(plan) &&
    !hasActiveLearningWords(plan.deckId) &&
    countDueReview(plan.deckId) === 0
  ) {
    writeStorage(STORAGE_KEYS.currentPlan, null);
    return null;
  }

  return plan;
}

function saveCurrentPlan(plan) {
  return writeStorage(STORAGE_KEYS.currentPlan, plan);
}

function readWordStates() {
  return readStorage(STORAGE_KEYS.wordStates, {});
}

function saveWordStates(wordStates) {
  return writeStorage(STORAGE_KEYS.wordStates, wordStates);
}

function readLearningQueues() {
  return readStorage(STORAGE_KEYS.learningQueues, {});
}

function saveLearningQueues(queues) {
  return writeStorage(STORAGE_KEYS.learningQueues, queues);
}

function readDailyHistory() {
  return readStorage(STORAGE_KEYS.dailyHistory, {});
}

function saveDailyHistory(history) {
  return writeStorage(STORAGE_KEYS.dailyHistory, history);
}

function readReviewWaves() {
  return readStorage(STORAGE_KEYS.reviewWaves, {});
}

function saveReviewWaves(reviewWaves) {
  return writeStorage(STORAGE_KEYS.reviewWaves, reviewWaves);
}

function shuffle(items) {
  const nextItems = items.slice();

  for (let index = nextItems.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const temp = nextItems[index];
    nextItems[index] = nextItems[swapIndex];
    nextItems[swapIndex] = temp;
  }

  return nextItems;
}

function updateDailyHistory(deckId, patch) {
  const history = readDailyHistory();
  const today = getTodayString();
  const scopedKey = `${deckId}__${today}`;
  const current = history[scopedKey] || {
    deckId,
    date: today,
    learnedCount: 0,
    mainLearnedCount: 0,
    extraLearnedCount: 0,
    wrongCount: 0,
    reviewWaveCount: 0
  };

  history[scopedKey] = Object.assign({}, current, {
    learnedCount: current.learnedCount + (patch.learnedCount || 0),
    mainLearnedCount: current.mainLearnedCount + (patch.mainLearnedCount || 0),
    extraLearnedCount: current.extraLearnedCount + (patch.extraLearnedCount || 0),
    wrongCount: current.wrongCount + (patch.wrongCount || 0),
    reviewWaveCount: current.reviewWaveCount + (patch.reviewWaveCount || 0)
  });

  saveDailyHistory(history);
  return history[scopedKey];
}

function getHistoryRecord(deckId, date) {
  const history = readDailyHistory();
  return history[`${deckId}__${date}`] || null;
}

function getWordId(card) {
  return String((card && (card.id || card.word)) || "").trim();
}

function buildWordKey(deckId, wordId) {
  return `${deckId}::${wordId}`;
}

function createDefaultState(deckId, card) {
  const wordId = getWordId(card);
  const monsterPresentation = resolveMonsterPresentation({
    type: card.type || card.monsterType,
    level: 0,
    seed: `${deckId}-${wordId}`
  });

  return {
    id: wordId,
    deckId,
    word: card.word,
    phonetic: card.phonetic,
    meaning: card.meaning,
    type: card.type,
    example: card.example,
    collocation: card.collocation,
    mnemonic: card.mnemonic,
    monsterEmoji: monsterPresentation.monsterEmoji,
    monsterIconKey: monsterPresentation.iconKey,
    monsterAsset: monsterPresentation.assetPath,
    status: 0,
    monster: {
      level: 0,
      type: monsterPresentation.type,
      form: "egg",
      monsterIconKey: monsterPresentation.iconKey,
      monsterAsset: monsterPresentation.assetPath,
      monsterEmoji: monsterPresentation.monsterEmoji
    },
    srs: {
      interval: 0,
      nextReviewTime: 0
    },
    waveBucket: "",
    wrongCount: 0,
    mistakeActive: false,
    repeatToday: false,
    repeatOrder: 0,
    hatchedDate: "",
    firstSeenAt: 0,
    lastSeenAt: 0,
    lastReviewResult: "",
    lastReviewTime: 0,
    masteredAt: 0
  };
}

function upsertCardState(deckId, card, wordStates) {
  const nextWordStates = wordStates || readWordStates();
  const wordId = getWordId(card);
  const key = buildWordKey(deckId, wordId);
  const existing = nextWordStates[key];
  const fallback = createDefaultState(deckId, card);
  const level = existing && existing.monster ? existing.monster.level : fallback.monster.level;
  const monsterPresentation = resolveMonsterPresentation({
    type: card.type || card.monsterType || (existing && existing.monster && existing.monster.type),
    level,
    seed: `${deckId}-${wordId}`
  });

  nextWordStates[key] = Object.assign({}, fallback, existing || {}, {
    id: wordId,
    deckId,
    word: card.word,
    phonetic: card.phonetic,
    meaning: card.meaning,
    type: card.type,
    example: card.example,
    collocation: card.collocation,
    mnemonic: card.mnemonic,
    monsterEmoji: monsterPresentation.monsterEmoji,
    monsterIconKey: monsterPresentation.iconKey,
    monsterAsset: monsterPresentation.assetPath,
    monster: Object.assign({}, fallback.monster, existing && existing.monster ? existing.monster : {}, {
      type: monsterPresentation.type,
      monsterIconKey: monsterPresentation.iconKey,
      monsterAsset: monsterPresentation.assetPath,
      monsterEmoji: monsterPresentation.monsterEmoji
    }),
    srs: Object.assign({}, fallback.srs, existing && existing.srs ? existing.srs : {})
  });

  return nextWordStates[key];
}

function getCardMap(cards) {
  const map = {};

  (Array.isArray(cards) ? cards : []).forEach((card) => {
    map[getWordId(card)] = card;
  });

  return map;
}

function getStatesForDeck(deckId, cards) {
  const wordStates = readWordStates();
  const nextStates = [];

  (Array.isArray(cards) ? cards : []).forEach((card) => {
    nextStates.push(upsertCardState(deckId, card, wordStates));
  });

  saveWordStates(wordStates);
  return nextStates;
}

function getExistingStatesForDeck(deckId) {
  const wordStates = readWordStates();

  return Object.keys(wordStates)
    .map((key) => wordStates[key])
    .filter((item) => item.deckId === deckId)
    .map((item) => decorateMonsterState(item));
}

function getLearningQueue(deckId) {
  const queues = readLearningQueues();
  return Array.isArray(queues[deckId]) ? queues[deckId] : [];
}

function saveLearningQueue(deckId, queue) {
  const queues = readLearningQueues();
  queues[deckId] = Array.isArray(queue) ? queue : [];
  saveLearningQueues(queues);
  return queues[deckId];
}

function syncLearningQueueWithCards(deckId, cards) {
  const currentQueue = getLearningQueue(deckId);
  const cardMap = getCardMap(cards);
  const nextQueue = currentQueue.filter((id) => !!cardMap[id]);

  if (nextQueue.length !== currentQueue.length) {
    saveLearningQueue(deckId, nextQueue);

    if (!nextQueue.length) {
      const plan = getPlanForDeck(deckId);

      if (plan && !isPlanFinished(plan)) {
        savePlanForDeck(null);
      }
    }
  }

  return nextQueue;
}

function getStoredReviewWave(deckId) {
  const reviewWaves = readReviewWaves();
  return reviewWaves[deckId] || null;
}

function saveStoredReviewWave(deckId, reviewWave) {
  const reviewWaves = readReviewWaves();

  if (reviewWave) {
    reviewWaves[deckId] = reviewWave;
  } else {
    delete reviewWaves[deckId];
  }

  saveReviewWaves(reviewWaves);
  return reviewWave;
}

function clearStoredReviewWave(deckId) {
  return saveStoredReviewWave(deckId, null);
}

function getDueReviewStates(deckId) {
  const wordStates = readWordStates();
  const currentTime = now();

  return Object.keys(wordStates)
    .map((key) => wordStates[key])
    .filter((item) => item.deckId === deckId && item.status === 2)
    .filter((item) => item.repeatToday || ((item.srs && item.srs.nextReviewTime) || 0) <= currentTime)
    .sort((left, right) => {
      if (!!left.repeatToday !== !!right.repeatToday) {
        return left.repeatToday ? 1 : -1;
      }

      return (left.repeatOrder || 0) - (right.repeatOrder || 0);
    });
}

function createReviewWave(deckId, dueStates, waveNumber, totalWaves, totalDueCount) {
  const nextWave = {
    deckId,
    queueIds: dueStates.slice(0, DEFAULT_WAVE_SIZE).map((item) => item.id),
    waveNumber,
    totalWaves,
    totalDueCount,
    updatedAt: now()
  };

  saveStoredReviewWave(deckId, nextWave);
  return nextWave;
}

function getReviewQueue(deckId) {
  const dueStates = getDueReviewStates(deckId);

  if (!dueStates.length) {
    clearStoredReviewWave(deckId);
    return [];
  }

  const dueMap = {};
  dueStates.forEach((item) => {
    dueMap[item.id] = item;
  });

  // 复习波次要“锁住当前这一波”，直到这一波彻底清空后再切下一波。
  const storedWave = getStoredReviewWave(deckId);

  if (storedWave && Array.isArray(storedWave.queueIds)) {
    const filteredQueueIds = storedWave.queueIds.filter((id) => !!dueMap[id]);

    if (filteredQueueIds.length) {
      if (filteredQueueIds.length !== storedWave.queueIds.length) {
        saveStoredReviewWave(deckId, Object.assign({}, storedWave, {
          queueIds: filteredQueueIds,
          updatedAt: now()
        }));
      }

      return filteredQueueIds.map((id) => decorateMonsterState(dueMap[id]));
    }

    const nextWaveNumber = Math.min(
      (storedWave.waveNumber || 1) + 1,
      storedWave.totalWaves || 1
    );

    return createReviewWave(
      deckId,
      dueStates,
      nextWaveNumber,
      storedWave.totalWaves || Math.max(1, Math.ceil((storedWave.totalDueCount || dueStates.length) / DEFAULT_WAVE_SIZE)),
      storedWave.totalDueCount || dueStates.length
    ).queueIds.map((id) => decorateMonsterState(dueMap[id]));
  }

  return createReviewWave(
    deckId,
    dueStates,
    1,
    Math.max(1, Math.ceil(dueStates.length / DEFAULT_WAVE_SIZE)),
    dueStates.length
  ).queueIds.map((id) => decorateMonsterState(dueMap[id]));
}

function getReviewWaveMeta(deckId) {
  const reviewQueue = getReviewQueue(deckId);
  const storedWave = getStoredReviewWave(deckId);
  const totalDueCount = getDueReviewStates(deckId).length;

  return {
    waveNumber: storedWave ? storedWave.waveNumber || 1 : 0,
    totalWaves: storedWave ? storedWave.totalWaves || (totalDueCount ? 1 : 0) : 0,
    currentWaveCount: reviewQueue.length,
    totalDueCount
  };
}

function getMonstersForDeck(deckId) {
  const wordStates = readWordStates();

  return Object.keys(wordStates)
    .map((key) => wordStates[key])
    .filter((item) => item.deckId === deckId && item.status === 3)
    .map((item) => decorateMonsterState(item));
}

function filterMonsterArchiveByMode(items, mode) {
  const normalizedMode = mode || "overview";

  if (normalizedMode === "active") {
    return items.filter((item) => item.status === 2);
  }

  if (normalizedMode === "collected") {
    return items.filter((item) => item.status === 3);
  }

  return items.filter((item) => item.status === 2 || item.status === 3);
}

function sortMonsterArchive(items) {
  return items.slice().sort((left, right) => {
    if (left.status !== right.status) {
      return left.status === 2 ? -1 : 1;
    }

    if ((left.monster && left.monster.level) !== (right.monster && right.monster.level)) {
      return ((right.monster && right.monster.level) || 0) - ((left.monster && left.monster.level) || 0);
    }

    return String(left.word || "").localeCompare(String(right.word || ""));
  });
}

function getMonsterArchive(deckId, mode) {
  const wordStates = readWordStates();
  const items = Object.keys(wordStates)
    .map((key) => wordStates[key])
    .filter((item) => item.deckId === deckId)
    .map((item) => decorateMonsterState(item));

  return sortMonsterArchive(filterMonsterArchiveByMode(items, mode));
}

function decorateMonsterState(state) {
  const today = getTodayString();
  const level = (state.monster && state.monster.level) || 0;
  const monsterType = normalizeMonsterType(state.type || (state.monster && state.monster.type));
  const monsterIconKey = buildMonsterIconKey(monsterType, level);
  const monsterAsset =
    getMonsterAssetPath(monsterIconKey) ||
    state.monsterAsset ||
    (state.monster && state.monster.monsterAsset);

  return Object.assign({}, state, {
    monsterIconKey,
    monsterAsset,
    monster: Object.assign({}, state.monster || {}, {
      type: monsterType,
      monsterIconKey,
      monsterAsset
    }),
    displayLevel: getDisplayLevel(level),
    stageLabel: getStageLabel(level),
    nextWakeDays: state.status === 3 ? 0 : getNextIntervalForLevel(level),
    displayStatus: state.status === 3 ? "codex" : "battlefield",
    isHatchingToday: state.status === 2 && level === 0 && state.hatchedDate === today && ((state.srs && state.srs.nextReviewTime) || 0) > now(),
    isTraining: state.status === 2 && level > 0 && state.status !== 3
  });
}

function hasActiveLearningWords(deckId) {
  return getLearningQueue(deckId).length > 0;
}

function countDueReview(deckId) {
  return getDueReviewStates(deckId).length;
}

function getWordState(deckId, wordId) {
  const wordStates = readWordStates();
  return wordStates[buildWordKey(deckId, wordId)] || null;
}

function setWordState(deckId, wordId, nextState) {
  const wordStates = readWordStates();
  wordStates[buildWordKey(deckId, wordId)] = nextState;
  saveWordStates(wordStates);
  return nextState;
}

function assignWave(deckId, cards, limit, bucket) {
  const cardMap = getCardMap(cards);
  const wordStates = readWordStates();
  const currentQueue = getLearningQueue(deckId);
  const nextQueue = currentQueue.slice();
  const assigned = [];
  const candidateCards = shuffle(Array.isArray(cards) ? cards : []);

  candidateCards.some((card) => {
    const state = upsertCardState(deckId, card, wordStates);

    if (state.status === 0 && assigned.length < limit) {
      wordStates[buildWordKey(deckId, state.id)] = Object.assign({}, state, {
        status: 1,
        waveBucket: bucket,
        firstSeenAt: state.firstSeenAt || now(),
        lastSeenAt: now()
      });
      assigned.push(state.id);
      nextQueue.push(state.id);
    }

    return assigned.length >= limit;
  });

  saveWordStates(wordStates);
  saveLearningQueue(deckId, nextQueue.filter((id) => !!cardMap[id]));
  return assigned;
}

function getPlanForDeck(deckId) {
  const currentPlan = readCurrentPlan();
  return currentPlan && currentPlan.deckId === deckId ? currentPlan : null;
}

function savePlanForDeck(plan) {
  return saveCurrentPlan(plan);
}

function buildLearningPool(deckId, cards, requestedPlanSize) {
  const planSize = clampPlanSize(requestedPlanSize);
  const existing = getPlanForDeck(deckId);
  const hasDueReview = countDueReview(deckId) > 0;
  const hasActiveLearning = hasActiveLearningWords(deckId);

  // 计划只负责“发今天要学多少”，不允许和已有学习/复习任务并行覆盖。
  if (hasDueReview || hasActiveLearning) {
    return existing || null;
  }

  if (existing && !isPlanCompleted(deckId)) {
    return existing;
  }

  const totalAvailable = (Array.isArray(cards) ? cards : []).filter((card) => {
    const state = getWordState(deckId, getWordId(card));
    return !state || state.status === 0;
  }).length;

  if (!totalAvailable) {
    return null;
  }

  const currentTime = now();
  const plan = {
    deckId,
    dailyGoal: Math.min(planSize, totalAvailable),
    waveSize: DEFAULT_WAVE_SIZE,
    mainAssignedCount: 0,
    mainCompletedCount: 0,
    extraTargetCount: 0,
    extraAssignedCount: 0,
    extraCompletedCount: 0,
    createdDate: getTodayString(),
    updatedAt: currentTime,
    status: "active"
  };

  saveLearningQueue(deckId, []);
  savePlanForDeck(plan);
  activateNextWave(deckId, cards);
  return getPlanForDeck(deckId);
}

function appendLearningPool(deckId, cards, requestedAppendSize) {
  const plan = getPlanForDeck(deckId);

  if (!plan) {
    return null;
  }

  if (!isPlanCompleted(deckId) || hasActiveLearningWords(deckId) || countDueReview(deckId) > 0) {
    return null;
  }

  const nextPlan = Object.assign({}, plan, {
    extraTargetCount: plan.extraTargetCount + clampPlanSize(requestedAppendSize),
    updatedAt: now()
  });

  savePlanForDeck(nextPlan);
  activateNextWave(deckId, cards);
  return getPlanForDeck(deckId);
}

function activateNextWave(deckId, cards) {
  const plan = getPlanForDeck(deckId);

  // 只有当前没有学习中单词，也没有到期复习时，才允许自动发下一波。
  if (!plan || hasActiveLearningWords(deckId) || countDueReview(deckId) > 0) {
    return getLearningQueue(deckId);
  }

  const mainRemaining = Math.max(0, plan.dailyGoal - plan.mainAssignedCount);
  const extraRemaining = Math.max(0, plan.extraTargetCount - plan.extraAssignedCount);

  if (!mainRemaining && !extraRemaining) {
    savePlanForDeck(Object.assign({}, plan, {
      status: "completed",
      updatedAt: now()
    }));
    return [];
  }

  const batchSize = Math.min(DEFAULT_WAVE_SIZE, mainRemaining || extraRemaining);
  const bucket = mainRemaining > 0 ? "main" : "extra";
  const assigned = assignWave(deckId, cards, batchSize, bucket);

  if (!assigned.length) {
    return [];
  }

  const nextPlan = Object.assign({}, plan, {
    mainAssignedCount: plan.mainAssignedCount + (bucket === "main" ? assigned.length : 0),
    extraAssignedCount: plan.extraAssignedCount + (bucket === "extra" ? assigned.length : 0),
    updatedAt: now(),
    status: "active"
  });

  savePlanForDeck(nextPlan);
  return getLearningQueue(deckId);
}

function getLearningWordsForDeck(deckId, cards) {
  const cardMap = getCardMap(cards);
  syncLearningQueueWithCards(deckId, cards);
  activateNextWave(deckId, cards);

  return getLearningQueue(deckId)
    .map((id) => {
      const card = cardMap[id];
      const state = getWordState(deckId, id);
      const decoratedState = state ? decorateMonsterState(state) : null;

      return card && decoratedState && decoratedState.status === 1
        ? Object.assign({}, card, {
            id,
            state: decoratedState,
            monsterIconKey: decoratedState.monsterIconKey || card.monsterIconKey,
            monsterAsset: decoratedState.monsterAsset || card.monsterAsset,
            monsterEmoji: decoratedState.monsterEmoji
          })
        : null;
    })
    .filter(Boolean);
}

function markWordKnown(deckId, wordId) {
  const state = getWordState(deckId, wordId);

  if (!state || state.status !== 1) {
    return null;
  }

  const currentTime = now();
  const nextMonsterType = normalizeMonsterType((state.monster && state.monster.type) || state.type);
  const nextMonsterIconKey = buildMonsterIconKey(nextMonsterType, 0);
  const nextState = Object.assign({}, state, {
    status: 2,
    monsterIconKey: nextMonsterIconKey,
    monsterAsset: getMonsterAssetPath(nextMonsterIconKey),
    monster: createMonster(nextMonsterType, nextMonsterIconKey),
    srs: createSrsState(currentTime),
    repeatToday: false,
    repeatOrder: 0,
    mistakeActive: false,
    hatchedDate: getTodayString(),
    lastSeenAt: currentTime,
    wrongCount: state.wrongCount || 0
  });

  setWordState(deckId, wordId, nextState);
  saveLearningQueue(deckId, getLearningQueue(deckId).filter((id) => id !== wordId));

  const plan = getPlanForDeck(deckId);
  const nextPlan = plan
    ? Object.assign({}, plan, {
        mainCompletedCount: plan.mainCompletedCount + (state.waveBucket === "main" ? 1 : 0),
        extraCompletedCount: plan.extraCompletedCount + (state.waveBucket === "extra" ? 1 : 0),
        updatedAt: currentTime
      })
    : null;

  if (nextPlan) {
    savePlanForDeck(nextPlan);
  }

  updateDailyHistory(deckId, {
    learnedCount: 1,
    mainLearnedCount: state.waveBucket === "main" ? 1 : 0,
    extraLearnedCount: state.waveBucket === "extra" ? 1 : 0
  });

  return nextState;
}

function insertAfterOffset(queue, wordId, offset) {
  const baseQueue = queue.filter((id) => id !== wordId);
  const insertAt = Math.min(baseQueue.length, Math.max(0, offset));
  baseQueue.splice(insertAt, 0, wordId);
  return baseQueue;
}

function markWordUnknown(deckId, wordId) {
  const state = getWordState(deckId, wordId);

  if (!state || state.status !== 1) {
    return null;
  }

  const nextState = Object.assign({}, state, {
    lastSeenAt: now()
  });

  setWordState(deckId, wordId, nextState);
  saveLearningQueue(deckId, insertAfterOffset(getLearningQueue(deckId), wordId, 3));
  return nextState;
}

function isPlanCompleted(deckId) {
  const plan = getPlanForDeck(deckId);

  if (!plan) {
    return false;
  }

  // 额外探索也算今天的计划，所以主线和额外部分都清完，今天才算真正收工。
  return (
    plan.mainCompletedCount >= plan.dailyGoal &&
    plan.extraCompletedCount >= plan.extraTargetCount &&
    !hasActiveLearningWords(deckId)
  );
}

function readLearningSession(deckId) {
  const plan = getPlanForDeck(deckId);
  const wordStates = readWordStates();
  const capturedWords = Object.keys(wordStates)
    .map((key) => wordStates[key])
    .filter((item) => item.deckId === deckId && item.status >= 2)
    .map((item) => item.word);

  return {
    plan,
    masteredWords: capturedWords,
    activeQueue: getLearningQueue(deckId)
  };
}

function applyReviewAction(deckId, wordId, action, isCrit = false) {
  const state = getWordState(deckId, wordId);

  if (!state || state.status !== 2) {
    return null;
  }

  const currentTime = now();
  let nextPartial = null;

  if (action === "known") {
    nextPartial = applyReviewSuccess(state, currentTime, isCrit);
  } else {
    nextPartial = applyReviewFailure(state, currentTime);
    updateDailyHistory(deckId, {
      wrongCount: 1
    });
  }

  const mergedMonster = Object.assign({}, state.monster, nextPartial.monster || {});
  const nextMonsterType = normalizeMonsterType(mergedMonster.type || state.type || (state.monster && state.monster.type));
  const nextMonsterLevel = Number(mergedMonster.level) || 0;
  const nextMonsterIconKey = buildMonsterIconKey(nextMonsterType, nextMonsterLevel);
  const nextMonsterAsset =
    getMonsterAssetPath(nextMonsterIconKey) ||
    nextPartial.monsterAsset ||
    state.monsterAsset ||
    (state.monster && state.monster.monsterAsset);

  const nextState = Object.assign({}, state, nextPartial, {
    monsterIconKey: nextMonsterIconKey,
    monsterAsset: nextMonsterAsset,
    monster: Object.assign({}, mergedMonster, {
      type: nextMonsterType,
      monsterIconKey: nextMonsterIconKey,
      monsterAsset: nextMonsterAsset
    }),
    srs: Object.assign({}, state.srs, nextPartial.srs || {}),
    mistakeActive: action === "unknown" ? true : nextPartial.status === 3 ? false : !!state.mistakeActive,
    wrongCount: state.wrongCount + (action === "known" ? 0 : 1),
    repeatOrder: action === "known" ? 0 : currentTime
  });

  setWordState(deckId, wordId, nextState);
  const nextMonster = decorateMonsterState(nextState);
  const storedWave = getStoredReviewWave(deckId);
  const dueStates = getDueReviewStates(deckId);
  const dueIds = {};
  dueStates.forEach((item) => {
    dueIds[item.id] = true;
  });

  // 这里不直接重建整条复习队列，而是只修正“当前锁定波次”的剩余内容。
  let remainingWaveIds = [];
  let queueClosed = false;
  let moreWavesRemaining = false;
  let waveNumber = storedWave ? storedWave.waveNumber || 1 : 1;
  let totalWaves = storedWave ? storedWave.totalWaves || 1 : Math.max(1, Math.ceil(dueStates.length / DEFAULT_WAVE_SIZE));

  if (storedWave && Array.isArray(storedWave.queueIds)) {
    remainingWaveIds = storedWave.queueIds.filter((id) => id !== wordId && !!dueIds[id]);

    if (action === "unknown" && dueIds[wordId]) {
      remainingWaveIds.push(wordId);
    }

    if (remainingWaveIds.length) {
      saveStoredReviewWave(deckId, Object.assign({}, storedWave, {
        queueIds: remainingWaveIds,
        updatedAt: currentTime
      }));
    } else {
      queueClosed = true;
      moreWavesRemaining = dueStates.length > 0;

      if (moreWavesRemaining) {
        saveStoredReviewWave(deckId, Object.assign({}, storedWave, {
          queueIds: [],
          updatedAt: currentTime
        }));
      } else {
        clearStoredReviewWave(deckId);
      }
    }
  }

  const previousLevel = Number(state.monster && state.monster.level) || 0;
  const nextLevel = Number(nextState.monster && nextState.monster.level) || 0;

  return {
    nextMonster,
    result: {
      action,
      previousLevel,
      nextLevel,
      requeued: !!nextState.repeatToday,
      queueClosed,
      remainingCount: remainingWaveIds.length,
      totalRemainingCount: dueStates.length,
      moreWavesRemaining,
      waveNumber,
      totalWaves,
      correctMeaning: state.meaning,
      previousStatus: state.status,
      nextStatus: nextState.status,
      becameMastered: nextState.status === 3,
      recoveredFromFailure: action === "known" && !!state.repeatToday,
      rolledBack: action === "unknown" && nextLevel < previousLevel
    }
  };
}

function recordWaveCompletion(deckId) {
  updateDailyHistory(deckId, {
    reviewWaveCount: 1
  });
}

function searchMonsters(keyword, deckId) {
  const normalizedKeyword = String(keyword || "").trim().toLowerCase();
  const monsters = getMonstersForDeck(deckId);

  if (!normalizedKeyword) {
    return monsters;
  }

  return monsters.filter((item) => {
    const word = String(item.word || "").toLowerCase();
    const meaning = String(item.meaning || "").toLowerCase();
    return word.indexOf(normalizedKeyword) >= 0 || meaning.indexOf(normalizedKeyword) >= 0;
  });
}

function searchMonsterArchive(keyword, deckId, mode) {
  const normalizedKeyword = String(keyword || "").trim().toLowerCase();
  const monsters = getMonsterArchive(deckId, mode);

  if (!normalizedKeyword) {
    return monsters;
  }

  return monsters.filter((item) => {
    const word = String(item.word || "").toLowerCase();
    const meaning = String(item.meaning || "").toLowerCase();
    return word.indexOf(normalizedKeyword) >= 0 || meaning.indexOf(normalizedKeyword) >= 0;
  });
}

function getMistakeArchive(deckId) {
  const wordStates = readWordStates();

  return Object.keys(wordStates)
    .map((key) => wordStates[key])
    .filter((item) => item.deckId === deckId && item.status === 2 && item.mistakeActive)
    .map((item) => decorateMonsterState(item))
    .sort((left, right) => {
      if ((right.wrongCount || 0) !== (left.wrongCount || 0)) {
        return (right.wrongCount || 0) - (left.wrongCount || 0);
      }

      return String(left.word || "").localeCompare(String(right.word || ""));
    });
}

function searchMistakeArchive(keyword, deckId) {
  const normalizedKeyword = String(keyword || "").trim().toLowerCase();
  const monsters = getMistakeArchive(deckId);

  if (!normalizedKeyword) {
    return monsters;
  }

  return monsters.filter((item) => {
    const word = String(item.word || "").toLowerCase();
    const meaning = String(item.meaning || "").toLowerCase();
    return word.indexOf(normalizedKeyword) >= 0 || meaning.indexOf(normalizedKeyword) >= 0;
  });
}

function getDeckSnapshot(deckId, cards) {
  const states = getStatesForDeck(deckId, cards);
  const plan = getPlanForDeck(deckId);
  const todayRecord = getHistoryRecord(deckId, getTodayString()) || {
    learnedCount: 0,
    wrongCount: 0
  };
  const activeLearningCount = states.filter((item) => item.status === 1).length;
  const battleCount = states.filter((item) => item.status === 2).length;
  const codexCount = states.filter((item) => item.status === 3).length;
  const mistakeCount = states.filter((item) => item.mistakeActive).length;
  const hatchingCount = states.filter((item) => item.status === 2 && item.monster.level === 0 && item.hatchedDate === getTodayString() && item.srs.nextReviewTime > now()).length;
  const trainingCount = states.filter((item) => item.status === 2 && item.monster.level > 0).length;

  return {
    plan,
    todayCount: todayRecord.learnedCount,
    todayWrongCount: todayRecord.wrongCount,
    activeLearningCount,
    battleCount,
    codexCount,
    mistakeCount,
    hatchingCount,
    trainingCount,
    planTargetCount: plan ? plan.dailyGoal + plan.extraTargetCount : 0,
    planCompletedCount: plan ? plan.mainCompletedCount + plan.extraCompletedCount : 0
  };
}

function getDeckSnapshotReadOnly(deckId) {
  const states = getExistingStatesForDeck(deckId);
  const plan = getPlanForDeck(deckId);
  const todayRecord = getHistoryRecord(deckId, getTodayString()) || {
    learnedCount: 0,
    wrongCount: 0
  };
  const activeLearningCount = states.filter((item) => item.status === 1).length;
  const battleCount = states.filter((item) => item.status === 2).length;
  const codexCount = states.filter((item) => item.status === 3).length;
  const mistakeCount = states.filter((item) => item.mistakeActive).length;
  const hatchingCount = states.filter((item) => item.status === 2 && item.monster.level === 0 && item.hatchedDate === getTodayString() && item.srs.nextReviewTime > now()).length;
  const trainingCount = states.filter((item) => item.status === 2 && item.monster.level > 0).length;

  return {
    plan,
    todayCount: todayRecord.learnedCount,
    todayWrongCount: todayRecord.wrongCount,
    activeLearningCount,
    battleCount,
    codexCount,
    mistakeCount,
    hatchingCount,
    trainingCount,
    masteredCount: battleCount + codexCount,
    activatedCount: battleCount + codexCount,
    planTargetCount: plan ? plan.dailyGoal + plan.extraTargetCount : 0,
    planCompletedCount: plan ? plan.mainCompletedCount + plan.extraCompletedCount : 0
  };
}

function resetDeckProgress(deckId) {
  const wordStates = readWordStates();
  const nextWordStates = {};

  Object.keys(wordStates).forEach((key) => {
    if (wordStates[key].deckId !== deckId) {
      nextWordStates[key] = wordStates[key];
    }
  });

  saveWordStates(nextWordStates);
  saveLearningQueue(deckId, []);
  clearStoredReviewWave(deckId);

  const plan = readCurrentPlan();
  if (plan && plan.deckId === deckId) {
    saveCurrentPlan(null);
  }

  const history = readDailyHistory();
  Object.keys(history).forEach((key) => {
    if (key.indexOf(`${deckId}__`) === 0) {
      delete history[key];
    }
  });
  saveDailyHistory(history);
}

module.exports = {
  STORAGE_KEYS,
  DEFAULT_PLAN_SIZE,
  PLAN_SIZE_MIN,
  PLAN_SIZE_MAX,
  DEFAULT_WAVE_SIZE,
  clampPlanSize,
  readUserSettings,
  saveUserSettings,
  readCurrentPlan,
  readDailyHistory,
  readWordStates,
  buildLearningPool,
  appendLearningPool,
  activateNextWave,
  getLearningWordsForDeck,
  getReviewQueue,
  countDueReview,
  getReviewWaveMeta,
  getMonstersForDeck,
  getMonsterArchive,
  getDeckSnapshot,
  getDeckSnapshotReadOnly,
  getHistoryRecord,
  getStatesForDeck,
  getExistingStatesForDeck,
  getWordState,
  readLearningSession,
  markWordKnown,
  markWordUnknown,
  isPlanCompleted,
  applyReviewAction,
  searchMonsters,
  searchMonsterArchive,
  getMistakeArchive,
  searchMistakeArchive,
  resetDeckProgress
};
