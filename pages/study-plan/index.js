const { getDeckById } = require("../../utils/deck-store");
const {
  saveActiveDeckId,
  readActiveDeckId
} = require("../../utils/learning-store");
const {
  DEFAULT_PLAN_SIZE,
  DEFAULT_WAVE_SIZE,
  readUserSettings,
  saveUserSettings,
  buildLearningPool,
  appendLearningPool,
  countDueReview,
  getLearningWordsForDeck,
  readCurrentPlan,
  getStatesForDeck,
  isPlanCompleted
} = require("../../utils/progress-repository");
const {
  NOTICES,
  PLAN_OPTIONS,
  getPageCopy,
  getPlanSizeToast
} = require("./copy");

const DASHBOARD_NOTICE_KEY = "monster_dashboard_notice_v1";
const PRESET_PLAN_SIZES = [10, 20, 30, 40, 50];

function showNotice(title) {
  wx.showToast({
    title,
    icon: "none"
  });
}

function redirectToDeckPicker() {
  showNotice(NOTICES.selectDeckFirst);

  wx.switchTab({
    url: "/pages/home/home"
  });
}

function getProgressPercent(collectedCount, totalCount) {
  if (!totalCount) {
    return 0;
  }

  return Math.min(100, Math.round((collectedCount / totalCount) * 100));
}

function normalizePlanSize(planSize) {
  const numericValue = Number(planSize);

  if (!Number.isFinite(numericValue)) {
    return DEFAULT_PLAN_SIZE;
  }

  return PRESET_PLAN_SIZES.reduce((closest, current) => {
    return Math.abs(current - numericValue) < Math.abs(closest - numericValue) ? current : closest;
  }, PRESET_PLAN_SIZES[0]);
}

function buildManageSnapshot(deckId, cards, currentPlan, settings) {
  const states = getStatesForDeck(deckId, cards);
  const collectedCount = states.filter((item) => item.status === 3).length;
  const activeLearningCount = states.filter((item) => item.status === 1).length;
  const currentTarget = currentPlan
    ? currentPlan.dailyGoal + currentPlan.extraTargetCount
    : normalizePlanSize(settings.defaultPlanSize);

  return {
    totalCount: states.length,
    collectedCount,
    progressPercent: getProgressPercent(collectedCount, states.length),
    activeLearningCount,
    currentTarget,
    canExtraExplore: isPlanCompleted(deckId) && countDueReview(deckId) === 0 && activeLearningCount === 0
  };
}

