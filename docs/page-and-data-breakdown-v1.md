# 页面与数据结构拆解清单 V1

## 1. 文档目标

这份清单用于把当前产品方案拆成可执行的开发项，重点回答 3 个问题：

1. 需要哪些页面
2. 每个页面负责什么
3. 需要哪些数据结构来支撑学习计划、学习池、复习池和怪兽图鉴

本版默认采用以下产品规则：

- 默认计划词数为 `20`
- 用户可以自定义修改计划词数
- 学习模式只处理“当前计划抽出的学习池”
- 所有学过的词都会进入复习池
- 复习等级只有 `Level 1 / 2 / 3 / 4(MAX)`
- `Level 4 = MAX`
- 首页提供“继续学习 / 进入复习战场 / 怪兽图鉴”入口

---

## 2. 页面拆解

## 2.1 首页 `pages/dashboard/`

### 作用

- 作为产品主入口
- 展示当前学习概览
- 提供快捷入口

### 页面内容

- 今日学习概览
- 当前计划卡
- 学习热力图
- 最近动态
- 快捷入口：
  - 继续学习
  - 进入复习战场
  - 怪兽图鉴
  - 进入词库

### 需要的数据

- `todayCount`
- `masteredCount`
- `reviewDueCount`
- `currentPlanSize`
- `currentPlanDeckId`
- `heatmapData`
- `recentActivities`

### 后续动作

- 点击“继续学习” -> 进入学习页
- 点击“进入复习战场” -> 进入复习页
- 点击“怪兽图鉴” -> 进入图鉴页

---

## 2.2 计划设置页 `pages/plan/`

### 作用

- 设置当前计划
- 生成学习池

### 页面内容

- 选择题库
- 设置计划词数
  - 默认 `20`
  - 快捷选项：`10 / 20 / 30 / 50`
  - 手动输入
- 开始本轮学习按钮

### 页面规则

- 第一版建议词数范围：`5 - 100`
- 点击“开始”后，从目标题库随机抽词进入学习池

### 需要的数据

- `selectedDeckId`
- `planSize`
- `availableDecks`

### 输出结果

- 生成一个“当前学习计划”
- 生成一个“当前学习池”

---

## 2.3 词库页 `pages/home/`

### 作用

- 展示官方题库
- 展示私人题库
- 作为计划设置的前置选择入口

### 页面内容

- 官方题库：
  - 雅思
  - 四级
  - 六级
  - 高考
  - 中考
- 我的题库
- 闪电制卡入口

### 页面规则

- 当前优先开放：`雅思`
- 其他英语题库可先占位
- 后续点击题库后进入计划设置，而不是直接进入学习页

### 需要的数据

- `officialDecks`
- `customDecks`
- `deckProgressSummary`

---

## 2.4 学习页 `pages/index/`

### 作用

- 处理“本轮学习池”的新词学习
- 不再处理整个大题库

### 页面内容

- 单词卡
- 翻面
- `认识 / 不认识`
- 当前计划进度

### 页面规则

- 只从“当前学习池”取词
- 每个词在学习页出现后，都会写入“已见过怪兽列表”
- 学习结果会影响进入复习池时的初始 HP

### 学习结果规则

- 如果点 `认识`
  - 该词进入复习池
  - 初始 `HP = 80`
- 如果点 `不认识`
  - 该词进入复习池
  - 初始 `HP = 100`

### 需要的数据

- `currentLearningPool`
- `currentLearningIndex`
- `currentLearningWord`
- `currentPlanProgress`

---

## 2.5 复习页 `pages/review/`

### 作用

- 处理怪兽化复习
- 是“战斗即复习”的核心页面

### 页面内容

- 怪兽卡面
- HP
- Level
- 属性
- `认识 / 不认识 / 跳过`
- 当前复习批次信息

### 页面规则

- 只加载复习池中“当前应该复习”的词
- 所有复习逻辑都在这个页面完成

### 数值规则 V1

- `认识`
  - `HP - 30`
  - 若 `HP <= 0`，则升级并进入下一阶段
- `不认识`
  - `HP + 20`
  - `failCount + 1`
  - 超过 2 次再触发降级
- `跳过`
  - `HP + 10`
  - `wildness + 1`
  - 提前回场

### 等级规则

- `Level 1 = 1天`
- `Level 2 = 2天`
- `Level 3 = 4天`
- `Level 4 = 7天 (MAX)`

### 达到 MAX 后

- 退出当前复习池
- 进入图鉴的“已掌握”状态

### 需要的数据

- `reviewQueue`
- `currentReviewWord`
- `reviewDueCount`
- `reviewStats`

---

## 2.6 怪兽图鉴页 `pages/codex/`

### 作用

- 查看当前见过的所有单词怪兽
- 支持搜索
- 提供状态总览

### 页面内容

- 搜索框
- 怪兽列表
- 每个怪兽展示：
  - 单词
  - 中文释义
  - 怪兽 Emoji
  - Level
  - HP
  - 属性
  - 当前状态

### 搜索规则

- 支持按英文单词搜索
- 支持按中文释义搜索

### 后续可加筛选

- 只看复习中
- 只看 MAX
- 只看低等级
- 只看高 HP
- 按属性筛选

### 需要的数据

- `seenMonsters`
- `searchKeyword`
- `filteredMonsters`

---

## 2.7 设置页 `pages/settings/`

### 作用

