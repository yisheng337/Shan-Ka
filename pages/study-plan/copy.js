const MANAGE_COPY = Object.freeze({
  navTitle: "计划管理中心",
  targetTitle: "明日计划调整",
  targetDesc: "这里修改的是明天的基础目标，不会影响今天已经领取的任务。"
});

const SETUP_COPY = Object.freeze({
  navTitle: "学习计划",
  targetTitle: "设置每日目标",
  targetDesc: "请选择你每天想稳定完成的新词数量，系统会按 10 词一波来推进。"
});

const PLAN_OPTIONS = Object.freeze([
  {
    value: 10,
    icon: "10",
    title: "10 词",
    desc: "轻量推进，适合每天快速完成。",
    badge: "默认"
  },
  {
    value: 20,
    icon: "20",
    title: "20 词",
    desc: "稳步推进，适合常规节奏。"
  },
  {
    value: 30,
    icon: "30",
    title: "30 词",
    desc: "强化记忆，适合冲刺阶段。"
  },
  {
    value: 40,
    icon: "40",
    title: "40 词",
    desc: "高强度推进，适合短期拉升。"
  },
  {
    value: 50,
    icon: "50",
    title: "50 词",
    desc: "高强度挑战，适合短期突破。"
  }
]);

const NOTICES = Object.freeze({
  selectDeckFirst: "请先选择题库",
  emptyDeck: "当前题库还没有词卡",
  dueReviewExists: "领地内仍有怪兽肆虐，请先前往战场清理",
  learningTaskPending: "请先完成当前学习任务",
  createPlanUnavailable: "当前仍有未清理任务，暂时不能开启新计划",
  finishMainlineFirst: "请先完成当前主线并清空到期复习",
  extraExploreAfterMainline: "请先完成今日主线，再开启额外探索",
  reviewBattlePending: "还有到期复习待清理，请先进入复习战场",
  extraExploreUnavailable: "当前无法追加新波次",
  extraExploreArrived: "增援已到达，10 只新怪兽已潜入领地。"
});

function getPageCopy(pageMode) {
  if (pageMode === "manage") {
    return MANAGE_COPY;
  }

  return SETUP_COPY;
}

function getPlanSizeToast(pageMode, nextPlanSize) {
  if (pageMode === "manage") {
    return `明天的计划已更新为 ${nextPlanSize} 词`;
  }

  return `每日目标已设置为 ${nextPlanSize} 词`;
}

module.exports = {
  NOTICES,
  PLAN_OPTIONS,
  getPageCopy,
  getPlanSizeToast
};
