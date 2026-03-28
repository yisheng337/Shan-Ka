# CloudBase 云函数清单与目录结构 V1

## 1. 文档目标

这份文档用于把前面三份方案继续落到“可开工”的层面，重点回答两个问题：

1. CloudBase 需要建哪些云函数
2. 项目目录应该怎么组织，后面才不会越写越乱

这份设计面向 V1 正式版，目标是让你的小程序具备：

- 微信登录
- 邀请码激活
- 题库读取
- 学习进度同步
- 错题与旅程查询
- 后台基础数据统计
- 后台基础内容管理

---

## 2. 推荐整体结构

建议项目分成 4 个部分：

1. 小程序前端
2. CloudBase 云函数
3. CloudBase 数据库
4. 后台管理端 / CMS

如果你先走轻量方案，后台可以先用 CloudBase CMS，不一定要立刻自研网站。

---

## 3. 云函数总览

V1 推荐最少 10 个云函数：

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

如果你要把后台管理也先走云函数，再补 4 个：

11. `adminUpsertDeck`
12. `adminUpsertCard`
13. `adminDeleteCard`
14. `adminCreateInviteCode`

---

## 4. 云函数清单

## 4.1 `login`

### 作用

- 接收 `wx.login` 返回的 `code`
- 获取微信用户标识
- 创建或更新用户记录
- 返回登录态和激活状态

### 依赖集合

- `users`

### 小程序调用时机

- 启动时
- 本地登录态失效时

---

## 4.2 `activateInviteCode`

### 作用

- 校验邀请码
- 更新邀请码使用次数
- 激活当前用户

### 依赖集合

- `invite_codes`
- `users`

### 小程序调用时机

- 用户在邀请码页面点击确认时

---

## 4.3 `getDeckList`

### 作用

- 获取首页题库列表
- 控制哪些题库已开放

### 依赖集合

- `decks`

### 小程序调用时机

- 首页加载时

---

## 4.4 `getDeckCards`

### 作用

- 获取指定题库的全部卡片内容

### 依赖集合

- `cards`
- `decks`

### 小程序调用时机

- 进入某个题库学习页时
- 本地缓存失效时

---

## 4.5 `getLearningSnapshot`

### 作用

- 返回用户在某个题库下的学习快照
- 包括今日统计、掌握数、错题数、当前进度

### 依赖集合

- `user_deck_progress`
- `user_card_progress`
- `daily_stats`

### 小程序调用时机

- 进入闪卡页时
- 页面恢复时

---

## 4.6 `submitAnswer`

### 作用

这是学习流程里最核心的云函数。

它负责：

- 记录每次“认识 / 不认识”
- 更新单卡进度
- 更新题库汇总进度
- 更新每日统计
- 返回最新进度

### 依赖集合

- `answer_logs`
- `user_card_progress`
- `user_deck_progress`
- `daily_stats`

### 小程序调用时机

- 用户点击“认识”
- 用户点击“不认识”

---

## 4.7 `getMistakeBook`

### 作用

- 获取当前题库下的未掌握错题

### 依赖集合

- `user_card_progress`
- `cards`

### 小程序调用时机

- 打开错题集时

---

## 4.8 `getJourneyData`

### 作用

- 返回学习旅程数据
- 支持按日、按周、按月取数

### 依赖集合

- `daily_stats`
- `answer_logs`

### 小程序调用时机

- 打开“旅程”时
- 切换日期或视图时

---

## 4.9 `restartDeckSession`

### 作用

- 重开当前题库学习会话
- 按规则决定是否保留掌握状态

### 依赖集合

- `user_deck_progress`
- `user_card_progress`

### 小程序调用时机

- 用户点击“重新开始”
- 用户点击“重置当前题库”

---

## 4.10 `getAdminDashboard`

### 作用

- 返回后台基础数据看板
- 输出总用户数、激活用户数、学习人数、错词榜

### 依赖集合

- `users`
- `answer_logs`
- `cards`
- `daily_stats`

### 后台调用时机

- 管理后台首页加载时

---

## 4.11 `adminUpsertDeck`

### 作用

- 新增或编辑题库

### 依赖集合

- `decks`

### 后台调用时机

- 管理员保存题库时

---

## 4.12 `adminUpsertCard`

### 作用

- 新增或编辑卡片

### 依赖集合

- `cards`

### 后台调用时机

- 管理员保存卡片时

---

## 4.13 `adminDeleteCard`

### 作用

- 删除卡片或改为归档状态

### 依赖集合

- `cards`

### 建议

V1 更推荐“软删除”，即改 `status = archived`，不要直接物理删除。

---

## 4.14 `adminCreateInviteCode`

### 作用

- 批量或单个创建邀请码

### 依赖集合

- `invite_codes`

---

## 5. 云函数目录建议

如果你用 CloudBase 标准结构，推荐这样组织：

```text
cloudfunctions/
  shared/
    constants.js
    errors.js
    response.js
    auth.js
    db.js
    time.js
    validation.js
  login/
    index.js
    package.json
  activateInviteCode/
    index.js
    package.json
  getDeckList/
    index.js
    package.json
  getDeckCards/
    index.js
    package.json
  getLearningSnapshot/
    index.js
    package.json
  submitAnswer/
    index.js
    package.json
  getMistakeBook/
    index.js
    package.json
  getJourneyData/
    index.js
    package.json
  restartDeckSession/
    index.js
    package.json
  getAdminDashboard/
    index.js
    package.json
  adminUpsertDeck/
    index.js
    package.json
  adminUpsertCard/
    index.js
    package.json
  adminDeleteCard/
    index.js
    package.json
  adminCreateInviteCode/
    index.js
    package.json
```

