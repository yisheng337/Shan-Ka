# 小程序 + CloudBase 接口设计 V1

## 1. 文档目标

这份文档用于定义你当前小程序接入 CloudBase 后的接口边界，目标是让前端、小程序、云函数和后台都能围绕同一套规则开发。

V1 重点覆盖：

1. 微信登录
2. 邀请码激活
3. 题库获取
4. 闪卡学习进度同步
5. 错题与旅程数据获取
6. 后台基础统计

这版接口优先服务于：
- 小程序正式版上线
- CloudBase 云函数实现
- 后续接 CMS / 自定义后台

---

## 2. 总体设计原则

### 2.1 前端只做展示和轻状态

小程序本地可以保留短期缓存，但“最终真实数据”以云端为准。

也就是说：
- 本地：用于提速、减少白屏、优化交互
- 云端：用于跨设备同步、正式数据统计

### 2.2 敏感逻辑全部放到云函数

以下逻辑不要放在前端直接写数据库：
- 微信登录态校验
- 邀请码校验
- 学习作答提交
- 进度汇总更新
- 后台统计查询

### 2.3 接口返回统一结构

V1 推荐统一返回格式：

```json
{
  "success": true,
  "code": "OK",
  "message": "ok",
  "data": {}
}
```

失败时：

```json
{
  "success": false,
  "code": "INVITE_CODE_INVALID",
  "message": "邀请码无效",
  "data": null
}
```

---

## 3. 云函数列表总览

V1 推荐至少实现这些云函数：

1. `login`
2. `activateInviteCode`
3. `getDeckList`
4. `getDeckCards`
5. `getLearningSnapshot`
6. `submitAnswer`
7. `getMistakeBook`
8. `getJourneyData`
9. `restartDeckSession`
10. `getAdminDashboard`

如果你想把后台题库管理也先走云函数，再补：

11. `adminUpsertDeck`
12. `adminUpsertCard`
13. `adminDeleteCard`
14. `adminCreateInviteCode`

---

## 4. 登录与激活接口

## 4.1 `login`

### 用途

小程序启动后调用，完成：
- 微信身份识别
- 用户建档
- 登录态返回
- 告知是否已激活

### 调用时机

- 小程序启动
- 小程序重新进入且本地 token 失效

### 入参

```json
{
  "code": "wx.login 返回的 code"
}
```

### 处理逻辑

云函数内部：
1. 调微信登录能力换取用户标识
2. 查 `users`
3. 不存在则创建用户
4. 返回用户基础信息和激活状态

### 出参

```json
{
  "success": true,
  "code": "OK",
  "message": "ok",
  "data": {
    "user": {
      "userId": "openid_xxx",
      "nickName": "用户",
      "avatarUrl": "",
      "status": "active",
      "activationStatus": "pending"
    },
    "session": {
      "token": "token_xxx",
      "expiredAt": 1710000000000
    }
  }
}
```

### 前端处理

- 如果 `activationStatus = pending`，跳邀请码页
- 如果 `activationStatus = activated`，进入首页/学习页

---

## 4.2 `activateInviteCode`

### 用途

用户输入邀请码后，激活使用资格。

### 入参

```json
{
  "inviteCode": "IELTS2026A"
}
```

### 处理逻辑

云函数内部：
1. 校验邀请码是否存在
2. 校验是否过期
3. 校验是否被禁用
4. 校验剩余使用次数
5. 更新 `invite_codes`
6. 更新 `users.activationStatus = activated`

### 出参

```json
{
  "success": true,
  "code": "OK",
  "message": "激活成功",
  "data": {
    "activationStatus": "activated"
  }
}
```

### 常见错误码

- `INVITE_CODE_INVALID`
- `INVITE_CODE_EXPIRED`
- `INVITE_CODE_DISABLED`
- `INVITE_CODE_USED_UP`

---

## 5. 题库接口

## 5.1 `getDeckList`

