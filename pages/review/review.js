const { readActiveDeckId } = require("../../utils/learning-store");
const reviewController = require("./review-controller");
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

function getCompactPosTag(type) {
  const raw = String(type || "").trim();
  const lower = raw.toLowerCase();

  if (raw.includes("动") || lower.includes("verb")) {
    return "[v.]";
  }

  if (raw.includes("形") || lower.includes("adjective")) {
    return "[adj.]";
  }

  if (raw.includes("副") || lower.includes("adverb")) {
    return "[adv.]";
  }

  if (raw.includes("名") || lower.includes("noun")) {
    return "[n.]";
  }

  if (raw.includes("短语") || lower.includes("phrase")) {
    return "[phr.]";
  }

  return "[eng.]";
}

createGuardedPage("pages/review/review", {
  data: {
    deckId: "",
    currentMonster: null,
    options: [],
    revealMeaning: false,
    locked: false,
    shouldShake: false,
    hintUsed: false,
    critProgress: 100,
    critState: "active",
    critBarStyle: "width:100%;",
    waveLabel: "",
    waveRemaining: 0,
    selectedOptionKey: "",
    answerFlashTone: "",
    isCorrectFeedbackActive: false,
    answerTransitioning: false,
    showFailureOverlay: false,
    failurePosTag: "",
    failureMeaning: ""
  },

  onLoad(options) {
      const deckId = options && options.deck ? options.deck : readActiveDeckId();
      wx.setNavigationBarTitle({
        title: "复习战场"
      });

      if (!deckId) {
        redirectToDeckPicker();
        return;
      }

      this.refresh(deckId);
  },

  onShow() {
      const deckId = this.data.deckId || readActiveDeckId();
      if (!deckId) {
        return;
      }

      this.refresh(deckId);
  },

  onHide() {
    this.clearCritTimer();
    this.clearAnswerTimers();
    this.clearShakeTimer();
  },

  onUnload() {
    this.clearCritTimer();
    this.clearAnswerTimers();
    this.clearShakeTimer();
  },

  refresh(deckId) {
    const payload = reviewController.fetchDataPayload(deckId);

    if (!payload || !payload.deckId) {
      redirectToDeckPicker("题库状态异常，请重新选择");
      return;
    }

    const waveMeta = payload.waveMeta || {};
    const reviewQueue = payload.reviewQueue || [];

    this.clearCritTimer();
    this.clearAnswerTimers();
    this.clearShakeTimer();

    this.setData({
      deckId,
      currentMonster: payload.currentMonster,
      options: payload.options || [],
      revealMeaning: false,
      locked: false,
      shouldShake: false,
      hintUsed: false,
      critProgress: payload.currentMonster ? 100 : 0,
      critState: payload.currentMonster ? "active" : "timeout",
      critBarStyle: payload.currentMonster ? "width:100%;" : "width:0%;",
      waveLabel: waveMeta && waveMeta.waveNumber
        ? `第 ${waveMeta.waveNumber}/${waveMeta.totalWaves} 波`
        : "",
      waveRemaining: reviewQueue.length,
      selectedOptionKey: "",
      answerFlashTone: "",
      isCorrectFeedbackActive: false,
      answerTransitioning: false,
      showFailureOverlay: false,
      failurePosTag: "",
      failureMeaning: ""
    });

    this.cardStartTime = Date.now();
    this.startCritTimer();
  },

  startCritTimer() {
    if (!this.data.currentMonster) {
      return;
    }

    const startTime = Date.now();
    this.critTimer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const progress = Math.max(0, 100 - (elapsed / 2000) * 100);

      if (progress <= 0) {
        this.clearCritTimer();
        this.setData({
          critProgress: 0,
          critState: "timeout",
          critBarStyle: "width:0%;"
        });
        return;
      }

      this.setData({
        critProgress: progress,
        critBarStyle: `width:${progress}%;`
      });
    }, 80);
  },

  clearCritTimer() {
    if (this.critTimer) {
      clearInterval(this.critTimer);
      this.critTimer = null;
    }
  },

  clearAnswerTimers() {
    if (this.answerTransitionTimer) {
      clearTimeout(this.answerTransitionTimer);
      this.answerTransitionTimer = null;
    }

    if (this.answerAdvanceTimer) {
      clearTimeout(this.answerAdvanceTimer);
      this.answerAdvanceTimer = null;
    }
  },

  clearShakeTimer() {
    if (this.shakeTimer) {
      clearTimeout(this.shakeTimer);
      this.shakeTimer = null;
    }
  },

  handleReveal() {
    if (!this.data.currentMonster || this.data.revealMeaning) {
      return;
    }

    this.clearCritTimer();
    this.setData({
      revealMeaning: true,
      hintUsed: true,
      critState: "hint",
      critBarStyle: "width:100%;"
    });
  },

  handleOptionTap(event) {
    if (this.data.locked || !this.data.currentMonster) {
      return;
    }

    const { correct, optionKey } = event.currentTarget.dataset;
    const isCorrect = !!correct;
    const responseTime = Date.now() - (this.cardStartTime || Date.now());
    const wasCritActive = this.data.critState === "active";
    const frozenProgress = Math.max(0, this.data.critProgress || 0);
    const isCrit = isCorrect && wasCritActive && responseTime <= 2000 && !this.data.hintUsed;

    this.clearCritTimer();
    this.clearAnswerTimers();
    this.clearShakeTimer();

    if (!isCorrect) {
      this.setData({ shouldShake: true });
      wx.vibrateShort({ type: "medium" });
      this.shakeTimer = setTimeout(() => {
        this.setData({ shouldShake: false });
        this.shakeTimer = null;
      }, 320);
    } else {
      wx.vibrateShort({ type: isCrit ? "heavy" : "light" });
    }

    const partialFeedback = reviewController.submitAnswer(this.data.currentMonster, isCorrect, isCrit);
    if (!partialFeedback) {
      return;
    }

    const nextCritState = isCorrect
      ? (wasCritActive ? (isCrit ? "frozen-crit" : "frozen") : this.data.critState)
      : "danger";
    const nextCritWidth = wasCritActive ? `width:${frozenProgress}%;` : this.data.critBarStyle;

    if (isCorrect) {
      this.setData({
        locked: true,
        selectedOptionKey: optionKey,
        answerFlashTone: isCrit ? "crit" : "success",
        critState: nextCritState,
        critBarStyle: nextCritWidth,
        isCorrectFeedbackActive: true,
        answerTransitioning: false
      });

      this.answerTransitionTimer = setTimeout(() => {
        this.setData({
          answerTransitioning: true
        });
        this.answerTransitionTimer = null;
      }, 180);

      this.answerAdvanceTimer = setTimeout(() => {
        this.refresh(this.data.deckId);
        this.answerAdvanceTimer = null;
      }, 420);
      return;
    }

    this.setData({
      locked: true,
      selectedOptionKey: optionKey,
      answerFlashTone: "danger",
      isCorrectFeedbackActive: false,
      answerTransitioning: false,
      critState: nextCritState,
      critBarStyle: nextCritWidth,
      showFailureOverlay: true,
      failurePosTag: getCompactPosTag(this.data.currentMonster.type),
      failureMeaning: this.data.currentMonster.meaning
    });
  },

  handleFailureAdvance() {
    if (!this.data.showFailureOverlay) {
      return;
    }

    this.refresh(this.data.deckId);
  },

  handleGoDashboard() {
    wx.switchTab({
      url: "/pages/dashboard/dashboard"
    });
  }
});
