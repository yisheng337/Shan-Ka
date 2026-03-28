# 怪兽图标系统设计方案 V1

## 1. 目标

为「知卡 / 简闪卡」建立一套可正式上线的怪兽图标系统，替代当前“随机 emoji + 零散风格”的过渡方案。

这套系统需要同时满足：

- 风格统一
- 可按属性识别
- 可按等级进化
- 小尺寸清晰
- 适配学习页、复习战场、图鉴、错题页、完成页
- 能先用低成本方案上线，再逐步升级成正式 SVG / PNG 素材

---

## 2. 当前代码里的落地点

### 2.1 静态题库字段

当前词卡内容数据里已经有：

- `monsterEmoji`
- `type`
- `meaning`
- `example`
- `collocation`
- `mnemonic`

相关文件：

- `C:\Users\Administrator.WIN-VINBB9TCF7F\Desktop\IELTS project\utils\deck-store.js`
- `C:\Users\Administrator.WIN-VINBB9TCF7F\Desktop\IELTS project\data\ielts.js`
- `C:\Users\Administrator.WIN-VINBB9TCF7F\Desktop\IELTS project\data\cet4.js`

### 2.2 动态怪兽状态

当前怪兽状态已经有：

- `monster.level`
- `monster.type`
- `monster.form`

相关文件：

- `C:\Users\Administrator.WIN-VINBB9TCF7F\Desktop\IELTS project\utils\srs.js`
- `C:\Users\Administrator.WIN-VINBB9TCF7F\Desktop\IELTS project\utils\plan-store.js`

### 2.3 前端使用点

当前怪兽图标主要出现在：

- 学习页：
  - `C:\Users\Administrator.WIN-VINBB9TCF7F\Desktop\IELTS project\pages\index\index.wxml`
- 复习页：
  - `C:\Users\Administrator.WIN-VINBB9TCF7F\Desktop\IELTS project\pages\review\review.wxml`
- 图鉴页：
  - `C:\Users\Administrator.WIN-VINBB9TCF7F\Desktop\IELTS project\pages\codex\codex.js`
- 错题页：
  - `C:\Users\Administrator.WIN-VINBB9TCF7F\Desktop\IELTS project\pages\mistakes\index.js`

---

## 3. 总体设计原则

### 3.1 风格定位

推荐统一为：

**软胶公仔感 + 图标化怪兽徽章**

关键词：

- 圆润
- 简洁
- 可爱但不幼稚
- 头大身小
- 轮廓强
- 细节少
- 小尺寸高辨识

不建议：

- 复杂插画风
- 写实怪兽
- 像素风
- 表情和造型完全不统一的 emoji 拼贴

### 3.2 视觉语言

所有怪兽建议统一：

- 头部占比最大
- 五官极简
- 身体偏短小
- 左上高光
- 底部柔阴影
- 透明底输出

一句话：

**像 collectible toy，不像复杂 RPG 立绘。**

---

## 4. 属性维度

当前系统里已经稳定使用 5 种怪兽属性：

- `power`
- `magic`
- `speed`
- `guard`
- `balanced`

### 4.1 `power` 力量型

气质：

- 厚重
- 冲撞感
- 更像兽类

外形关键词：

- 小角
- 宽头
- 粗短四肢
- 低重心
- 更敦实

建议主色：

- 暖橙
- 赤红
- 金棕

### 4.2 `magic` 魔法型

气质：

- 神秘
- 灵动
- 漂浮感

外形关键词：

- 羽冠
- 法环
- 漂浮耳
- 星点结构

建议主色：

- 紫蓝
- 冷紫
- 靛紫

### 4.3 `speed` 速度型

气质：

- 轻快
- 机敏
- 尖锐流线

外形关键词：

- 长耳
- 尖尾
- 前倾姿态
- 风翼 / 闪电纹

建议主色：

- 电蓝
- 青蓝
- 荧光青

### 4.4 `guard` 防御型

气质：

- 稳
- 守护
- 甲壳感

外形关键词：

- 壳
- 盾额
- 方圆轮廓
- 厚底盘

建议主色：

- 青灰
- 蓝灰
- 墨绿灰

### 4.5 `balanced` 平衡型

气质：

- 中性
- 亲和
- 万能入门

外形关键词：

- 圆脑袋
- 中性耳朵
- 友好表情
- 最简结构

建议主色：

- 米白
- 柔蓝
- 淡灰紫

---

## 5. 等级维度

### `Lv.0`

定位：

- 幼体
- 蛋态
- 团子感

规则：

- 更圆
- 更短
- 四肢弱化
- 属性特征只露一点点

### `Lv.1`

定位：

- 正式登场的小怪兽

规则：

- 属性原型开始明确
- 轮廓完整
- 配色清楚

### `Lv.2`

定位：

- 进阶体

规则：

- 角 / 冠 / 翼 / 壳 更明显
- 表情更自信
- 局部发光件增加