### 用途

获取首页可展示的题库列表。

### 入参

无

### 出参

```json
{
  "success": true,
  "code": "OK",
  "message": "ok",
  "data": {
    "decks": [
      {
        "deckId": "ielts_core_500",
        "name": "雅思高频核心词",
        "category": "ielts",
        "description": "500 个雅思高频核心词闪卡",
        "status": "published",
        "cardCount": 500,
        "cover": "",
        "available": true
      }
    ]
  }
}
```

### 前端用途

- 首页题库选择页
- 后续题库入口开关控制

---

## 5.2 `getDeckCards`

### 用途

获取指定题库的卡片内容。

### 入参

```json
{
  "deckId": "ielts_core_500"
}
```

### 出参

```json
{
  "success": true,
  "code": "OK",
  "message": "ok",
  "data": {
    "deck": {
      "deckId": "ielts_core_500",
      "name": "雅思高频核心词",
      "cardCount": 500
    },
    "cards": [
      {
        "cardId": "ielts_abnormal",
        "word": "abnormal",
        "phonetic": "/aebˈno:məl/",
        "meaning": "反常的，不正常的",
        "type": "形容词",
        "example": "Researchers should identify abnormal trends before drawing conclusions.",
        "collocation": "abnormal behavior",
        "mnemonic": "ab- 表偏离，normal 是正常，abnormal 就是偏离正常。"
      }
    ]
  }
}
```

### 说明

- 小程序端可以缓存卡片内容
- 题库改版后可加 `version` 做缓存失效控制

---

## 6. 学习页核心接口

## 6.1 `getLearningSnapshot`

### 用途

进入某个题库学习页时，获取当前学习快照。

### 这一步解决什么

它不是只拿卡片，而是一次性把“这名用户当前在该题库的学习状态”拉回来，包括：
- 今日统计
- 总掌握进度
- 当前卡片位置
- 错题数量
- 是否已完成

### 入参

```json
{
  "deckId": "ielts_core_500"
}
```

### 出参

```json
{
  "success": true,
  "code": "OK",
  "message": "ok",
  "data": {
    "deck": {
      "deckId": "ielts_core_500",
      "name": "雅思高频核心词",
      "cardCount": 500
    },
    "progress": {
      "masteredCount": 126,
      "mistakeCardCount": 34,
      "learnedCountToday": 23,
      "knownCountToday": 16,
      "unknownCountToday": 7,
      "currentCardId": "ielts_abnormal",
      "currentOrderSeed": "seed_20260314_xxx",
      "completed": false
    }
  }
}
```

### 前端用途

- 进入闪卡页初始化状态
- 替代当前纯本地恢复逻辑

---

## 6.2 `submitAnswer`

### 用途

用户点击“认识 / 不认识”时提交结果。

### 这是最关键的接口

它需要同时完成：
- 写作答日志
- 更新单卡进度
- 更新题库汇总进度
- 更新每日统计
- 返回最新界面所需状态

### 入参

```json
{
  "deckId": "ielts_core_500",
  "cardId": "ielts_abnormal",
  "result": "unknown",
  "sessionId": "session_20260314_xxx"
}
```

### 处理逻辑

云函数内部建议顺序：
1. 写 `answer_logs`
2. 更新 `user_card_progress`
3. 更新 `user_deck_progress`
4. 更新 `daily_stats`
5. 返回最新快照

### 出参

```json
{
  "success": true,
  "code": "OK",
  "message": "ok",
  "data": {
    "progress": {
      "masteredCount": 126,
      "mistakeCardCount": 35,
      "learnedCountToday": 24,
      "knownCountToday": 16,
      "unknownCountToday": 8,
      "completed": false
    },
    "cardProgress": {
      "cardId": "ielts_abnormal",
      "isMastered": false,
      "wrongCount": 3,
      "lastResult": "unknown"
    }
  }
}
```

### 前端策略建议

