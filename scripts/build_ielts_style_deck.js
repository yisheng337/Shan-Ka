const fs = require("fs");
const path = require("path");

function hashText(text) {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) {
    h = (h * 31 + text.charCodeAt(i)) >>> 0;
  }
  return h;
}

function capitalize(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

function scoreMeaning(part) {
  let score = Math.abs(part.length - 2.5);
  if (part.length <= 1) score += 3;
  if (/事物|东西|情况|用途|动作|状态|方式/.test(part)) score += 3;
  if (/有…|尤指|不同/.test(part)) score += 2;
  return score;
}

function cleanMeaning(raw, type) {
  let text = String(raw || "").trim();
  text = text.replace(/（[^）]*）/g, "");
  text = text.replace(/\([^)]*\)/g, "");
  text = text.split(/[;；]/)[0].trim();
  text = text.replace(/^使/, "");
  text = text.replace(/不同情况.*$/, "");
  text = text.replace(/不同用途.*$/, "");
  text = text.replace(/或用途.*$/, "");
  text = text.replace(/有…高的/g, "高的");
  text = text.replace(/[：:]/g, "");
  text = text.replace(/\s+/g, "");
  text = text.replace(/[，,、]+/g, "，");

  const parts = text.split("，").map((item) => item.trim()).filter(Boolean);
  if (parts.length > 1) {
    parts.sort((a, b) => scoreMeaning(a) - scoreMeaning(b));
    text = parts[0];
  } else {
    text = parts[0] || text;
  }

  text = text.replace(/^不情愿地/, "");
  text = text.replace(/^尤指/, "");
  text = text.replace(/^无伴的/, "");
  text = text.replace(/^独自/, "单独");
  text = text.replace(/^航空站$/, "机场");
  text = text.replace(/^航空港$/, "机场");
  text = text.replace(/^青年时期$/, "青春");

  if (type === "形容词" && !/[的地]$/.test(text)) {
    text += "的";
  }
  if (type === "副词" && !/地$/.test(text) && text.length <= 3) {
    text += "地";
  }
  return text || "含义";
}

function splitWord(word) {
  const suffixes = [
    "ation",
    "ition",
    "sion",
    "tion",
    "ment",
    "ness",
    "ship",
    "able",
    "ible",
    "ward",
    "ence",
    "ance",
    "ture",
    "ious",
    "ical",
    "ally",
    "ity",
    "ate",
    "ful",
    "less",
  ];
  for (const suffix of suffixes) {
    if (word.length > suffix.length + 2 && word.endsWith(suffix)) {
      return `${word.slice(0, -suffix.length)}-${suffix}`;
    }
  }
  if (word.length <= 4) return word;
  const pivot = Math.max(2, Math.min(word.length - 2, Math.floor(word.length / 2)));
  return `${word.slice(0, pivot)}-${word.slice(pivot)}`;
}

function pickByHash(word, items) {
  return items[hashText(word) % items.length];
}

const nounCollocations = ["issue", "level", "change", "plan", "system", "problem"];
const verbCollocations = ["a plan", "new ideas", "the problem", "public policy", "resources", "social change"];
const adjCollocations = ["be", "seem", "remain", "become"];
const advCollocations = ["work", "change", "grow", "develop"];
const prepCollocations = ["the road", "the river", "the station", "the school"];
const conjCollocations = ["conditions change", "pressure rises", "time allows", "demand grows"];

function buildCollocation(word, type) {
  if (type === "名词") return `${word} ${pickByHash(word, nounCollocations)}`;
  if (type === "动词") return `${word} ${pickByHash(word, verbCollocations)}`;
  if (type === "形容词") return `${pickByHash(word, adjCollocations)} ${word}`;
  if (type === "副词") return `${pickByHash(word, advCollocations)} ${word}`;
  if (type === "介词") return `${word} ${pickByHash(word, prepCollocations)}`;
  return `${word} ${pickByHash(word, conjCollocations)}`;
}

