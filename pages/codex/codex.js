const { readActiveDeckId } = require("../../utils/learning-store");
const { searchMonsterArchive } = require("../../utils/progress-repository");
const {
  normalizeMonsterType,
  buildMonsterIconKey,
  getMonsterAssetPath
} = require("../../utils/monster-visuals");

const FILTER_OPTIONS = [
  { id: "overview", label: "怪兽总览" },
  { id: "active", label: "未收藏怪兽" },
  { id: "collected", label: "已收藏怪兽" }
];

function redirectToDeckPicker() {
  wx.showToast({
    title: "请先选择题库",
    icon: "none"
  });

  wx.switchTab({
    url: "/pages/home/home"
  });
}

function formatMonsterType(type) {
  const labels = {
    power: "力量型",
    magic: "魔法型",
    speed: "速度型",
    guard: "防御型",
    balanced: "平衡型"
  };

  return labels[type] || "平衡型";
}

function formatMonsterForm(form) {
  const labels = {
    egg: "蛋形态",
    young: "幼年体",
    grown: "成长期",
    elite: "精英体",
    lord: "终极体"
  };

  return labels[form] || "未知形态";
}

function formatMonsterStatus(item) {
  if (item.status === 3) {
    return "已收藏";
  }

  if (item.isHatchingToday || ((item.monster && item.monster.level) || 0) === 0) {
    return "孵化中";
  }

  return "训练中";
}

function enrichMonsters(monsters) {
  return (monsters || []).map((item) =>
    Object.assign({}, item, {
      monsterIconKey: buildMonsterIconKey(
        normalizeMonsterType(item.monster && item.monster.type),
        Number(item.monster && item.monster.level) || 0
      ),
      monsterAsset: getMonsterAssetPath(
        buildMonsterIconKey(
          normalizeMonsterType(item.monster && item.monster.type),
          Number(item.monster && item.monster.level) || 0
        )
      ) || item.monsterAsset,
      statusLabel: formatMonsterStatus(item),
      monsterRoleLabel: formatMonsterType(item.monster && item.monster.type),
      monsterFormLabel: formatMonsterForm(item.monster && item.monster.form)
    })
  );
}

Page({
  data: {
    deckId: "",
    keyword: "",
    filterMode: "overview",
    filterOptions: FILTER_OPTIONS,
    monsters: []
  },

  onLoad(options) {
    const deckId = options && options.deck ? options.deck : readActiveDeckId();

    if (!deckId) {
      redirectToDeckPicker();
      return;
    }

    this.setData({
      deckId
    });
    this.refreshMonsters(deckId, "", "overview");
  },

  onShow() {
    const deckId = this.data.deckId || readActiveDeckId();
    if (!deckId) {
      redirectToDeckPicker();
      return;
    }

    this.refreshMonsters(
      deckId,
      this.data.keyword || "",
      this.data.filterMode || "overview"
    );
  },

  handleInput(event) {
    const keyword = event.detail.value || "";
    this.setData({
      keyword
    });
    this.refreshMonsters(this.data.deckId, keyword, this.data.filterMode);
  },

  handleFilterTap(event) {
    const mode = event.currentTarget.dataset.mode || "overview";

    if (mode === this.data.filterMode) {
      return;
    }

    this.setData({
      filterMode: mode
    });
    this.refreshMonsters(this.data.deckId, this.data.keyword || "", mode);
  },

  refreshMonsters(deckId, keyword, filterMode) {
    this.setData({
      monsters: enrichMonsters(searchMonsterArchive(keyword, deckId, filterMode))
    });
  }
});