- 先本地乐观更新 UI
- 再调 `submitAnswer`
- 若失败，再回滚或提示“同步失败”

---

## 6.3 `restartDeckSession`

### 用途

用户点击“重新开始”时重置当前题库的学习会话，但不清空已掌握成果，或者按你后续定义执行。

### 入参

```json
{
  "deckId": "ielts_core_500",
  "mode": "restart"
}
```

### 说明

V1 推荐支持两种模式：
- `restart_session`：重开本轮顺序，不清空掌握数据
- `reset_all`：彻底清空当前题库数据

### 出参

```json
{
  "success": true,
  "code": "OK",
  "message": "已重置当前题库会话",
  "data": {
    "currentCardId": "ielts_abandon",
    "currentOrderSeed": "seed_new_xxx"
  }
}
```

---

## 7. 错题与旅程接口

## 7.1 `getMistakeBook`

### 用途

获取当前用户在某题库下仍未掌握的错题。

### 入参

```json
{
  "deckId": "ielts_core_500",
  "page": 1,
  "pageSize": 50
}
```

### 出参

```json
{
  "success": true,
  "code": "OK",
  "message": "ok",
  "data": {
    "total": 34,
    "list": [
      {
        "cardId": "ielts_abnormal",
        "word": "abnormal",
        "phonetic": "/aebˈno:məl/",
        "meaning": "反常的，不正常的",
        "wrongCount": 3,
        "lastWrongAt": 1710000000000
      }
    ]
  }
}
```

### 数据来源

- `user_card_progress`
- 可视情况补卡片主数据

---

## 7.2 `getJourneyData`

### 用途

为“学习旅程”提供按日、按周、按月的数据。

### 入参

```json
{
  "deckId": "ielts_core_500",
  "viewMode": "month",
  "date": "2026-03-14"
}
```

### `viewMode` 取值

- `day`
- `week`
- `month`

### 出参

```json
{
  "success": true,
  "code": "OK",
  "message": "ok",
  "data": {
    "viewMode": "month",
    "focusDate": "2026-03-14",
    "summary": {
      "learnedCount": 23,
      "wrongCount": 7
    },
    "days": [
      {
        "date": "2026-03-14",
        "learnedCount": 23,
        "wrongCount": 7
      }
    ]
  }
}
```

### 数据来源

优先从：
- `daily_stats`

如果某天没有缓存，也可以从：
- `answer_logs`
聚合补算

---

## 8. 后台接口

## 8.1 `getAdminDashboard`

### 用途

后台查看基础运营数据。

### V1 先看什么

- 总用户数
- 激活用户数
- 今日学习人数
- 今日作答次数
- 错误率最高单词

### 入参

```json
{
  "deckId": "ielts_core_500",
  "dateFrom": "2026-03-01",
  "dateTo": "2026-03-14"
}
```

### 出参

```json
{
  "success": true,
  "code": "OK",
  "message": "ok",
  "data": {
    "overview": {
      "userCount": 1200,
      "activatedUserCount": 980,
      "activeLearnersToday": 236,
      "answersToday": 5680
    },
    "topMistakeCards": [
      {
        "cardId": "ielts_abnormal",
        "word": "abnormal",
        "wrongCount": 132
      }
    ]
  }
}
```

### 数据来源

- `users`
- `answer_logs`
- `cards`

---

## 8.2 `adminUpsertDeck`

### 用途

新增或编辑题库。

### 入参

```json
{
  "deckId": "ielts_core_500",
  "name": "雅思高频核心词",
  "category": "ielts",
  "description": "500 个雅思高频核心词闪卡",
  "status": "published",
  "sort": 1
}
```

### 用途说明

- CMS 能做这件事时，这个接口可以不优先做
- 如果要做自定义后台，就需要

---

## 8.3 `adminUpsertCard`

### 用途

新增或编辑单张卡片。

### 入参

```json
{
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
  "sort": 1
}
```

