const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const studyPlanCopyPath = path.resolve(__dirname, "../pages/study-plan/copy.js");

test("study-plan copy exposes setup and manage page copy", function () {
  const copyApi = require(studyPlanCopyPath);

  assert.deepEqual(copyApi.getPageCopy("manage"), {
    navTitle: "计划管理中心",
    targetTitle: "明日计划调整",
    targetDesc: "这里修改的是明天的基础目标，不会影响今天已经领取的任务。"
  });

  assert.deepEqual(copyApi.getPageCopy("setup"), {
    navTitle: "学习计划",
    targetTitle: "设置每日目标",
    targetDesc: "请选择你每天想稳定完成的新词数量，系统会按 10 词一波来推进。"
  });
});

test("study-plan copy exposes stable plan option copy", function () {
  const copyApi = require(studyPlanCopyPath);

  assert.equal(copyApi.PLAN_OPTIONS.length, 5);
  assert.deepEqual(copyApi.PLAN_OPTIONS[0], {
    value: 10,
    icon: "10",
    title: "10 词",
    desc: "轻量推进，适合每天快速完成。",
    badge: "默认"
  });
});

test("study-plan copy builds plan size toast by page mode", function () {
  const copyApi = require(studyPlanCopyPath);

  assert.equal(copyApi.getPlanSizeToast("manage", 20), "明天的计划已更新为 20 词");
  assert.equal(copyApi.getPlanSizeToast("setup", 30), "每日目标已设置为 30 词");
});

test("study-plan copy exposes blocked notices", function () {
  const copyApi = require(studyPlanCopyPath);

  assert.equal(copyApi.NOTICES.selectDeckFirst, "请先选择题库");
  assert.equal(copyApi.NOTICES.emptyDeck, "当前题库还没有词卡");
  assert.equal(copyApi.NOTICES.extraExploreUnavailable, "当前无法追加新波次");
  assert.equal(copyApi.NOTICES.extraExploreArrived, "增援已到达，10 只新怪兽已潜入领地。");
});
