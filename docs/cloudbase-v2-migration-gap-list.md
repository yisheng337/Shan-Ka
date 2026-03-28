# CloudBase V2 迁移差异清单

本文档用于对齐：

- 旧版 CloudBase 方案：
  - [cloudbase-api-design-v1.md](/C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/docs/cloudbase-api-design-v1.md)
  - [cloudbase-database-design-v1.md](/C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/docs/cloudbase-database-design-v1.md)
  - [cloudbase-functions-and-structure-v1.md](/C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/docs/cloudbase-functions-and-structure-v1.md)
- 当前已经跑通的产品规则：
  - [project-progress-audit-and-logic-spec.md](/C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/docs/project-progress-audit-and-logic-spec.md)
  - [project-progress-and-cloudbase-whitepaper.md](/C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/docs/project-progress-and-cloudbase-whitepaper.md)

目标不是推翻旧方案，而是明确：

- 哪些部分可以继续沿用
- 哪些部分必须按当前怪兽系统重写
- CloudBase 实施时应先迁什么、后迁什么

## 1. 当前结论

旧版 `cloudbase-*` 文档仍可作为：

- 登录与邀请码体系参考
- 题库与卡片管理参考
- 后台与统计的起步参考

但不能作为当前版本的正式后端协议直接落地。

原因：

- 旧文档更接近“普通闪卡 + 逐题提交”的模型
- 当前产品已经收口为“怪兽状态机 + Wave 分波 + 7 天进化 + 失败回退 + 计划系统”

因此，CloudBase 接入必须以当前产品规则为准，而不是以旧接口设计为准。

## 2. 可直接沿用的部分

以下模块可以基本保留旧文档思路，只需做小幅字段调整：

### 2.1 用户与登录

- `users`
- `invite_codes`
- `login`
- `activateInviteCode`

这些模块和当前怪兽玩法耦合度低，可以继续保留。

### 2.2 题库内容层

- `decks`
- `cards`
- `getDeckList`
- `getDeckCards`
- 后台题库管理函数

这些属于静态内容层，不依赖当前前端状态机，基本可复用。

### 2.3 后台与运营能力

- 后台看板
- 邀请码管理
- 题库增删改
- 基础数据查询

这些仍然成立，只是统计口径要换成当前怪兽体系。

## 3. 必须重写的部分

以下部分不能照旧文档继续做，必须以当前规则重写。

### 3.1 学习进度模型

旧文档偏向：

- `user_deck_progress`
- `user_card_progress`
- `answer_logs`
- 逐题提交 `submitAnswer`

当前产品需要的是：

- `status: 0 / 1 / 2 / 3`
- `monster.level`
- `monster.type`
- `srs.nextReviewTime`
- `mistakeActive`
- `wrongCount`
- `waveBucket`
- `repeatToday / repeatOrder`

结论：

旧的“普通答题进度表”不能直接承接当前怪兽系统。

### 3.2 提交方式

旧文档默认：

- 用户每答一题就调用一次 `submitAnswer`

当前产品已经定稿：

- Wave 内本地结算
- Wave 清空后一次性批量提交

结论：

`submitAnswer` 这种按次写入的接口设计必须废弃或降级为日志接口，不能作为主业务入口。

### 3.3 复习系统

旧文档没有覆盖：

- 7 天极速进化
- Lv.2 安全锚点
- Lv.3 / Lv.MAX 失败退回 Lv.2
- Wave 队尾重排
- Wave 必须全部补救成功才关闭
- Day 7 决战进入 `status: 3`

结论：

旧版复习接口与数据库设计不能直接使用。

### 3.4 计划系统

旧文档没有完整表达当前计划规则：

- 每日计划手动开启
- 先清到期复习，再开新计划
- `defaultPlanSize` 作为长期设置
- 额外探索固定 `+10`
- 已领取计划不受中途修改影响

结论：

计划系统必须以当前 `user_config + currentPlan + Wave` 模型重写。

### 3.5 错题系统

旧文档偏向普通错题本。

当前产品规则是：

- 错题只来自复习战场
- 学习中心“不认识”不进错题集
- 复习答错后进入错题怪兽
- 直到最终 `status: 3` 才移除

结论：

旧错题设计必须整体改成“复习战场失败档案”模型。

## 4. CloudBase V2 应采用的核心集合

当前版本建议以以下集合为核心：

### 4.1 `user_config`

职责：

- 用户长期配置
- 当前计划控制
- 每日目标设置

建议核心字段：

- `userId`
- `activeDeckId`
- `defaultPlanSize`
- `currentPlanId`
- `isPlanActive`
- `waveSize`
- `updatedAt`

### 4.2 `word_progress`

职责：

- 单词在当前怪兽体系中的真实状态

建议核心字段：

