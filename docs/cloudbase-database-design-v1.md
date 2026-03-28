# CloudBase 数据库设计 V1

## 1. 设计目标

这套数据库设计是为了支撑你的小程序从“本地原型”升级成“可上线产品”，重点解决 4 件事：

1. 用户微信登录后能建立账号
2. 邀请码可以控制使用权限
3. 学习进度、错题、旅程能跨设备同步
4. 后台能看题库、用户和学习数据

这版设计优先满足：
- 雅思闪卡先上线
- 后续可扩到数学、Java、更多题库
- 适合 CloudBase 云数据库
- 方便后面做管理后台和数据分析

## 2. 设计原则

### 2.1 用户数据和题库数据分开

- 题库是公共内容
- 学习记录是用户私有数据
- 这样权限更清楚，也方便统计

### 2.2 汇总表 + 明细表分开

- 汇总表：方便首页快速显示
- 明细表：方便后台分析和精确同步

### 2.3 不把所有数据塞进一个文档

不建议把“500 个词的掌握状态”全塞进 `users` 一条记录里。  
原因：
- 文档会越来越大
- 更新冲突多
- 后期多题库时不好维护

所以 V1 用：
- `user_deck_progress` 保存题库汇总
- `user_card_progress` 保存单卡状态
- `answer_logs` 保存每次点击记录

## 3. 集合总览

V1 推荐 8 个核心集合：

1. `users`
2. `invite_codes`
3. `decks`
4. `cards`
5. `user_deck_progress`
6. `user_card_progress`
7. `answer_logs`
8. `daily_stats`

如果你后面要做后台管理员权限，再补：
9. `admin_users`

## 4. 集合设计

## 4.1 `users`

用途：保存用户基础信息和账号状态

推荐字段：

```json
{
  "_id": "openid_xxx",
  "openid": "openid_xxx",
  "unionid": "",
  "nickName": "张三",
  "avatarUrl": "https://...",
  "status": "active",
  "activationStatus": "activated",
  "inviteCodeId": "invite_001",
  "activatedAt": 1710000000000,
  "lastLoginAt": 1710000000000,
  "createdAt": 1710000000000,
  "updatedAt": 1710000000000
}
```

字段说明：
- `status`: `active / disabled`
- `activationStatus`: `pending / activated`
- `_id` 建议直接用 `openid`，简单稳定
- 后续如接更复杂账号体系，再单独引入业务 `userId`

建议索引：
- `openid` 唯一
- `status`
- `activationStatus`

## 4.2 `invite_codes`

用途：邀请码控制准入

推荐字段：

```json
{
  "_id": "invite_001",
  "code": "IELTS2026A",
  "status": "active",
  "maxUseCount": 100,
  "usedCount": 12,
  "expiredAt": 1760000000000,
  "usedBy": [
    "openid_a",
    "openid_b"
  ],
  "remark": "首批内测用户",
  "createdBy": "admin_001",
  "createdAt": 1710000000000,
  "updatedAt": 1710000000000
}
```

字段说明：
- `status`: `active / disabled / expired`
- `maxUseCount`: 最大使用次数
- `usedCount`: 已使用次数
- `usedBy`: V1 可保留；如果人数很多，后期可拆表

建议索引：
- `code` 唯一
- `status`
- `expiredAt`

## 4.3 `decks`

用途：题库定义

推荐字段：

```json
{
  "_id": "deck_ielts_core_500",
  "deckId": "ielts_core_500",
  "name": "雅思高频核心词",
  "category": "ielts",
  "description": "500 个雅思高频核心词闪卡",
  "status": "published",
  "cardCount": 500,
  "version": 1,
  "cover": "",
  "sort": 1,
  "createdAt": 1710000000000,
  "updatedAt": 1710000000000
}
```

字段说明：
- `status`: `draft / published / archived`
- `category`: `ielts / math / java`
- `version`: 后续支持题库迭代

建议索引：
- `deckId` 唯一
- `category`
- `status`
- `sort`

## 4.4 `cards`

用途：具体闪卡内容

推荐字段：

