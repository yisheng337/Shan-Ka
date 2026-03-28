const { readActiveDeckId } = require("../../utils/learning-store");
const { searchMistakeArchive } = require("../../utils/progress-repository");
const {
  normalizeMonsterType,
  buildMonsterIconKey,
  getMonsterAssetPath
} = require("../../utils/monster-visuals");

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
    this.refreshMonsters(deckId, "");
  },

  onShow() {
    const deckId = this.data.deckId || readActiveDeckId();
    if (!deckId) {
      redirectToDeckPicker();
      return;
    }

    this.refreshMonsters(deckId, this.data.keyword || "");
  },

  handleInput(event) {
    const keyword = event.detail.value || "";
    this.setData({
      keyword
    });
    this.refreshMonsters(this.data.deckId, keyword);
  },

  refreshMonsters(deckId, keyword) {
    this.setData({
      monsters: enrichMonsters(searchMistakeArchive(keyword, deckId))
    });
  }
});