---

## 8.4 `adminCreateInviteCode`

### 用途

后台生成邀请码。

### 入参

```json
{
  "code": "IELTS2026A",
  "maxUseCount": 100,
  "expiredAt": 1760000000000,
  "remark": "首批内测"
}
```

---

## 9. 前端调用时序建议

## 9.1 小程序启动

1. `wx.login`
2. 调 `login`
3. 若未激活，进入邀请码页
4. 激活后调 `getDeckList`

## 9.2 进入题库学习页

1. 调 `getLearningSnapshot`
2. 如本地无卡片缓存，调 `getDeckCards`
3. 渲染闪卡页面

## 9.3 点击“认识 / 不认识”

1. 本地先更新界面
2. 调 `submitAnswer`
3. 同步最新进度
4. 若失败，提示并补偿处理

## 9.4 打开错题集

1. 调 `getMistakeBook`
2. 渲染错题列表

## 9.5 打开旅程

1. 调 `getJourneyData`
2. 按 `day / week / month` 渲染

---

## 10. 错误码建议

V1 推荐统一一批常用错误码：

- `OK`
- `UNAUTHORIZED`
- `USER_DISABLED`
- `INVITE_CODE_INVALID`
- `INVITE_CODE_EXPIRED`
- `INVITE_CODE_DISABLED`
- `INVITE_CODE_USED_UP`
- `DECK_NOT_FOUND`
- `CARD_NOT_FOUND`
- `PARAM_INVALID`
- `SYSTEM_ERROR`

---

## 11. 小程序端需要改造的点

基于你当前项目结构，接 CloudBase 时主要要改这些：

### 11.1 从本地存储改为“本地缓存 + 云端同步”

你现在很多状态来自页面本地存储，后面要逐步替换成：
- 页面启动先读云端
- 交互时先本地更新，再同步云端

### 11.2 题库数据从硬编码迁到数据库

后面不再直接依赖：
- `pages/index/index.js`
- `data/math.js`
- `data/java.js`

而是改成：
- `getDeckList`
- `getDeckCards`

### 11.3 旅程和错题改成读云端

对应接入：
- `getMistakeBook`
- `getJourneyData`

---

## 12. V1 接口落地优先级

最先做：

1. `login`
2. `activateInviteCode`
3. `getDeckList`
4. `getDeckCards`
5. `getLearningSnapshot`
6. `submitAnswer`

第二批做：

7. `getMistakeBook`
8. `getJourneyData`

后台再做：

9. `getAdminDashboard`
10. `adminCreateInviteCode`
11. `adminUpsertDeck`
12. `adminUpsertCard`

---

## 13. 这版设计的结论

这套接口设计 V1 的核心思想是：

- 小程序负责体验
- CloudBase 云函数负责业务逻辑
- 云数据库负责真实数据
- 后台接口负责运营与管理

这样你就能在不推翻现有小程序交互的前提下，把项目升级成一个真正可上线、可同步、可运营的产品。
# 当前适用说明（2026-03-17）

- 这份 `V1` 文档现在只作为历史参考。
- 仍然可参考的部分：
  - `login`
  - `activateInviteCode`
  - `getDeckList`
  - `getDeckCards`
  - 后台管理相关接口
- 不再作为当前怪兽进度主协议的部分：
  - `submitAnswer`
  - 逐题上云
  - 以云端逐次结算替代本地 Wave 结算
- 当前怪兽 / 计划 / Wave 规则应以这两份为准：
  - [cloudbase-v2-migration-gap-list.md](/C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/docs/cloudbase-v2-migration-gap-list.md)
  - [cloudbase-v2-pre-integration-checklist.md](/C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/docs/cloudbase-v2-pre-integration-checklist.md)
- 当前代码实现阶段不是完整 V2 云函数版，而是：
  - 本地执行
  - 启动时云端/本地快照对齐
  - 后台增量同步到 CloudBase