```json
{
  "_id": "card_ielts_abnormal",
  "cardId": "ielts_abnormal",
  "deckId": "ielts_core_500",
  "word": "abnormal",
  "phonetic": "/aebˈno:məl/",
  "meaning": "反常的，不正常的",
  "type": "形容词",
  "example": "Researchers should identify abnormal trends before drawing conclusions.",
  "collocation": "abnormal behavior",
  "mnemonic": "ab- 表偏离，normal 是正常，abnormal 就是偏离正常。",
  "status": "published",
  "sort": 1,
  "tags": ["IELTS", "core"],
  "createdAt": 1710000000000,
  "updatedAt": 1710000000000
}
```

字段说明：
- `status`: `draft / published / archived`
- `sort`: 控制默认顺序
- `deckId`: 一张卡属于哪个题库

建议索引：
- `cardId` 唯一
- `deckId + status + sort`
- `word`
- `tags`

## 4.5 `user_deck_progress`

用途：某个用户在某个题库下的汇总进度

推荐字段：

```json
{
  "_id": "openid_xxx__ielts_core_500",
  "userId": "openid_xxx",
  "deckId": "ielts_core_500",
  "masteredCount": 126,
  "mistakeCardCount": 34,
  "learnedCountToday": 23,
  "knownCountToday": 16,
  "unknownCountToday": 7,
  "lastStudyDate": "2026-03-14",
  "currentCardId": "ielts_abnormal",
  "currentOrderSeed": "seed_20260314_xxx",
  "completed": false,
  "lastAnsweredAt": 1710000000000,
  "createdAt": 1710000000000,
  "updatedAt": 1710000000000
}
```

字段说明：
- 这是首页和闪卡页最常用的进度来源
- `currentOrderSeed` 可用于恢复随机顺序
- `completed` 表示该题库是否全部掌握

建议索引：
- `userId + deckId` 唯一
- `userId`
- `deckId`
- `completed`

## 4.6 `user_card_progress`

用途：某个用户对某张卡的掌握情况

推荐字段：

```json
{
  "_id": "openid_xxx__ielts_abnormal",
  "userId": "openid_xxx",
  "deckId": "ielts_core_500",
  "cardId": "ielts_abnormal",
  "isMastered": false,
  "wrongCount": 3,
  "rightCount": 1,
  "lastResult": "unknown",
  "lastAnsweredAt": 1710000000000,
  "firstMasteredAt": 0,
  "removedFromMistakesAt": 0,
  "createdAt": 1710000000000,
  "updatedAt": 1710000000000
}
```

字段说明：
- `isMastered`: 是否已掌握
- `wrongCount`: 总错次数
- `rightCount`: 总认出次数
- `lastResult`: `known / unknown`
- 如果用户后来点“认识”，这条记录保留，但 `isMastered = true`
- 错题集展示时，只筛 `isMastered = false && wrongCount > 0`

建议索引：
- `userId + deckId + isMastered`
- `userId + cardId` 唯一
- `deckId + cardId`
- `wrongCount`

## 4.7 `answer_logs`

用途：记录每次点击“认识 / 不认识”，这是分析核心

推荐字段：

```json
{
  "_id": "log_xxx",
  "userId": "openid_xxx",
  "deckId": "ielts_core_500",
  "cardId": "ielts_abnormal",
  "result": "unknown",
  "source": "miniapp",
  "sessionId": "session_20260314_xxx",
  "answeredAt": 1710000000000,
  "date": "2026-03-14"
}
```

字段说明：
- `result`: `known / unknown`
- `sessionId`: 一次学习会话标识
- 这个表最重要，因为后台很多统计都靠它算

你要的“哪个单词失误率最高”，就是主要靠这个表。

建议索引：
- `userId + answeredAt`
- `deckId + cardId + result`
- `date + deckId`
- `cardId + result`

## 4.8 `daily_stats`

用途：按天缓存学习统计，减少实时聚合压力

推荐字段：

```json
{
  "_id": "openid_xxx__ielts_core_500__2026-03-14",
  "userId": "openid_xxx",
  "deckId": "ielts_core_500",
  "date": "2026-03-14",
  "learnedCount": 23,
  "knownCount": 16,
  "unknownCount": 7,
  "updatedAt": 1710000000000
}
```

字段说明：
- 对应你现在的“今日已学 / 今日认识 / 今日不认识”
- 也能给“学习旅程”直接供数

建议索引：
- `userId + deckId + date` 唯一
- `date + deckId`
- `userId + date`

## 4.9 `admin_users`（可选）

