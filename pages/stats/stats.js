const { getAllDecks } = require("../../utils/deck-store");
const {
  buildDeckProgress,
  buildOverview,
  readActiveDeckId,
  hasActiveDeckSelection
} = require("../../utils/learning-store");
const { createGuardedPage } = require("../../utils/page-guard");

function redirectToDeckPicker() {
  wx.showToast({
    title: "请先选择题库",
    icon: "none"
  });

  wx.switchTab({
    url: "/pages/home/home"
  });
}

createGuardedPage("pages/stats/stats", {
  data: {
    currentDeckTitle: "未选择题库",
    todayCount: 0,
    masteredCount: 0,
    mistakeCount: 0,
    hatchingCount: 0,
    trainingCount: 0,
    streak: 0,
    todayWrongCount: 0,
    deckStats: []
  },

  onShow() {
      const activeDeckId = readActiveDeckId();
      const overview = buildOverview(activeDeckId);
      const decks = getAllDecks();
      const deckStats = decks.map(buildDeckProgress);
      const currentDeck = activeDeckId ? decks.find((item) => item.id === activeDeckId) || null : null;

      this.setData({
        currentDeckTitle: currentDeck ? currentDeck.title : "未选择题库",
        todayCount: overview.todayCount,
        masteredCount: overview.masteredCount,
        mistakeCount: overview.mistakeCount,
        hatchingCount: overview.hatchingCount,
        trainingCount: overview.trainingCount,
        streak: overview.streak,
        todayWrongCount: overview.todayWrongCount,
        deckStats
      });
  },

  handleOpenCodex() {
    if (!hasActiveDeckSelection()) {
      redirectToDeckPicker();
      return;
    }

    const deckId = readActiveDeckId();
    if (!deckId) {
      redirectToDeckPicker();
      return;
    }

    wx.navigateTo({
      url: `/pages/codex/codex?deck=${deckId}`
    });
  },

  handleOpenMistakes() {
    if (!hasActiveDeckSelection()) {
      redirectToDeckPicker();
      return;
    }

    const deckId = readActiveDeckId();
    if (!deckId) {
      redirectToDeckPicker();
      return;
    }

    wx.navigateTo({
      url: `/pages/mistakes/index?deck=${deckId}`
    });
  }
});