---

## 6. `shared` 公共模块建议

为了避免每个云函数都重复写一遍，建议把公共逻辑收进 `shared/`。

推荐至少有这些文件：

### `constants.js`

放：
- 集合名称
- 状态枚举
- 默认分页参数

### `errors.js`

放：
- 统一错误码
- 错误信息映射

### `response.js`

放：
- 成功返回方法
- 失败返回方法

### `auth.js`

放：
- 获取当前登录用户
- 判断管理员权限

### `db.js`

放：
- CloudBase 数据库初始化
- 常用集合引用

### `time.js`

放：
- 日期格式化
- 今日日期
- 周/月范围计算

### `validation.js`

放：
- 入参校验
- 必填字段校验
- 枚举值校验

---

## 7. 小程序前端目录建议

你现在已有小程序结构，后面接 CloudBase 后，建议逐步整理成这样：

```text
miniprogram/
  app.js
  app.json
  app.wxss
  pages/
    home/
    index/
    activate/
    profile/
  services/
    auth.js
    decks.js
    learning.js
    journey.js
    admin.js
  utils/
    request.js
    storage.js
    date.js
    format.js
  assets/
    icons/
    images/
```

---

## 8. 小程序 `services` 拆分建议

### `services/auth.js`

负责：
- 登录
- 激活邀请码

### `services/decks.js`

负责：
- 获取题库列表
- 获取题库卡片

### `services/learning.js`

负责：
- 获取学习快照
- 提交作答
- 重开学习会话

### `services/journey.js`

负责：
- 获取错题集
- 获取旅程数据

### `services/admin.js`

如果后面要做小程序端管理入口，可放这里。  
如果后台单独做网站，可以不用放在小程序里。

---

## 9. 后台管理端目录建议

如果后面不满足于 CMS，准备自研后台网站，建议结构如下：

```text
admin/
  src/
    pages/
      dashboard/
      decks/
      cards/
      invites/
      users/
    services/
      dashboard.ts
      decks.ts
      invites.ts
    components/
    utils/
```

V1 可以先不做，等 CMS 跑起来以后再决定。

---

## 10. 推荐开发顺序

真正开工时，不建议一口气把所有云函数都写完。  
推荐按下面顺序：

### 第一批：必须先有

1. `login`
2. `activateInviteCode`
3. `getDeckList`
4. `getDeckCards`

### 第二批：学习闭环

5. `getLearningSnapshot`
6. `submitAnswer`
7. `restartDeckSession`

### 第三批：增强体验

8. `getMistakeBook`
9. `getJourneyData`

### 第四批：运营后台

10. `getAdminDashboard`
11. `adminCreateInviteCode`
12. `adminUpsertDeck`
13. `adminUpsertCard`
14. `adminDeleteCard`

---

## 11. 每个云函数的统一结构建议

推荐每个函数都保持类似结构：

```js
const { ok, fail } = require("../shared/response");
const { getCurrentUser } = require("../shared/auth");
const { db } = require("../shared/db");

exports.main = async (event, context) => {
  try {
    // 1. 校验参数
    // 2. 校验身份
    // 3. 执行业务
    // 4. 返回数据
    return ok({});
  } catch (error) {
    return fail(error);
  }
};
```

这样好处是：
- 风格统一
- 好维护
- 好加日志
- 好做错误排查

---

## 12. V1 不建议一开始就做的事

为了控制复杂度，V1 先不要急着做这些：

- 所有函数合并成一个超级大函数
- 前端直接全量读写数据库
- 后台和小程序共用混乱的权限逻辑
- 一开始就做复杂推荐算法
- 一开始就做多角色、复杂审批流

V1 的目标是“能上线、能稳定、能扩展”，不是“一步到位”。

---

## 13. 这份文档的结论

CloudBase V1 最稳的落地方式是：

- 用云函数承接核心业务
- 用数据库保存真实状态
- 用小程序做前端体验
- 用 CMS 或轻后台先承接内容运营

而从工程组织上，最重要的是：

- 云函数按业务拆开
- 公共逻辑沉淀到 `shared`
- 小程序前端按服务层拆分

这样后面你继续加朗读、更多题库、会员功能、数据报表时，就不会推翻重来。
# 当前适用说明（2026-03-17）

- 这份 `V1` 云函数文档现在只保留“账号 / 题库 / 后台”层面的结构参考。
- 仍可参考的函数：
  - `login`
  - `activateInviteCode`
  - `getDeckList`
  - `getDeckCards`
  - `getAdminDashboard`
  - `adminUpsertDeck`
  - `adminUpsertCard`
  - `adminDeleteCard`
  - `adminCreateInviteCode`
- 已不再作为当前怪兽主流程正式函数的部分：
  - `getLearningSnapshot`
  - `submitAnswer`
  - `getMistakeBook`
  - `getJourneyData`
  - `restartDeckSession`
- 当前怪兽 / 计划 / Wave 正式函数方向应以 `V2` 为准：
  - `initDailyTask`
  - `processBattleWave`
  - `addExtraBatch`
- 当前代码实际落地阶段是：
  - 本地执行
  - CloudBase 启动同步
  - 后台持久化
  不是完整云函数主写版
