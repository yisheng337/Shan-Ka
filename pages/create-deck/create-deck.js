const { upsertCustomDeck } = require("../../utils/deck-store");
const { saveActiveDeckId } = require("../../utils/learning-store");

Page({
  data: {
    deckTitle: "",
    deckDescription: "",
    word: "",
    phonetic: "",
    meaning: "",
    type: "",
    example: "",
    collocation: "",
    mnemonic: "",
    cards: []
  },

  onLoad() {
    // 这个入口先冻结到后续版本，防止用户从旧链接或手动路由直接进入。
    wx.showToast({
      title: "闪电制卡将在后续版本开放",
      icon: "none"
    });

    this.clearRedirectTimer();
    this.redirectTimer = setTimeout(() => {
      wx.switchTab({
        url: "/pages/home/home"
      });
      this.redirectTimer = null;
    }, 180);
  },

  onHide() {
    this.clearRedirectTimer();
  },

  onUnload() {
    this.clearRedirectTimer();
  },

  clearRedirectTimer() {
    if (this.redirectTimer) {
      clearTimeout(this.redirectTimer);
      this.redirectTimer = null;
    }
  },

  handleInput(event) {
    const field = event.currentTarget.dataset.field;
    this.setData({
      [field]: event.detail.value
    });
  },

  addCard() {
    if (!this.data.word.trim() || !this.data.meaning.trim()) {
      wx.showToast({
        title: "至少填写单词和释义",
        icon: "none"
      });
      return;
    }

    const cards = this.data.cards.concat({
      word: this.data.word.trim(),
      phonetic: this.data.phonetic.trim(),
      meaning: this.data.meaning.trim(),
      type: this.data.type.trim() || "词汇",
      example: this.data.example.trim(),
      collocation: this.data.collocation.trim(),
      mnemonic: this.data.mnemonic.trim()
    });

    this.setData({
      cards,
      word: "",
      phonetic: "",
      meaning: "",
      type: "",
      example: "",
      collocation: "",
      mnemonic: ""
    });

    wx.showToast({
      title: "已加入题库草稿",
      icon: "success"
    });
  },

  saveDeck() {
    if (!this.data.deckTitle.trim()) {
      wx.showToast({
        title: "先填写题库名称",
        icon: "none"
      });
      return;
    }

    if (!this.data.cards.length) {
      wx.showToast({
        title: "至少添加一张词卡",
        icon: "none"
      });
      return;
    }

    const deckId = upsertCustomDeck({
      title: this.data.deckTitle.trim(),
      description: this.data.deckDescription.trim(),
      cards: this.data.cards
    });

    // 新建私人题库后直接切成当前题库，回到题库页就能马上继续用。
    saveActiveDeckId(deckId);

    wx.showToast({
      title: "私人题库已保存",
      icon: "success"
    });

    this.clearRedirectTimer();
    this.redirectTimer = setTimeout(() => {
      wx.switchTab({
        url: "/pages/home/home"
      });
      this.redirectTimer = null;
    }, 220);
  }
});