- 展示账户与产品设置
- 调整默认计划词数

### 页面内容

- 默认计划词数
- 当前题库
- 数据同步状态
- 重置数据
- 关于产品

### 需要的数据

- `defaultPlanSize`
- `activeDeckId`
- `syncStatus`

---

## 3. 数据结构拆解

## 3.1 用户计划 `currentPlan`

### 作用

- 保存当前这轮学习计划

### 字段建议

```json
{
  "deckId": "ielts",
  "planSize": 20,
  "createdAt": 1710000000000,
  "status": "active"
}
```

### 说明

- `planSize` 默认 `20`
- 每次开始新计划时生成或覆盖

---

## 3.2 学习池 `learningPool`

### 作用

- 保存当前计划抽出的词

### 字段建议

```json
{
  "deckId": "ielts",
  "words": ["abandon", "ability", "abnormal"],
  "currentIndex": 0,
  "completed": false,
  "createdAt": 1710000000000
}
```

### 说明

- 学习页只读取这个池
- 不再直接读整个题库

---

## 3.3 怪兽状态 `monsterProgress`

### 作用

- 记录每个见过的词的怪兽状态

### 字段建议

```json
{
  "word": "abnormal",
  "meaning": "反常的",
  "type": "形容词",
  "affinity": "魔法型",
  "hp": 80,
  "maxHp": 100,
  "level": 1,
  "stage": "seed",
  "wildness": 0,
  "failCount": 0,
  "successCount": 0,
  "firstSeenAt": 1710000000000,
  "lastSeenAt": 1710000000000,
  "lastReviewAt": 0,
  "nextReviewAt": 1710086400000,
  "isInLearningPool": true,
  "isInReviewPool": true,
  "isMaxLevel": false
}
```

### 说明

- 这是后续最核心的数据结构
- 图鉴页和复习页都依赖它

---

## 3.4 复习池 `reviewPool`

### 作用

- 保存当前需要复习的词怪兽

### 字段建议

```json
{
  "deckId": "ielts",
  "monsterWords": ["abnormal", "ability", "access"],
  "updatedAt": 1710000000000
}
```

### 说明

- 可以只存 `word` 列表，再去 `monsterProgress` 查详情
- 或者直接在复习页按 `nextReviewAt` 从怪兽状态表中筛出

---

## 3.5 图鉴列表 `seenMonsters`

### 作用

- 保存所有见过的怪兽词

### 字段建议

```json
{
  "words": ["abnormal", "ability", "access"],
  "updatedAt": 1710000000000
}
```

### 说明

- 第一版可以简化成怪兽状态表里的全量键集合
- 后续可独立成图鉴集合

---

## 3.6 用户设置 `userSettings`

### 作用

- 保存默认计划词数等设置

### 字段建议

```json
{
  "defaultPlanSize": 20,
  "preferredDeckId": "ielts",
  "updatedAt": 1710000000000
}
```

---

## 4. 页面与数据的映射关系

### 首页

- 读：
  - `currentPlan`
  - `learningPool`
  - `monsterProgress`
  - `userSettings`

### 计划设置页

- 读：
  - `userSettings`
  - `officialDecks`
- 写：
  - `currentPlan`
  - `learningPool`

### 学习页

- 读：
  - `learningPool`
  - `monsterProgress`
- 写：
  - `monsterProgress`
  - `reviewPool`
  - `seenMonsters`

### 复习页

- 读：
  - `reviewPool`
  - `monsterProgress`
- 写：
  - `monsterProgress`
  - `reviewPool`

### 怪兽图鉴页

- 读：
  - `monsterProgress`
  - `seenMonsters`

### 设置页

- 读写：
  - `userSettings`

---

## 5. 本地存储建议

第一版本地实现建议新增这些 key：

- `monster_plan`
- `monster_learning_pool`
- `monster_progress_map`
- `monster_review_pool`
- `monster_seen_words`
- `monster_user_settings`

说明：

- 第一版先本地可跑
- 后续接 CloudBase 时再平移到云端

---

## 6. CloudBase 对应关系建议

后续上云时建议映射为：

- `currentPlan` -> `user_plans`
- `learningPool` -> `user_learning_sessions`
- `monsterProgress` -> `user_card_progress`
- `reviewPool` -> 可由 `user_card_progress` 动态筛出，或单独做 `user_review_queue`
- `userSettings` -> `users` 或 `user_settings`

---

## 7. 开发顺序拆解

建议按这个顺序推进：

1. 新增 `userSettings`，支持默认计划词数 `20`
2. 新增计划设置页
3. 新增 `currentPlan`
4. 新增 `learningPool`
5. 学习页改成只读 `learningPool`
6. 新增 `monsterProgress`
7. 学习结果写入 `monsterProgress`
8. 新增首页“进入复习战场”入口
9. 新增复习页骨架
10. 新增 `reviewPool` 逻辑
11. 完成 `认识 / 不认识 / 跳过` 数值规则
12. 新增怪兽图鉴页
13. 增加图鉴搜索
14. 最后再做进化视觉和云端同步

---

## 8. 建议结论

这套结构的核心不是“多做几个页面”，而是把系统从“题库直接学习”改成：

- 计划驱动
- 池化学习
- 池化复习
- 怪兽状态持久化

只要这层结构立住，后面你要继续加：

- 进化
- 图鉴
- CloudBase 同步
- 数据统计

都会顺很多。
