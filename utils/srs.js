const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const MAX_LEVEL = 4;
const LEVEL_INTERVALS = [1, 1, 2, 2];
const DAY_BOUNDARY_HOUR = 4;
const { buildMonsterIconKey, getMonsterAssetPath, getFallbackMonsterEmoji } = require("./monster-visuals");

const STAGE_LABELS = [
  "Day 2 首战",
  "Day 3 进化",
  "Day 5 试炼",
  "Day 7 决战",
  "图鉴收藏"
];

const FORM_BY_LEVEL = {
  0: "egg",
  1: "young",
  2: "grown",
  3: "elite",
  4: "lord"
};

function getShiftedCycleDate(timestamp) {
  return new Date(timestamp - DAY_BOUNDARY_HOUR * 60 * 60 * 1000);
}

function getCycleDateString(timestamp) {
  const date = getShiftedCycleDate(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getNextMidnight(timestamp, dayOffset) {
  const baseDate = getShiftedCycleDate(timestamp);
  const nextDate = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + dayOffset,
    DAY_BOUNDARY_HOUR,
    0,
    0,
    0
  );
  return nextDate.getTime();
}

function getMonsterForm(level) {
  return FORM_BY_LEVEL[level] || FORM_BY_LEVEL[0];
}

function getDisplayLevel(level) {
  return level >= MAX_LEVEL ? "MAX" : `Lv.${level}`;
}

function getStageLabel(level) {
  return STAGE_LABELS[level] || STAGE_LABELS[0];
}

function getNextIntervalForLevel(level) {
  return LEVEL_INTERVALS[level] || 0;
}

function createMonster(type, monsterIconKey) {
  const normalizedType = type || "balanced";
  const iconKey = monsterIconKey || buildMonsterIconKey(normalizedType, 0);
  return {
    level: 0,
    type: normalizedType,
    form: getMonsterForm(0),
    monsterIconKey: iconKey,
    monsterAsset: getMonsterAssetPath(iconKey),
    monsterEmoji: getFallbackMonsterEmoji(normalizedType, 0, `${normalizedType}-0`)
  };
}

function createSrsState(timestamp) {
  return {
    interval: 1,
    nextReviewTime: getNextMidnight(timestamp, 1)
  };
}

function applyReviewSuccess(wordState, timestamp, isCrit = false) {
  const currentLevel = Number(wordState.monster && wordState.monster.level) || 0;
  let nextLevel = currentLevel + (isCrit ? 2 : 1);

  // 暴击在最终关卡前最多只能直接跳到 Lv.3，保留 Day 7 的最终检验。
  if (currentLevel < 3) {
    nextLevel = Math.min(nextLevel, 3);
  }

  // 同一波内补救成功时，按回退后的等级重新起跳。
  if (
    wordState.repeatToday &&
    wordState.failedFromLevel !== undefined &&
    wordState.failedFromLevel !== null
  ) {
    if (wordState.failedFromLevel === 0) {
      nextLevel = 1;
    } else if (wordState.failedFromLevel === 1) {
      nextLevel = 2;
    } else if (wordState.failedFromLevel >= 2) {
      nextLevel = 3;
    }
  }

  if (nextLevel >= MAX_LEVEL || currentLevel >= MAX_LEVEL) {
    const nextIconKey = buildMonsterIconKey(
      (wordState.monster && wordState.monster.type) || "balanced",
      MAX_LEVEL
    );
    return {
      status: 3,
      monster: Object.assign({}, wordState.monster, {
        level: MAX_LEVEL,
        form: getMonsterForm(MAX_LEVEL),
        monsterIconKey: nextIconKey,
        monsterAsset: getMonsterAssetPath(nextIconKey)
      }),
      srs: {
        interval: 0,
        nextReviewTime: 0
      },
      repeatToday: false,
      lastReviewResult: "success",
      lastReviewTime: timestamp,
      masteredAt: timestamp,
      failedFromLevel: null
    };
  }

  const nextInterval = getNextIntervalForLevel(nextLevel - 1);
  const nextIconKey = buildMonsterIconKey(
    (wordState.monster && wordState.monster.type) || "balanced",
    nextLevel
  );

  return {
    status: 2,
    monster: Object.assign({}, wordState.monster, {
      level: nextLevel,
      form: getMonsterForm(nextLevel),
      monsterIconKey: nextIconKey,
      monsterAsset: getMonsterAssetPath(nextIconKey)
    }),
    srs: {
      interval: nextInterval,
      nextReviewTime: getNextMidnight(timestamp, nextInterval)
    },
    repeatToday: false,
    lastReviewResult: "success",
    lastReviewTime: timestamp,
    masteredAt: wordState.masteredAt || 0,
    failedFromLevel: null
  };
}

function applyReviewFailure(wordState, timestamp) {
  const currentLevel = Number(wordState.monster && wordState.monster.level) || 0;
  const nextLevel = currentLevel < 2 ? Math.max(0, currentLevel - 1) : 2;
  const failedFromLevel = wordState.repeatToday
    ? wordState.failedFromLevel !== undefined && wordState.failedFromLevel !== null
      ? wordState.failedFromLevel
      : currentLevel
    : currentLevel;
  const nextIconKey = buildMonsterIconKey(
    (wordState.monster && wordState.monster.type) || "balanced",
    nextLevel
  );

  return {
    status: 2,
    monster: Object.assign({}, wordState.monster, {
      level: nextLevel,
      form: getMonsterForm(nextLevel),
      monsterIconKey: nextIconKey,
      monsterAsset: getMonsterAssetPath(nextIconKey)
    }),
    srs: {
      interval: 0,
      nextReviewTime: timestamp
    },
    repeatToday: true,
    lastReviewResult: "failure",
    lastReviewTime: timestamp,
    masteredAt: wordState.masteredAt || 0,
    failedFromLevel
  };
}

module.exports = {
  MAX_LEVEL,
  ONE_DAY_MS,
  LEVEL_INTERVALS,
  DAY_BOUNDARY_HOUR,
  getNextMidnight,
  getCycleDateString,
  getMonsterForm,
  getDisplayLevel,
  getStageLabel,
  getNextIntervalForLevel,
  createMonster,
  createSrsState,
  applyReviewSuccess,
  applyReviewFailure
};
