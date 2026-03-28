const { readActiveDeckId } = require("../../utils/learning-store");
const indexController = require("./index-controller");
const { createGuardedPage } = require("../../utils/page-guard");

function redirectToDeckPicker(message) {
  wx.showToast({
    title: message || "请先选择题库",
    icon: "none"
  });
  wx.switchTab({
    url: "/pages/home/home"
  });
}

createGuardedPage("pages/index/index", {
  data: {
    deckId: "",
    activeDeckLabel: "",
    activeDeckTitle: "",
    currentWord: null,
    isFlipped: false,
    isTransitioning: false,
    shouldShake: false,
    completed: true,
    todayCount: 0,
    masteredCount: 0,
    mistakeCount: 0,
    unknownCount: 0,
    progressPercent: 0,
    planTargetCount: 0,
    planCompletedCount: 0,
    battleFeedbackTone: "idle",
    battleFeedbackKicker: "Learning",
    battleFeedbackTitle: "学习波次已就绪",
    battleFeedbackText: "点击卡片查看释义，再决定是否把它捕获进复习战场。",
    forceReview: false,
    reviewDueCount: 0,
    showExtraExplorePrompt: false
  },

  onLoad(options) {
      const deckId = options && options.deck ? options.deck : readActiveDeckId();
      wx.setNavigationBarTitle({
        title: "怪兽词卡"
      });

      if (!deckId) {
        redirectToDeckPicker();
        return;
      }

      const payload = indexController.init(deckId);
      if (!payload) {
        redirectToDeckPicker("题库状态异常，请重新选择");
        return;
      }

      this.applyPayload(payload);
  },

  onShow() {
      if (!this.data.deckId) {
        return;
      }

      const payload = indexController.fetchDataPayload();
      if (!payload) {
        redirectToDeckPicker("题库状态异常，请重新选择");
        return;
      }

      this.applyPayload(payload);
  },

  onHide() {
    this.clearTimers();
  },

  onUnload() {
    this.clearTimers();
  },

  clearTimers() {
    if (this.redirectTimer) {
      clearTimeout(this.redirectTimer);
      this.redirectTimer = null;
    }

    if (this.answerTimer) {
      clearTimeout(this.answerTimer);
      this.answerTimer = null;
    }

    if (this.shakeTimer) {
      clearTimeout(this.shakeTimer);
      this.shakeTimer = null;
    }
  },

  applyPayload(payload) {
    this.setData({
      ...payload,
      showExtraExplorePrompt: false
    });

    if (payload && payload.redirectToPlan && payload.deckId) {
      if (this.redirectingToPlan) {
        return;
      }

      this.redirectingToPlan = true;
      wx.showToast({
        title: "请先设置并开启今日计划",
        icon: "none"
      });

      this.redirectTimer = setTimeout(() => {
        wx.redirectTo({
          url: `/pages/study-plan/index?deck=${payload.deckId}`
        });
        this.redirectTimer = null;
      }, 180);
      return;
    }

    if (payload && payload.forceReview && payload.deckId) {
      if (this.redirectingToReview) {
        return;
      }

      this.redirectingToReview = true;
      wx.showToast({
        title: `仍有 ${payload.reviewDueCount || 0} 只怪兽待清理`,
        icon: "none"
      });

      this.redirectTimer = setTimeout(() => {
        wx.redirectTo({
          url: `/pages/review/review?deck=${payload.deckId}`
        });
        this.redirectTimer = null;
      }, 180);
      return;
    }

    this.redirectingToPlan = false;
    this.redirectingToReview = false;
  },

  handleFlip() {
    if (!this.data.currentWord || this.data.isTransitioning) {
      return;
    }

    this.setData(indexController.flipCard(this.data.isFlipped));
  },

  handleCardTouchStart(event) {
    const touch = event.touches && event.touches[0];
    this.touchStartX = touch ? touch.clientX : 0;
  },

  handleCardTouchEnd(event) {
    const touch = event.changedTouches && event.changedTouches[0];
    const endX = touch ? touch.clientX : 0;
    const deltaX = endX - (this.touchStartX || 0);

    const nextState = indexController.swipeCard(deltaX);
    if (nextState) {
      this.setData(nextState);
    }
  },

  handleKnown() {
    this.handleAnswer(true);
  },

  handleUnknown() {
    this.handleAnswer(false);
  },

  handleAnswer(isKnown) {
    if (this.data.isTransitioning || !this.data.currentWord) {
      return;
    }

    if (!isKnown) {
      this.setData({ shouldShake: true });
      wx.vibrateShort({ type: "medium" });
      this.shakeTimer = setTimeout(() => {
        this.setData({ shouldShake: false });
        this.shakeTimer = null;
      }, 400);
    } else {
      wx.vibrateShort({ type: "light" });
    }

    this.setData({ isTransitioning: true });

    const wordSnapshot = this.data.currentWord;
    this.answerTimer = setTimeout(() => {
      const nextState = indexController.answerWord(isKnown, wordSnapshot);
      if (!nextState) {
        this.setData({ isTransitioning: false });
        this.answerTimer = null;
        return;
      }

      this.applyPayload({
        ...nextState,
        isTransitioning: false
      });
      this.answerTimer = null;
    }, 300);
  },

  showExtraExplorePrompt() {
    this.setData({
      showExtraExplorePrompt: true
    });
  },

  hideExtraExplorePrompt() {
    this.setData({
      showExtraExplorePrompt: false
    });
  },

  noop() {},

  confirmExtraExplore() {
    const nextState = indexController.appendExtraWave();

    if (!nextState) {
      wx.showToast({
        title: "当前无法追加新一波怪兽",
        icon: "none"
      });
      return;
    }

    wx.vibrateShort({ type: "light" });
    this.applyPayload(nextState);
    wx.showToast({
      title: "增援已到达，新的怪兽正在靠近",
      icon: "none"
    });
  },

  restartSession() {
    this.showExtraExplorePrompt();
  },

  backToHome() {
    wx.switchTab({
      url: "/pages/dashboard/dashboard"
    });
  }
});
