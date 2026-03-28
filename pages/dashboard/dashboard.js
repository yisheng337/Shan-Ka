const dashboardController = require("./dashboard-controller");
const {
  readActiveDeckId,
  hasActiveDeckSelection,
  hasSeenDeckOnboarding,
  markDeckOnboardingSeen
} = require("../../utils/learning-store");
const { createGuardedPage } = require("../../utils/page-guard");
const { readCurrentPlan } = require("../../utils/progress-repository");

const DASHBOARD_NOTICE_KEY = "monster_dashboard_notice_v1";

let hasPlayedColdStart = false;

function easeOutExpo(x) {
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function getCurrentHour() {
  const offset = wx.getStorageSync("DEBUG_TIME_OFFSET") || 0;
  return new Date(Date.now() + Number(offset)).getHours();
}

function getGreetingCopy() {
  const hour = getCurrentHour();

  if (hour >= 4 && hour < 11) {
    return {
      title: "Rise and shine. Ready for today's waves?",
      subtitle: "晨光刚亮，准备好迎接今天的波次了吗？"
    };
  }

  if (hour >= 11 && hour < 17) {
    return {
      title: "Keep the momentum going.",
      subtitle: "保持势头，别让怪兽偷走你的节奏。"
    };
  }

  if (hour >= 17 && hour < 23) {
    return {
      title: "One last push before rest.",
      subtitle: "休息之前，再完成一轮冲刺。"
    };
  }

  return {
    title: "Still fighting? The monsters are almost cleared.",
    subtitle: "还在奋战？怪兽已经快被清空了。"
  };
}

createGuardedPage("pages/dashboard/dashboard", {
  data: {
    heroDeckLabel: "英语主线",
    continueLabel: "开启今日计划",
    continueHint: "今天的新词不会自动发放，需要你手动开启计划后才会进入训练。",
    planActionLabel: "设置计划",
    todayCount: 0,
    masteredCount: 0,
    mistakeCount: 0,
    hatchingCount: 0,
    trainingCount: 0,
    streak: 0,
    todayWrongCount: 0,
    heatmapWeeks: [],
    planSize: 10,
    planDeckLabel: "当前题库",
    reviewDueCount: 0,
    displayReviewDueCount: 0,
    showAppendPrompt: false,
    completedCount: 0,
    showTopNotice: false,
    noticeMessage: "",
    showLaunchToast: false,
    isColdStart: false,
    greetingTitle: "",
    greetingSubtitle: ""
  },

  onHide() {
    if (this.data.showLaunchToast) {
      this.setData({ showLaunchToast: false });
    }
    this.clearDashboardTimers();
  },

  onUnload() {
    this.clearDashboardTimers();
  },

  scheduleDashboardTimer(key, callback, delay) {
    this.clearDashboardTimer(key);
    this._dashboardTimers = this._dashboardTimers || {};

    const timerId = setTimeout(() => {
      if (this._dashboardTimers) {
        delete this._dashboardTimers[key];
      }
      callback();
    }, delay);

    this._dashboardTimers[key] = timerId;
    return timerId;
  },

  clearDashboardTimer(key) {
    const timers = this._dashboardTimers;
    if (!timers || !timers[key]) {
      return;
    }

    clearTimeout(timers[key]);
    delete timers[key];
  },

  clearDashboardTimers() {
    const timers = this._dashboardTimers;
    if (!timers) {
      return;
    }

    Object.keys(timers).forEach((key) => {
      clearTimeout(timers[key]);
    });
    this._dashboardTimers = null;
  },

  openDeckPicker() {
    wx.showToast({
      title: "先选择题库",
      icon: "none"
    });
    wx.switchTab({
      url: "/pages/home/home"
    });
  },

  // 统一兜底：没有有效题库时，直接回题库页，避免各个按钮自己兜一遍。
  resolveActiveDeckId() {
    const activeDeckId = readActiveDeckId();

    if (!activeDeckId) {
      this.openDeckPicker();
      return "";
    }

    return activeDeckId;
  },

  onShow() {
      this.clearDashboardTimers();

      if (!hasActiveDeckSelection() && !hasSeenDeckOnboarding()) {
        markDeckOnboardingSeen();
        wx.switchTab({
          url: "/pages/home/home"
        });
        return;
      }

      const payload = dashboardController.fetchDashboardPayload();
      const isCold = !hasPlayedColdStart;
      const greeting = getGreetingCopy();
      hasPlayedColdStart = true;

      this.setData({
        ...payload,
        showAppendPrompt: false,
        showLaunchToast: false,
        isColdStart: isCold,
        greetingTitle: greeting.title,
        greetingSubtitle: greeting.subtitle
      });

      if (isCold) {
        this.animateCountUp(payload.reviewDueCount || 0);
      } else {
        this.setData({ displayReviewDueCount: payload.reviewDueCount || 0 });
      }

      const notice = wx.getStorageSync(DASHBOARD_NOTICE_KEY);
      if (notice) {
        wx.removeStorageSync(DASHBOARD_NOTICE_KEY);
        this.setData({
          showTopNotice: true,
          noticeMessage: notice
        });

        this.scheduleDashboardTimer("notice", () => {
          this.setData({
            showTopNotice: false
          });
        }, 3000);
      }
  },

  animateCountUp(target) {
    this.clearDashboardTimer("countUp");

    if (target === 0) {
      this.setData({ displayReviewDueCount: 0 });
      return;
    }

    const duration = 800;
    const startTime = Date.now();

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const currentVal = Math.floor(easeOutExpo(progress) * target);

      this.setData({ displayReviewDueCount: currentVal });

      if (progress < 1) {
        this.scheduleDashboardTimer("countUp", tick, 16);
      } else {
        this.setData({ displayReviewDueCount: target });
      }
    };

    tick();
  },

  handleContinue() {
    const action = dashboardController.getNavigationAction();

    if (action.promptOverwrite) {
      this.setData({
        showAppendPrompt: true,
        completedCount: action.completedCount
      });
      return;
    }

    if (action.message) {
      wx.showToast({
        title: action.message,
        icon: "none"
      });
      return;
    }

    if (action.switchTabUrl) {
      wx.switchTab({
        url: action.switchTabUrl
      });
      return;
    }

    if (action.url) {
      if (action.toast) {
        this.showLaunchToast(action.url);
        return;
      }

      wx.navigateTo({ url: action.url });
    }
  },

  handlePlan() {
    if (!hasActiveDeckSelection()) {
      this.openDeckPicker();
      return;
    }

    const activeDeckId = this.resolveActiveDeckId();
    if (!activeDeckId) {
      return;
    }

    const currentPlan = readCurrentPlan();
    const validPlan = currentPlan && currentPlan.deckId === activeDeckId ? currentPlan : null;
    const deckId = validPlan ? validPlan.deckId : activeDeckId;

    wx.navigateTo({
      url: `/pages/study-plan/index?deck=${deckId}`
    });
  },

  handleReview() {
    if (!hasActiveDeckSelection()) {
      this.openDeckPicker();
      return;
    }

    const activeDeckId = this.resolveActiveDeckId();
    if (!activeDeckId) {
      return;
    }

    const currentPlan = readCurrentPlan();
    const validPlan = currentPlan && currentPlan.deckId === activeDeckId ? currentPlan : null;
    const deckId = validPlan ? validPlan.deckId : activeDeckId;

    wx.navigateTo({
      url: `/pages/review/review?deck=${deckId}`
    });
  },

  handleOpenDecks() {
    wx.switchTab({
      url: "/pages/home/home"
    });
  },

  closeAppendPrompt() {
    this.setData({
      showAppendPrompt: false
    });
  },

  stopAppendPrompt() {},

  showLaunchToast(url) {
    this.setData({
      showLaunchToast: true
    });

    this.scheduleDashboardTimer("launchNavigate", () => {
      wx.navigateTo({ url });
    }, 560);

    this.scheduleDashboardTimer("launchMask", () => {
      this.setData({
        showLaunchToast: false
      });
    }, 900);
  },

  handleAppendConfirm() {
    const activeDeckId = this.resolveActiveDeckId();
    if (!activeDeckId) {
      return;
    }

    const currentPlan = readCurrentPlan();
    const validPlan = currentPlan && currentPlan.deckId === activeDeckId ? currentPlan : null;
    const deckId = validPlan ? validPlan.deckId : activeDeckId;

    this.setData({
      showAppendPrompt: false
    });

    const result = dashboardController.appendExtraWave(deckId);
    if (!result || !result.success) {
      wx.showToast({
        title: (result && result.message) || "当前无法继续追加新的探索波次。",
        icon: "none"
      });
      return;
    }

    wx.navigateTo({
      url: `/pages/index/index?deck=${result.deckId}`
    });
  }
});