### `Lv.3`

定位：

- 高阶体

规则：

- 轮廓更丰富
- 可加入小光环 / 冠冕 / 更强尾翼
- 颜色更饱满，但不能过花

### `Lv.MAX`

定位：

- 收藏级 / 终态

规则：

- 比 `Lv.3` 更稳定、更完整
- 不建议只是“更亮”，而要有结构上的终态感

---

## 6. 第一阶段落地策略

第一版不建议一口气画几十只独立怪兽。

最稳方案：

### Phase 1：先做 15 个核心图标

- 5 属性 × 3 等级
- 即：
  - `power_lv1`
  - `power_lv2`
  - `power_lv3`
  - `magic_lv1`
  - ...
  - `balanced_lv3`

`Lv.0` 和 `Lv.MAX` 可以先用：

- `Lv.0` = 每个属性的幼体变体
- `Lv.MAX` = 先复用 `Lv.3`，后续补终态素材

### Phase 2：替换当前 emoji

当前 `monsterEmoji` 可先转为：

- 兼容字段保留
- 新增 `monsterIconKey`

建议目标字段：

```js
{
  monsterEmoji: "🐙",
  monsterIconKey: "magic_lv2_octo"
}
```

上线初期如果没有完整素材，可以：

- 先继续保留 `monsterEmoji`
- 前端优先渲染 `monsterIconKey`
- 无图时再 fallback 到 `monsterEmoji`

---

## 7. 当前项目里的推荐接法

### 7.1 先新增统一的怪兽视觉配置文件

建议新增：

- `C:\Users\Administrator.WIN-VINBB9TCF7F\Desktop\IELTS project\utils\monster-visuals.js`

用于统一管理：

- 属性原型
- 等级色
- 图标 key
- fallback emoji

建议结构：

```js
const MONSTER_VISUALS = {
  power: {
    label: "力量型",
    levels: {
      0: { key: "power_lv0", fallbackEmoji: "🦖" },
      1: { key: "power_lv1", fallbackEmoji: "🦬" },
      2: { key: "power_lv2", fallbackEmoji: "🦍" },
      3: { key: "power_lv3", fallbackEmoji: "🦁" },
      4: { key: "power_lvmax", fallbackEmoji: "🐲" }
    }
  }
};
```

### 7.2 前端统一渲染规则

学习页和复习页都不要再直接只读：

```js
currentWord.monsterEmoji
```

而应逐步改成：

1. 先尝试读 `monsterIconKey`
2. 如果没有素材，则 fallback 到 `monsterEmoji`

### 7.3 图鉴 / 错题页统一走同一套标签

当前：

- 图鉴页和错题页已经会读 `monster.type`
- 但未来要做到：
  - 图标
  - 类型名
  - 等级形态
  全部统一来自同一套配置文件

---

## 8. 设计交付建议

如果交给设计师 / AI 出图，建议先从 5 个 `Lv.1` 原型开始。

### 第一批建议关键词

#### 力量型

> chibi monster icon, soft vinyl toy, power type, small horns, broad head, warm orange and red palette, cute but strong, clean silhouette, white background, collectible badge style

#### 魔法型

> chibi monster icon, soft vinyl toy, magic type, floating crown, mystical purple and indigo palette, cute, luminous eyes, clean silhouette, collectible badge style

#### 速度型

> chibi monster icon, soft vinyl toy, speed type, long ears, streamlined tail, electric blue palette, agile and cute, clean silhouette, collectible badge style

#### 防御型

> chibi monster icon, soft vinyl toy, guard type, shell-like forehead, sturdy body, blue gray palette, protective and cute, clean silhouette, collectible badge style

#### 平衡型

> chibi monster icon, soft vinyl toy, balanced type, round head, neutral features, soft gray blue palette, friendly and cute, clean silhouette, collectible badge style

---

## 9. UI 使用规范

### 学习页

- 使用最温和版本
- 雾透最轻
- 不需要强等级压迫感

### 复习战场

- 使用最明确版本
- 允许更强的等级 aura
- 暴击 / 失败时氛围变化更明显

### 图鉴

- 使用最稳定、最完整版本
- 可显示小型等级角标 / 属性徽记

### 错题页

- 使用低扰动版本
- 重点是识别，不是炫光

---

## 10. 推荐最终路线

### 先做

- 怪兽视觉配置文件
- 5 属性 × 3 等级原型
- 前端 fallback 机制

### 后做

- `Lv.0` 幼体专属稿
- `Lv.MAX` 终态专属稿
- 图鉴专属高精版本
- 品质 / 稀有度变体

---

## 11. 一句话结论

怪兽图标系统的落地重点不是“多画几只”，而是：

**先建立统一规则，再逐步替换 emoji。**

只要：

- 属性有原型
- 等级有进化
- 前端有统一入口

这套系统就能正式从“临时 emoji”过渡到“可上线的怪兽视觉语言”。