用途：后台管理权限

推荐字段：

```json
{
  "_id": "admin_001",
  "openid": "openid_admin_xxx",
  "name": "运营管理员",
  "role": "super_admin",
  "status": "active",
  "createdAt": 1710000000000
}
```

建议索引：
- `openid` 唯一
- `role`
- `status`

## 5. 集合关系

关系可以这样理解：

- `decks` 1 对多 `cards`
- `users` 1 对多 `user_deck_progress`
- `users` 1 对多 `user_card_progress`
- `users` 1 对多 `answer_logs`
- `users` 1 对多 `daily_stats`

也就是：

- 题库内容是一套公共数据
- 用户学习行为是按人单独记录
- 汇总进度和明细日志分开存

## 6. 为什么这样设计

### 6.1 为什么要有 `user_deck_progress`

因为首页展示和恢复进度很频繁。  
如果每次都去扫全量 `user_card_progress`，小程序会慢。

### 6.2 为什么还要 `user_card_progress`

因为你需要错题集和掌握状态。  
只靠 `answer_logs` 做实时判断会很重。

### 6.3 为什么还要 `answer_logs`

因为后台分析必须知道“每一次点击发生了什么”。  
没有这个表，你只能看到最终状态，看不到过程。

## 7. 你最关心的几个功能怎么落库

### 7.1 点击“认识”

需要更新：
- `user_card_progress`
- `user_deck_progress`
- `answer_logs`
- `daily_stats`

### 7.2 点击“不认识”

需要更新：
- `user_card_progress.wrongCount + 1`
- `user_deck_progress.mistakeCardCount`
- `answer_logs`
- `daily_stats`

### 7.3 每日零点刷新

只刷新：
- `daily_stats`
- `user_deck_progress.learnedCountToday / knownCountToday / unknownCountToday`

不刷新：
- `masteredCount`
- `wrongCount`
- `completed`

### 7.4 错题集

直接从 `user_card_progress` 查：
- `userId = 当前用户`
- `deckId = 当前题库`
- `isMastered = false`
- `wrongCount > 0`

## 8. 权限建议

### 用户端可读

- `decks`
- `cards`
- 自己的 `user_deck_progress`
- 自己的 `user_card_progress`
- 自己的 `daily_stats`

### 用户端不要直接改

- `invite_codes`
- `admin_users`
- 公共题库内容
- 聚合统计数据

### 必须走云函数

这些建议都经云函数：
- 邀请码校验
- 学习作答提交
- 进度聚合更新
- 后台统计查询
- 管理员改题库

## 9. V1 最小上线范围

如果你要尽快落地，我建议 V1 先只做这 7 个集合：

- `users`
- `invite_codes`
- `decks`
- `cards`
- `user_deck_progress`
- `user_card_progress`
- `answer_logs`

`daily_stats` 可以先通过日志聚合或同步写入，作为第 2 步加上。

## 10. 开发顺序建议

### 第一步

先建这 4 个基础集合：
- `users`
- `invite_codes`
- `decks`
- `cards`

### 第二步

再建学习相关：
- `user_deck_progress`
- `user_card_progress`
- `answer_logs`

### 第三步

最后补：
- `daily_stats`
- `admin_users`

## 11. 这版设计的结论

这套 V1 数据库设计，适合你当前产品阶段，因为它能同时支持：

- 邀请码准入
- 多题库
- 跨设备同步
- 错题集
- 学习旅程
- 后台数据统计
- 后续扩到数学 / Java / 更多题库

而且不会把结构做得过重，比较适合 CloudBase 起步。
# 当前适用说明（2026-03-17）

- 这份 `V1` 数据库文档现在只保留“账号 / 题库 / 管理后台”层面的参考价值。
- 仍可参考的集合：
  - `users`
  - `invite_codes`
  - `decks`
  - `cards`
  - `admin_users`
- 已不再作为当前怪兽进度正式模型的集合：
  - `user_deck_progress`
  - `user_card_progress`
  - `answer_logs`
  - `daily_stats`
- 当前怪兽进度正式集合应以 `V2` 为准：
  - `user_config`
  - `word_progress`
  - `daily_history`
  - `review_wave_logs`（可选）
- 当前代码实现仍是“本地执行 + CloudBase 同步桥接”，不是完整云函数主写模型。
