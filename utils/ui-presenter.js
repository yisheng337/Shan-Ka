const {
  normalizeMonsterType,
  buildMonsterIconKey,
  getMonsterAssetPath
} = require("./monster-visuals");

function buildLearningFeedback(mode, word) {
  if (mode === "known") {
    return {
      battleFeedbackTone: "win",
      battleFeedbackKicker: "Capture",
      battleFeedbackTitle: `${word.word} 已捕获`,
      battleFeedbackText: "怪兽已进入孵化状态，会在明天 4 点于复习战场苏醒。"
    };
  }

  if (mode === "unknown") {
    return {
      battleFeedbackTone: "retreat",
      battleFeedbackKicker: "Loop",
      battleFeedbackTitle: `${word.word} 会再次出现`,
      battleFeedbackText: "它会继续留在当前学习 Wave 中，短循环后再次出现。"
    };
  }

  if (mode === "complete") {
    return {
      battleFeedbackTone: "victory",
      battleFeedbackKicker: "Wave clear",
      battleFeedbackTitle: "当前学习波次已清空",
      battleFeedbackText: "你可以返回首页处理复习战场，或继续开启新一轮学习。"
    };
  }

  if (mode === "revealed") {
    return {
      battleFeedbackTone: "idle",
      battleFeedbackKicker: "Meaning",
      battleFeedbackTitle: `${word.word} 的释义已展开`,
      battleFeedbackText: "看完释义后，再判断自己是否已经真正记住它。"
    };
  }

  return {
    battleFeedbackTone: "idle",
    battleFeedbackKicker: "Learning",
    battleFeedbackTitle: word && word.word ? `当前单词：${word.word}` : "学习波次已就绪",
    battleFeedbackText: "点击卡片查看释义，再决定是否将它捕获进复习战场。"
  };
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

// 统一给复习页补齐怪兽展示字段，避免页面自己重复拼资源路径。
function enrichMonster(monster) {
  if (!monster) {
    return null;
  }

  const monsterType = normalizeMonsterType(
    (monster.monster && monster.monster.type) || monster.type
  );
  const monsterLevel = Number((monster.monster && monster.monster.level) || monster.level) || 0;
  const monsterIconKey = buildMonsterIconKey(monsterType, monsterLevel);
  const monsterAsset =
    getMonsterAssetPath(monsterIconKey) ||
    monster.monsterAsset ||
    (monster.monster && monster.monster.monsterAsset);

  return Object.assign({}, monster, {
    monsterIconKey,
    monsterAsset,
    monster: Object.assign({}, monster.monster || {}, {
      type: monsterType,
      monsterIconKey,
      monsterAsset
    }),
    monsterRoleLabel: formatMonsterType(monster.monster && monster.monster.type),
    monsterFormLabel: formatMonsterForm(monster.monster && monster.monster.form)
  });
}

module.exports = {
  buildLearningFeedback,
  formatMonsterType,
  formatMonsterForm,
  enrichMonster
};
