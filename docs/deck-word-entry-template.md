# 题库加词标准模板

## 1. 这份模板是干什么的

这份模板用于规范以后给英语题库加单词时的写法。

你后续无论是给：

- 雅思
- 四级
- 六级
- 高考
- 中考

补词，还是以后新增新的英语题库，都建议按这份模板来填。

这样可以保证：

- 学习页能正常读取
- 复习战场能正常读取
- 怪兽图鉴能正常读取
- 后面接 CloudBase 时字段也不会乱

---

## 2. 当前项目里题库文件放在哪里

官方英语题库数据文件在：

- [data/ielts.js](C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/data/ielts.js)
- [data/cet4.js](C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/data/cet4.js)
- [data/cet6.js](C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/data/cet6.js)
- [data/gaokao.js](C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/data/gaokao.js)
- [data/zhongkao.js](C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/data/zhongkao.js)

如果你只是给现有题库加词，直接改对应文件即可。

---

## 3. 标准单词对象模板

每个单词建议按下面这个结构填写：

```js
{
  word: "abandon",
  phonetic: "/əˈbændən/",
  meaning: "放弃",
  type: "动词",
  example: "Governments may need to abandon outdated policies when social conditions change rapidly.",
  collocation: "abandon a plan",
  mnemonic: "a-band-on，想象把一项计划从身上摘下来，对应“放弃”。",
  monsterEmoji: "🦊"
}
```

---

## 4. 各字段怎么填

### 4.1 `word`

英文单词本体。

要求：

- 用小写
- 不要前后空格
- 保持拼写准确

示例：

```js
word: "priority"
```

---

### 4.2 `phonetic`

单词音标。

建议：

- 用斜杠包裹
- 保持统一格式

示例：

```js
phonetic: "/praɪˈɒrəti/"
```

---

### 4.3 `meaning`

中文释义。

要求：

- 简洁
- 准确
- 尽量不是一大串解释

示例：

```js
meaning: "优先事项"
```

---

### 4.4 `type`

词性。

建议统一写成中文：

- `名词`
- `动词`
- `形容词`
- `副词`
- `短语`

示例：

```js
type: "名词"
```

---

### 4.5 `example`

例句。

要求：

- 用自然、完整的英文句子
- 尽量贴近学习场景或考试语境
- 不要过短到失去记忆点

示例：

```js
example: "The government should place public health high on its list of priorities."
```

---

### 4.6 `collocation`

常用搭配。

要求：

- 写最常见、最有记忆价值的搭配
- 不要写整句

示例：

```js
collocation: "top priority"
```

---

### 4.7 `mnemonic`

助记。

要求：

- 简短
- 能帮助记忆
- 不要写得太长

示例：

```js
mnemonic: "prior 表示“在前”，priority 就是排在前面的事，也就是优先事项。"
```

---

### 4.8 `monsterEmoji`

怪兽头像占位符。

这是可选字段。

如果你不写，系统也会自动补一个默认 Emoji。
但如果你想让题库更有风格，可以手动指定。

示例：

```js
monsterEmoji: "🐉"
```

---

## 5. 最推荐的加词写法

如果你要往题库里继续追加词，就按数组对象形式继续往后写：

```js
module.exports = [
  {
    word: "abandon",
    phonetic: "/əˈbændən/",
    meaning: "放弃",
    type: "动词",
    example: "Governments may need to abandon outdated policies when social conditions change rapidly.",
    collocation: "abandon a plan",
    mnemonic: "a-band-on，想象把一项计划从身上摘下来，对应“放弃”。",
    monsterEmoji: "🦊"
  },
  {
    word: "priority",
    phonetic: "/praɪˈɒrəti/",
    meaning: "优先事项",
    type: "名词",
    example: "The government should place public health high on its list of priorities.",
    collocation: "top priority",
    mnemonic: "prior 表示“在前”，priority 就是排在前面的事。",
    monsterEmoji: "🐉"
  }
];
```

---

## 6. 最小可用模板

如果你暂时来不及填太细，也至少要保证下面这些字段：

```js
{
  word: "priority",
  phonetic: "/praɪˈɒrəti/",
  meaning: "优先事项",
  type: "名词",
  example: "The government should place public health high on its list of priorities.",
  collocation: "top priority",
  mnemonic: "prior 表示在前。",
  monsterEmoji: "🐉"
}
```

---

## 7. 新增一个全新题库怎么做

如果你不是给现有题库加词，而是新增一个全新英语题库，比如：

- 考研词汇
- 托福词汇

步骤如下：

### 第一步：新建数据文件

例如：

- [data/kaoyan.js](C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/data/kaoyan.js)

### 第二步：按统一格式写入数组

里面按上面的标准模板填词。

### 第三步：在注册表中接入

到 [utils/deck-store.js](C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/utils/deck-store.js) 里：

1. `require` 这个新文件
2. 在 `OFFICIAL_ENGLISH_DECK_SOURCES` 中新增一条配置

例如：

```js
const KAOYAN_WORDS = require("../data/kaoyan");
```

```js
{
  id: "kaoyan",
  label: "考研",
  title: "考研核心词库",
  description: "考研英语高频词汇题库。",
  badge: "已开放",
  words: KAOYAN_WORDS
}
```

这样页面就能自动读到它。

---

## 8. 加词时的注意事项

### 8.1 不要改已经存在单词的 `word`

因为后面状态、怪兽、图鉴、学习记录，都会依赖单词标识。

如果随意改 `word`，可能会让旧学习记录失联。

### 8.2 新增词默认应视为新词

也就是说：

- 新增到题库中的词
- 默认应进入待学习状态
- 不应影响用户已学过的旧词

### 8.3 保持字段完整

即使系统允许自动补部分字段，也建议你尽量把：

- 例句
- 搭配
- 助记

一起补全。

否则学习体验会明显下降。

### 8.4 同一题库不要出现重复单词

例如同一个 `word` 在同一个数组里不要重复写两次。

否则后面状态机会很容易乱。

---

## 9. 推荐工作流

后续你每次加词，建议按这个顺序做：

1. 选定要补的题库文件
2. 按标准模板补词
3. 检查有没有重复单词
4. 重新编译小程序
5. 在学习页和复习页中抽样检查几个词

---

## 10. 一句话总结

以后加题库单词，最稳的方法就是：

- 直接在对应的 [data/*.js](C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/data) 文件里，
- 按统一字段格式，
- 继续追加单词对象。

如果是新题库，再去 [utils/deck-store.js](C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/utils/deck-store.js) 注册一下即可。
