# 系统级核心架构缺陷与 Bug 审计报告

经过对项目最新核心代码（特别是通信同步、激活验证逻辑与云开发逻辑）的深度穿透排查，发现了 **4 个高危级/功能级 Bug 和 1 个隐藏的架构风险**。这些并非简单的代码拼写失误，而是严重影响**云函数并发安全**、**云资源计费**与**用户体验**的逻辑黑洞。

---

## 🛑 1. 同步死循环漏洞 (高危计费炸弹)
**受灾文件**：[utils/cloudbase/progress-sync.js](file:///c:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/xddd/utils/cloudbase/progress-sync.js)
**问题描述**：现存的云端进度同步算法存在一个极其隐蔽但致命的“乒乓死循环”（Ping-Pong Sync Loop）。
1. 当本地向云端 [pushFullSnapshot()](file:///c:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/xddd/utils/cloudbase/progress-sync.js#658-714) 时，代码用 `Date.now()` 生成了一个全新的 `updatedAt` 推送到了云上；
2. **然而，本地的 `lastLocalMutationAt` 并没有随之更新。**
3. 导致下一次小程序启动时判断 `cloudUpdatedAt > localUpdatedAt` 永远为 **true**。App 会毫无意义地发起全量读取并覆盖本地状态。
4. 更可怕的是，在没有任何改动时，如果两个时间戳万一持平，代码依然会执行 `await pushFullSnapshot()`！
**后果风险**：每一次用户不管做没做改动、打开冷启动，系统都会发起海量的全量 DB 读或重叠写！云开发套餐容量会以肉眼可见的速度烧光。

---

## 🛑 2. 邀请码占用的“并发覆写与回滚”漏洞 (中高危)
**受灾文件**：[cloudfunctions/activateInviteCode/index.js](file:///c:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/xddd/cloudfunctions/activateInviteCode/index.js) 的 [rollbackInviteUsage](file:///c:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/xddd/cloudfunctions/activateInviteCode/index.js#167-198) 逻辑
**问题描述**：在扣除邀请码失败要回滚占用状态时，你的代码写的是：
```javascript
const latestUsedOpenids = ...
const filteredUsedOpenids = latestUsedOpenids.filter((item) => item !== openid);
// ...update { usedOpenids: filteredUsedOpenids }
```
**后果风险**：在抢号或高并发试验激活时，如果用户 A 触发了失败并执行 `filter` 和覆盖，同时用户 B 刚好成功占领数组位置。用户 A 的回滚会通过极其危险的「非原子化更新」将用户 B 刚激活成功的状态从数组直接抹杀（Overwrite Data Loss）。
**解决思路**：必须强制使用原生原子指令 `_.pull(openid)` 从云端数组中剔除数据，严禁在后端拉取、过滤再复写整个数组。

---

## 🛑 3. “永远为零的连续学习天数(Streak)” Bug (用户体验级)
**受灾文件**：[utils/learning-store.js](file:///c:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/xddd/utils/learning-store.js) ([buildOverview](file:///c:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/xddd/utils/learning-store.js#134-213))
**问题描述**：打卡/热度图算法中，负责计算连续天数的逻辑如下：
```javascript
if (!mergedHistory[today]) { break; } // 这句话直接中止了 Streak 判定
```
**后果风险**：这是经典的打卡功能陷阱。如果用户连续坚持了 100 天，但在第 101 天**早上刚醒来打开小程序，却还没背单词**，因为 `mergedHistory[当天]` 没有记录，Streak 会立马被砍回 `0`！用户看着 0 连击绝对会炸毛。
**解决思路**：检测逻辑中必须允许“只看前一天”。如果今天还没学，应将起始判断指针回拨到昨天。

---

## 🛑 4. 幽灵级路由免疫 (非法绕过激活页逻辑)
**受灾文件**：[utils/invite-access.js](file:///C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/xddd/utils/invite-access.js) ([waitForActivationBootstrap](file:///C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/xddd/utils/invite-access.js#31-41))
**问题描述**：
```javascript
if (!pendingPromise || typeof pendingPromise.then !== "function") {
  return Promise.resolve(true); 
}
```
**后果风险**：如果系统遇到某种极端加载异步延迟、内存溢出或其他未知的生命周期干涉，导致 `getApp().activationReadyPromise` 短暂为空，你的路由守卫竟然直接返回 `true` 取消了屏蔽拦截。黑客通过特定的分包拉取重测等方式造成异步错配后，可直接免疫一切邀请码拦截防线，裸插进去。
**解决思路**：核心守卫绝不能放过“没取到鉴权凭证”的情况，应至少增加重试器或者在 `undefined` 时强制 `return Promise.resolve(false)` 把人压回启动页。

---

## ⚠️ 5. 隐藏的架构风险 (前夕打包失败根源关联)
正如之前所提，由于 [app.json](file:///c:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/xddd/app.json) 中把未注册组件的空页面推向第一序列，导致编译器以无意义的全量组件强装载判定整个包的运行性能。结合你的自定义组件 `componentPlaceholder` 竟然在没有开启 `lazyCodeLoading` 状态下使用，完全背道而驰。这一套漏洞组合拳极其吃运行内存以及小程序的评级扫描。

> **是否需要我立刻为你修复这些问题？我可以自动编写底层脚本帮您一键安全修补上述高危隐患。**
