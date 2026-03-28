const {
  getOfficialDecksForDisplay,
  getStandaloneCloudDecks,
  readCustomDecks
} = require("../../utils/deck-store");
const { syncCloudDeckCatalog } = require("../../utils/cloudbase/deck-sync");
const { buildDeckProgressSummary, saveActiveDeckId, readActiveDeckId } = require("../../utils/learning-store");
const { createGuardedPage } = require("../../utils/page-guard");

createGuardedPage("pages/home/home", {
  data: {
    activeDeckId: "",
    officialDecks: [],
    cloudDecks: [],
    customDecks: [],
    customDecksPreview: [],
    showCustomToast: false,
    customToastMessage: ""
  },

  syncDeckState(activeDeckId) {
    const officialDecks = getOfficialDecksForDisplay().map(buildDeckProgressSummary);
    const cloudDecks = getStandaloneCloudDecks().map(buildDeckProgressSummary);
    const customDecks = readCustomDecks().map(buildDeckProgressSummary);

    this.setData({
      activeDeckId,
      officialDecks,
      cloudDecks,
      customDecks,
      customDecksPreview: customDecks.slice(0, 2)
    });
  },

  onShow() {
    this._deckSyncTicket = (this._deckSyncTicket || 0) + 1;
    const currentTicket = this._deckSyncTicket;

    this.syncDeckState(readActiveDeckId());
    syncCloudDeckCatalog().then(() => {
      if (this._deckSyncTicket !== currentTicket) {
        return;
      }

      this.syncDeckState(readActiveDeckId());
    });
  },

  onHide() {
    this._deckSyncTicket = (this._deckSyncTicket || 0) + 1;
    this.clearToastTimer();
  },

  onUnload() {
    this._deckSyncTicket = (this._deckSyncTicket || 0) + 1;
    this.clearToastTimer();
  },

  clearToastTimer() {
    if (this._toastTimer) {
      clearTimeout(this._toastTimer);
      this._toastTimer = null;
    }
  },

  handleDeckEntry(event) {
    const deckId = event.currentTarget.dataset.deckId;
    const available = event.currentTarget.dataset.available;

    if (!available) {
      wx.showToast({
        title: "该题库暂未开放",
        icon: "none"
      });
      return;
    }

    saveActiveDeckId(deckId);
    this.syncDeckState(deckId);

    wx.vibrateShort({ type: "medium" });

    this.setData({
      showCustomToast: true,
      customToastMessage: "已切换当前题库"
    });

    this.clearToastTimer();
    this._toastTimer = setTimeout(() => {
      this.setData({ showCustomToast: false });
      this._toastTimer = null;
    }, 2000);
  },

  openCreateDeck() {
    wx.showToast({
      title: "闪电制卡将在后续版本开放",
      icon: "none"
    });
  }
});