Page({
  data: {
    pageMode: "setup",
    targetTitle: getPageCopy("setup").targetTitle,
    targetDesc: getPageCopy("setup").targetDesc,
    deckId: "",
    deckTitle: "",
    deckDescription: "",
    planSize: DEFAULT_PLAN_SIZE,
    planOptions: PLAN_OPTIONS,
    collectedCount: 0,
    totalCount: 0,
    progressPercent: 0,
    currentTarget: DEFAULT_PLAN_SIZE,
    canExtraExplore: false,
    showLaunchToast: false
  },

  onLoad(options) {
    const deckId = options && options.deck ? options.deck : readActiveDeckId();

    if (!deckId) {
      showNotice(NOTICES.selectDeckFirst);
      wx.switchTab({
        url: "/pages/home/home"
      });
      return;
    }

    this.loadPage(deckId);
  },

  onShow() {
    const deckId = readActiveDeckId() || this.data.deckId;
    if (!deckId) {
      return;
    }

    this.loadPage(deckId);
  },

  onHide() {
    this.clearLaunchTimers();
  },

  onUnload() {
    this.clearLaunchTimers();
  },

  clearLaunchTimers() {
    if (this.launchNavigateTimer) {
      clearTimeout(this.launchNavigateTimer);
      this.launchNavigateTimer = null;
    }

    if (this.launchMaskTimer) {
      clearTimeout(this.launchMaskTimer);
      this.launchMaskTimer = null;
    }
  },

  loadPage(deckId) {
    const deck = getDeckById(deckId);

    if (!deck) {
      saveActiveDeckId("");
      redirectToDeckPicker();
      return;
    }

    const currentPlan = readCurrentPlan();
    const scopedPlan = currentPlan && currentPlan.deckId === deck.id ? currentPlan : null;
    const settings = readUserSettings();
    const activeLearning = getLearningWordsForDeck(deck.id, deck.cards || []);
    const reviewDueCount = countDueReview(deck.id);
    const hasActiveState = activeLearning.length > 0 || reviewDueCount > 0 || !!scopedPlan;
    const pageMode = hasActiveState ? "manage" : "setup";
    const snapshot = buildManageSnapshot(deck.id, deck.cards || [], scopedPlan, settings);
    const copy = getPageCopy(pageMode);

    saveActiveDeckId(deck.id);
    wx.setNavigationBarTitle({
      title: copy.navTitle
    });

    this.setData({
      pageMode,
      targetTitle: copy.targetTitle,
      targetDesc: copy.targetDesc,
      deckId: deck.id,
      deckTitle: deck.title,
      deckDescription: deck.description,
      planSize: normalizePlanSize(settings.defaultPlanSize || DEFAULT_PLAN_SIZE),
      collectedCount: snapshot.collectedCount,
      totalCount: snapshot.totalCount,
      progressPercent: snapshot.progressPercent,
      currentTarget: snapshot.currentTarget,
      canExtraExplore: snapshot.canExtraExplore
    });
  },

  handleOptionSelect(event) {
    const nextPlanSize = normalizePlanSize(event.currentTarget.dataset.value);

    if (nextPlanSize === this.data.planSize) {
      return;
    }

    saveUserSettings({
      defaultPlanSize: nextPlanSize
    });

    this.setData({
      planSize: nextPlanSize
    });

    showNotice(getPlanSizeToast(this.data.pageMode, nextPlanSize));
  },

  handleCreatePlan() {
    const deck = getDeckById(this.data.deckId);
    const planSize = normalizePlanSize(this.data.planSize);
    const dueReviewCount = countDueReview(this.data.deckId);
    const activeLearning = getLearningWordsForDeck(this.data.deckId, deck && deck.cards ? deck.cards : []);

    if (!deck || !Array.isArray(deck.cards) || !deck.cards.length) {
      showNotice(NOTICES.emptyDeck);
      return;
    }

    if (dueReviewCount > 0) {
      showNotice(NOTICES.dueReviewExists);
      return;
    }

    if (activeLearning.length > 0) {
      showNotice(NOTICES.learningTaskPending);
      return;
    }

    saveActiveDeckId(deck.id);
    saveUserSettings({
      defaultPlanSize: planSize
    });

    const result = buildLearningPool(deck.id, deck.cards, planSize);

    if (!result) {
      showNotice(NOTICES.createPlanUnavailable);
      return;
    }

    this.showLaunchToast(deck.id);
  },

  handleExtraExplore() {
    const deck = getDeckById(this.data.deckId);
    const currentPlan = readCurrentPlan();
    const validPlan = currentPlan && currentPlan.deckId === this.data.deckId ? currentPlan : null;

    if (!this.data.canExtraExplore) {
      showNotice(NOTICES.finishMainlineFirst);
      return;
    }

    if (!deck || !Array.isArray(deck.cards) || !deck.cards.length) {
      showNotice(NOTICES.emptyDeck);
      return;
    }

    if (!validPlan || !isPlanCompleted(this.data.deckId)) {
      showNotice(NOTICES.extraExploreAfterMainline);
      return;
    }

    if (countDueReview(this.data.deckId) > 0) {
      showNotice(NOTICES.reviewBattlePending);
      return;
    }

    if (getLearningWordsForDeck(this.data.deckId, deck.cards || []).length > 0) {
      showNotice(NOTICES.learningTaskPending);
      return;
    }

    const result = appendLearningPool(deck.id, deck.cards, DEFAULT_WAVE_SIZE);

    if (!result) {
      showNotice(NOTICES.extraExploreUnavailable);
      return;
    }

    wx.setStorageSync(DASHBOARD_NOTICE_KEY, NOTICES.extraExploreArrived);
    wx.switchTab({
      url: "/pages/dashboard/dashboard"
    });
  },

  showLaunchToast(deckId) {
    this.setData({
      showLaunchToast: true
    });

    this.launchNavigateTimer = setTimeout(() => {
      wx.redirectTo({
        url: `/pages/index/index?deck=${deckId}`
      });
      this.launchNavigateTimer = null;
    }, 560);

    this.launchMaskTimer = setTimeout(() => {
      this.setData({
        showLaunchToast: false
      });
      this.launchMaskTimer = null;
    }, 900);
  }
});