- `userId`
- `deckId`
- `wordId`
- `status`
- `word`
- `phonetic`
- `meaning`
- `type`
- `example`
- `collocation`
- `monster.level`
- `monster.type`
- `monster.form`
- `srs.interval`
- `srs.nextReviewTime`
- `waveBucket`
- `wrongCount`
- `mistakeActive`
- `repeatToday`
- `repeatOrder`
- `hatchedDate`
- `lastReviewResult`
- `lastReviewTime`
- `masteredAt`

### 4.3 `daily_history`

职责：

- 首页热力图
- 当日学习统计
- 当日错题统计
- 当日完成 Wave 统计

建议核心字段：

- `userId`
- `deckId`
- `date`
- `learnedCount`
- `mainLearnedCount`
- `extraLearnedCount`
- `wrongCount`
- `reviewWaveCount`

### 4.4 `review_wave_logs`（可选）

职责：

- 记录一轮复习 Wave 的批量提交结果
- 用于重试、审计、追踪

如果 V1 想极简，可以后置。

## 5. CloudBase V2 应采用的核心云函数

当前版本优先级最高的不是旧文档里的 10 个通用函数，而是这 3 个业务核心：

### 5.1 `initDailyTask`

职责：

- 读取 `user_config.defaultPlanSize`
- 在符合条件时创建当天主线计划
- 从 `status: 0` 批量抽词到 `status: 1`
- 生成学习 Wave

### 5.2 `processBattleWave`

职责：

- 接收一整轮复习 Wave 的批量结算结果
- 统一处理：
  - 升级
  - 回退
  - 错题计数
  - Wave 关闭
  - `status: 3` 出池

这是当前产品里最重要的云函数。

### 5.3 `addExtraBatch`

职责：

- 主线完成后追加一波新词
- 固定 `+10`
- 从 `status: 0 -> 1`
- 不改长期 `defaultPlanSize`

## 6. 旧函数如何处理

### 可保留

- `login`
- `activateInviteCode`
- `getDeckList`
- `getDeckCards`
- `getAdminDashboard`
- 后台管理函数

### 需重命名或重构

- `getLearningSnapshot`
  - 改成真正返回当前怪兽状态快照
- `getMistakeBook`
  - 改成“错题怪兽档案”
- `getJourneyData`
  - 改成适配热力图和 Wave 统计

### 不建议继续沿用

- `submitAnswer`

它不符合当前 Wave 级批量提交原则。

## 7. V2 上线顺序建议

### 阶段 1：冻结前端规则

先确认这些不再改：

- 状态机
- 计划系统
- Wave 机制
- 复习回退
- 错题归属

### 阶段 2：抽数据访问层

把当前页面直接读写 storage 的逻辑抽成 repository / service。

目标：

- 前端不直接绑死本地 storage
- 为后续切到 CloudBase 做准备

### 阶段 3：建立最小云集合

先建：

- `user_config`
- `word_progress`
- `daily_history`

### 阶段 4：云函数接入

优先接：

1. `initDailyTask`
2. `processBattleWave`
3. `addExtraBatch`

### 阶段 5：前端切换到“本地 + 云端双态”

顺序建议：

1. 先把计划状态上云
2. 再把单词进度上云
3. 最后再切复习 Wave 结算

## 8. 实施时必须遵守的红线

- 不能按题逐次写库
- 不能让前端直接决定敏感结算结果
- 不能丢掉 `status: 0 / 1 / 2 / 3`
- 不能丢掉 Lv.2 安全锚点
- 不能让 Day 7 之外的流程提前进入 `status: 3`
- 不能让学习中心错误进入错题集
- 不能让“复习未清空仍可开新计划”在云端重新出现

## 9. 一句话结论

旧版 `cloudbase-*` 文档仍然能保留：

- 账号体系
- 题库内容层
- 后台管理层

但当前真正要上线的 CloudBase V2，必须围绕：

- `user_config`
- `word_progress`
- `daily_history`
- `initDailyTask`
- `processBattleWave`
- `addExtraBatch`

来重建后端协议。

也就是说：

**旧方案可以当地基，当前怪兽/Wave 规则才是正式蓝图。**
# 当前状态说明（2026-03-17）

- 这份文档仍然是当前怪兽进度 CloudBase 设计的主蓝图。
- 与 `V1` 文档的统一原则：
  - `V1` 保留账号 / 题库 / 后台参考价值
  - `V2` 负责怪兽进度 / 计划 / Wave / 错题 / 图鉴规则
- 当前代码已经进入一个过渡实施阶段：
  - 本地仍是主执行层
  - 启动时做云端/本地快照对齐
  - 变更后做后台同步
- 因此，当前仓库还没有完全进入本文件定义的“云函数主写”阶段。
- 上线前如果出现文档冲突，优先级应为：
  1. 当前产品规则
  2. 本文件
  3. `V1` CloudBase 文档
