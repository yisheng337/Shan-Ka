const {
  buildOverview,
  readActiveDeckId,
  hasActiveDeckSelection
} = require("../../utils/learning-store");
const {
  readCurrentPlan,
  readUserSettings,
  buildLearningPool,
  appendLearningPool,
  countDueReview,
  isPlanCompleted,
  readLearningSession,
  getLearningWordsForDeck
} = require("../../utils/progress-repository");
const { getDeckById } = require("../../utils/deck-store");

function getDeckTitle(deckId) {
  const deck = getDeckById(deckId);
  return deck ? (deck.label || deck.title) : "当前题库";
}

function buildPrimaryAction(payload) {
  if (payload.reviewDueCount > 0) {
    return {
      label: "进入复习战场",
      hint: `当前还有 ${payload.reviewDueCount} 只怪兽到期待复习，先把这轮战斗清掉更稳。`
    };
  }

  if (payload.activeLearningCount > 0) {
    return {
      label: "继续捕获怪兽",
      hint: `还有 ${payload.activeLearningCount} 个单词在训练中，先完成这一轮学习任务。`
    };
  }

  if (!payload.currentPlan) {
    return {
      label: "开启今日计划",
      hint: "今天的新词不会自动发放，需要你手动开启计划后才会进入第一波训练。"
    };
  }

  if (payload.isPlanCompleted) {
    return {
      label: "继续寻找怪兽",
      hint: "今天的主线已经完成。如果你还有精力，可以继续追加一波额外探索。"
    };
  }

  return {
    label: "继续捕获怪兽",
    hint: "当前已有进行中的学习计划，先把这一轮完成再说。"
  };
}

function buildDeckSelectionRequiredPayload() {
  return {
    heroDeckLabel: "开始前",
    continueLabel: "先选择题库",
    continueHint: "你还没有选择题库。先去题库页确定一条主线，首页和学习流才会开始正常推进。",
    planActionLabel: "去选题库",
    todayCount: 0,
    masteredCount: 0,
    mistakeCount: 0,
    hatchingCount: 0,
    trainingCount: 0,
    streak: 0,
    todayWrongCount: 0,
    heatmapWeeks: [],
    planSize: "--",
    planDeckLabel: "未选择题库",
    reviewDueCount: 0,
    completedCount: 0,
    deckId: "",
    needsDeckSelection: true,
    _activeLearningCount: 0
  };
}

class DashboardController {
  constructor() {
    this._cachedPayload = null;
  }

  fetchDashboardPayload() {
    const deckId = readActiveDeckId();
    const currentPlan = readCurrentPlan();
    const settings = readUserSettings();

    if (!deckId) {
      const payload = buildDeckSelectionRequiredPayload();
      this._cachedPayload = payload;
      return payload;
    }

    const validPlan = currentPlan && currentPlan.deckId === deckId ? currentPlan : null;
    const overview = buildOverview(deckId);
    const deck = getDeckById(deckId);
    const activeLearning = deck ? getLearningWordsForDeck(deckId, deck.cards || []) : [];
    const reviewDueCount = countDueReview(deckId);

    const actionState = buildPrimaryAction({
      currentPlan: validPlan,
      activeLearningCount: activeLearning.length,
      reviewDueCount,
      isPlanCompleted: isPlanCompleted(deckId)
    });

    const hasPlanState = !!validPlan || activeLearning.length > 0 || reviewDueCount > 0;
    const payload = {
      heroDeckLabel: deckId === "ielts" ? "雅思主线" : "当前题库",
      continueLabel: actionState.label,
      continueHint: actionState.hint,
      planActionLabel: hasPlanState ? "查看计划" : "设置计划",
      todayCount: overview.todayCount,
      masteredCount: overview.masteredCount,
      mistakeCount: overview.mistakeCount,
      hatchingCount: overview.hatchingCount,
      trainingCount: overview.trainingCount,
      streak: overview.streak,
      todayWrongCount: overview.todayWrongCount,
      heatmapWeeks: overview.heatmapWeeks,
      planSize: validPlan && validPlan.dailyGoal ? validPlan.dailyGoal : (settings.defaultPlanSize || 10),
      planDeckLabel: getDeckTitle(deckId),
      reviewDueCount,
      completedCount: validPlan ? (validPlan.mainCompletedCount + validPlan.extraCompletedCount) : 0,
      deckId,
      needsDeckSelection: false,
      _activeLearningCount: activeLearning.length
    };

    this._cachedPayload = payload;
    return payload;
  }

  getNavigationAction() {
    const payload = this._cachedPayload || this.fetchDashboardPayload();

    if (payload.needsDeckSelection || !payload.deckId || !hasActiveDeckSelection()) {
      return {
        switchTabUrl: "/pages/home/home"
      };
    }

    const deckId = payload.deckId;
    const deck = getDeckById(deckId);
    const currentPlan = readCurrentPlan();
    const validPlan = currentPlan && currentPlan.deckId === deckId ? currentPlan : null;
    const activeLearningCount = payload._activeLearningCount != null
      ? payload._activeLearningCount
      : (deck ? getLearningWordsForDeck(deckId, deck.cards || []).length : 0);

    if (payload.reviewDueCount > 0) {
      return { url: `/pages/review/review?deck=${deckId}` };
    }

    if (activeLearningCount > 0) {
      return { url: `/pages/index/index?deck=${deckId}` };
    }

    if (!validPlan) {
      if (!deck || !Array.isArray(deck.cards) || !deck.cards.length) {
        return {
          message: "当前题库还没有词卡。"
        };
      }

      const nextPlanSize = readUserSettings().defaultPlanSize || 10;
      const createdPlan = buildLearningPool(deckId, deck.cards, nextPlanSize);

      if (!createdPlan) {
        return { url: `/pages/study-plan/index?deck=${deckId}` };
      }

      return {
        url: `/pages/index/index?deck=${deckId}`,
        toast: "今日计划已开启"
      };
    }

    if (isPlanCompleted(deckId)) {
      const session = readLearningSession(deckId);
      return {
        promptOverwrite: true,
        completedCount: session && Array.isArray(session.masteredWords) ? session.masteredWords.length : 0
      };
    }

    return { url: `/pages/index/index?deck=${deckId}` };
  }

  appendExtraWave(deckId) {
    const targetDeckId = String(deckId || readActiveDeckId() || "").trim();

    if (!targetDeckId) {
      return {
        success: false,
        message: "请先选择题库。"
      };
    }

    const deck = getDeckById(targetDeckId);
    const currentPlan = readCurrentPlan();
    const validPlan = currentPlan && currentPlan.deckId === targetDeckId ? currentPlan : null;

    if (!deck || !Array.isArray(deck.cards) || !deck.cards.length) {
      return {
        success: false,
        message: "当前题库还没有词卡。"
      };
    }

    if (!validPlan || !isPlanCompleted(targetDeckId)) {
      return {
        success: false,
        message: "请先完成今天的主线，再开启额外探索。"
      };
    }

    if (countDueReview(targetDeckId) > 0) {
      return {
        success: false,
        message: "还有到期复习没清掉，先去复习战场。"
      };
    }

    if (getLearningWordsForDeck(targetDeckId, deck.cards || []).length > 0) {
      return {
        success: false,
        message: "请先完成当前学习任务。"
      };
    }

    const result = appendLearningPool(targetDeckId, deck.cards, 10);

    if (!result) {
      return {
        success: false,
        message: "当前无法继续追加新的探索波次。"
      };
    }

    return {
      success: true,
      deckId: targetDeckId
    };
  }
}

module.exports = new DashboardController();