const nounExampleTemplates = [
  (word) => `The report mentioned the ${word} in a practical context.`,
  (word) => `Many students noticed the ${word} during the discussion.`,
  (word) => `The article used the ${word} as a simple example.`,
];
const verbExampleTemplates = [
  (word) => `People often ${word} when they face new situations.`,
  (word) => `The team tried to ${word} the problem in time.`,
  (word) => `Schools may ${word} their plans as needs change.`,
];
const adjExampleTemplates = [
  (word) => `The result seemed ${word} after the new plan was introduced.`,
  (word) => `Many people found the situation ${word} at first.`,
  (word) => `The approach looked ${word} in the report.`,
];
const advExampleTemplates = [
  (word) => `The system worked ${word} after the update.`,
  (word) => `The town changed ${word} over the last decade.`,
  (word) => `The plan developed ${word} in the early stage.`,
];
const prepExampleTemplates = [
  (word) => `The small shop stood ${word} the school gate.`,
  (word) => `A bench was placed ${word} the main road.`,
  (word) => `The library is located ${word} the public park.`,
];
const conjExampleTemplates = [
  (word) => `The team stayed calm ${word} the pressure increased.`,
  (word) => `People changed their plans ${word} the weather worsened.`,
  (word) => `The class continued ${word} time was limited.`,
];

function buildFallbackExample(word, type) {
  const groups = {
    名词: nounExampleTemplates,
    动词: verbExampleTemplates,
    形容词: adjExampleTemplates,
    副词: advExampleTemplates,
    介词: prepExampleTemplates,
    连词: conjExampleTemplates,
  };
  const templates = groups[type] || nounExampleTemplates;
  return templates[hashText(word) % templates.length](word);
}

function normalizeExample(raw, word, type) {
  let text = String(raw || "").replace(/\s+/g, " ").trim();
  if (/\b(the|a|an|of|in|on|at|with|for|to)\.?$/i.test(text)) {
    return buildFallbackExample(word, type);
  }
  if (/^The report mentioned The /i.test(text)) {
    return buildFallbackExample(word, type);
  }
  if (/^a\s|^an\s|^the\s/i.test(text) && !/[.!?]$/.test(text)) {
    return `The report mentioned ${text}.`;
  }
  if (/to$/i.test(text)) {
    return `${capitalize(text)} solve the problem.`;
  }
  if (/[.!?]$/.test(text) && text.length >= 18 && text.split(/\s+/).length >= 4) {
    return text;
  }
  if (!/[.!?]$/.test(text) && text.length >= 18 && text.split(/\s+/).length >= 4) {
    return `${capitalize(text)}.`;
  }
  return buildFallbackExample(word, type);
}

function buildMnemonic(word, meaning) {
  return `拆分记忆：${splitWord(word)}；把它放进教育、环境、城市发展场景里，快速对应“${meaning}”。`;
}

function buildDeck(inputFile, outputFile) {
  const source = require(path.resolve(inputFile));
  const output = source.map((item) => {
    const type = item.type || "名词";
    const meaning = cleanMeaning(item.meaning, type);
    return {
      word: item.word,
      phonetic: item.phonetic,
      meaning,
      type,
      example: normalizeExample(item.example, item.word, type),
      collocation: buildCollocation(item.word, type),
      mnemonic: buildMnemonic(item.word, meaning),
    };
  });
  const content = `module.exports = ${JSON.stringify(output, null, 2)};\n`;
  fs.writeFileSync(path.resolve(outputFile), content, "utf8");
  return output;
}

if (require.main === module) {
  const [, , inputFile, outputFile] = process.argv;
  if (!inputFile || !outputFile) {
    console.error("Usage: node scripts/build_ielts_style_deck.js <inputFile> <outputFile>");
    process.exit(1);
  }
  const output = buildDeck(inputFile, outputFile);
  console.log(`written ${output.length} entries to ${outputFile}`);
  console.log(JSON.stringify(output.slice(0, 10), null, 2));
}

module.exports = {
  buildDeck,
  cleanMeaning,
  normalizeExample,
  buildCollocation,
  buildMnemonic,
  splitWord,
};
