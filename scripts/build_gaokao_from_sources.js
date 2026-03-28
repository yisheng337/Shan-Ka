const fs = require("fs");
const path = require("path");
const https = require("https");

const {
  cleanMeaning,
  normalizeExample,
  buildCollocation,
  buildMnemonic,
} = require("./build_ielts_style_deck");

const POS_MAP = {
  n: "\u540d\u8bcd",
  v: "\u52a8\u8bcd",
  vi: "\u52a8\u8bcd",
  vt: "\u52a8\u8bcd",
  a: "\u5f62\u5bb9\u8bcd",
  adj: "\u5f62\u5bb9\u8bcd",
  ad: "\u526f\u8bcd",
  adv: "\u526f\u8bcd",
  prep: "\u4ecb\u8bcd",
  conj: "\u8fde\u8bcd",
  pron: "\u4ee3\u8bcd",
};

const FALLBACKS = {
  alter: { type: "\u52a8\u8bcd", meaning: "\u6539\u53d8" },
  vessel: { type: "\u540d\u8bcd", meaning: "\u8239\u53ea" },
  extent: { type: "\u540d\u8bcd", meaning: "\u7a0b\u5ea6" },
  invade: { type: "\u52a8\u8bcd", meaning: "\u4fb5\u5165" },
  offend: { type: "\u52a8\u8bcd", meaning: "\u5192\u72af" },
  interfere: { type: "\u52a8\u8bcd", meaning: "\u5e72\u6270" },
  internal: { type: "\u5f62\u5bb9\u8bcd", meaning: "\u5185\u90e8\u7684" },
  isolate: { type: "\u52a8\u8bcd", meaning: "\u9694\u79bb" },
  capture: { type: "\u52a8\u8bcd", meaning: "\u6355\u83b7" },
  render: { type: "\u52a8\u8bcd", meaning: "\u4f7f\u5f97" },
  encounter: { type: "\u52a8\u8bcd", meaning: "\u9047\u5230" },
  neutral: { type: "\u5f62\u5bb9\u8bcd", meaning: "\u4e2d\u7acb\u7684" },
  region: { type: "\u540d\u8bcd", meaning: "\u5730\u533a" },
  maintain: { type: "\u52a8\u8bcd", meaning: "\u7ef4\u6301" },
  domestic: { type: "\u5f62\u5bb9\u8bcd", meaning: "\u56fd\u5185\u7684" },
  facility: { type: "\u540d\u8bcd", meaning: "\u8bbe\u65bd" },
  mood: { type: "\u540d\u8bcd", meaning: "\u60c5\u7eea" },
  priority: { type: "\u540d\u8bcd", meaning: "\u4f18\u5148\u4e8b\u9879" },
  omit: { type: "\u52a8\u8bcd", meaning: "\u7701\u7565" },
  opponent: { type: "\u540d\u8bcd", meaning: "\u5bf9\u624b" },
  stuff: { type: "\u540d\u8bcd", meaning: "\u4e1c\u897f" },
  lean: { type: "\u52a8\u8bcd", meaning: "\u503e\u659c" },
  frustrate: { type: "\u52a8\u8bcd", meaning: "\u4f7f\u6cae\u4e27" },
  jealous: { type: "\u5f62\u5bb9\u8bcd", meaning: "\u5ac9\u5992\u7684" },
  us: { type: "\u4ee3\u8bcd", meaning: "\u6211\u4eec" },
  program: { type: "\u540d\u8bcd", meaning: "\u8ba1\u5212" },
  stock: { type: "\u540d\u8bcd", meaning: "\u5e93\u5b58" },
  feedback: { type: "\u540d\u8bcd", meaning: "\u53cd\u9988" },
  star: { type: "\u540d\u8bcd", meaning: "\u661f\u661f" },
  overall: { type: "\u5f62\u5bb9\u8bcd", meaning: "\u603b\u4f53\u7684" },
  volume: { type: "\u540d\u8bcd", meaning: "\u4f53\u79ef" },
  silver: { type: "\u540d\u8bcd", meaning: "\u94f6" },
  fund: { type: "\u540d\u8bcd", meaning: "\u8d44\u91d1" },
};

const PHONETIC_OVERRIDES = {
  isolate: "/\u02c8a\u026a.s\u0259.le\u026at/",
  lean: "/li\u02d0n/",
  frustrate: "/fr\u0259\u02c8stre\u026at/",
  jealous: "/\u02c8d\u0292el.\u0259s/",
  us: "/\u028cs/",
  program: "/\u02c8pr\u0259\u028a.\u0261r\u00e6m/",
  stock: "/st\u0252k/",
  feedback: "/\u02c8fi\u02d0d.b\u00e6k/",
  star: "/st\u0251\u02d0r/",
  overall: "/\u02cc\u0259\u028a.v\u0259r\u02c8\u0254\u02d0l/",
  volume: "/\u02c8v\u0252l.ju\u02d0m/",
  silver: "/\u02c8s\u026al.v\u0259r/",
  fund: "/f\u028cnd/",
};

function collectJsonFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectJsonFiles(fullPath));
      continue;
    }
    if (entry.isFile() && entry.name.endsWith(".json")) {
      files.push(fullPath);
    }
  }
  return files;
}

function readLines(file) {
  return fs.readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean);
}

function readSourceMap(file) {
  return new Map(readLines(file).map((line) => {
    const item = JSON.parse(line);
    return [String(item.headWord || "").toLowerCase(), item];
  }));
}

function normalizePos(raw) {
  const value = String(raw || "").trim().toLowerCase();
  return POS_MAP[value] || "";
}

function normalizePhone(raw) {
  const phone = String(raw || "").trim();
  if (!phone) return "/-/";
  const normalized = phone.replace(/^'+|'+$/g, "");
  return `/${normalized}/`;
}

function firstSentence(item) {
  return item?.content?.word?.content?.sentence?.sentences?.[0]?.sContent || "";
}

function firstPhrase(item) {
  const phrases = item?.content?.word?.content?.phrase?.phrases || [];
  const usable = phrases.find((entry) => entry?.pContent && entry.pContent.split(/\s+/).length <= 3);
  return usable?.pContent || "";
}

function firstTrans(item) {
  return item?.content?.word?.content?.trans?.[0] || null;
}

function buildSourceEntry(word, item) {
  const trans = firstTrans(item);
  const rawType = normalizePos(trans?.pos)
    || normalizePos(item?.content?.word?.content?.syno?.synos?.[0]?.pos)
    || "\u540d\u8bcd";
  const meaning = cleanMeaning(trans?.tranCn || "", rawType);
  const phonetic = normalizePhone(
    item?.content?.word?.content?.ukphone
      || item?.content?.word?.content?.usphone
      || item?.content?.word?.content?.phone
  );
  const example = normalizeExample(firstSentence(item), word, rawType);
  return {
    word,
    phonetic,
    meaning,
    type: rawType,
    example,
    collocation: firstPhrase(item) || buildCollocation(word, rawType),
    mnemonic: buildMnemonic(word, meaning),
  };
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        res.resume();
        return;
      }
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        data += chunk;
      });
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch (error) {
          reject(error);
        }
      });
    }).on("error", reject);
  });
}

async function fetchFallbackPhonetic(word) {
  if (PHONETIC_OVERRIDES[word]) {
    return PHONETIC_OVERRIDES[word];
  }
  const data = await fetchJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
  const entry = Array.isArray(data) ? data[0] : null;
  if (!entry) return "/-/";
  const phonetic = entry.phonetic || (entry.phonetics || []).find((item) => item?.text)?.text || "";
  if (!phonetic) return "/-/";
  return phonetic.startsWith("/") ? phonetic : `/${phonetic.replace(/^\[|\]$/g, "")}/`;
}

async function buildFallbackEntry(word) {
  const config = FALLBACKS[word];
  if (!config) {
    throw new Error(`Missing fallback config for ${word}`);
  }
  const phonetic = await fetchFallbackPhonetic(word).catch(() => "/-/");
  return {
    word,
    phonetic,
    meaning: config.meaning,
    type: config.type,
    example: normalizeExample("", word, config.type),
    collocation: buildCollocation(word, config.type),
    mnemonic: buildMnemonic(word, config.meaning),
  };
}

async function ensurePhonetic(entry) {
  if (entry.phonetic && entry.phonetic !== "/-/") {
    return entry;
  }
  const phonetic = await fetchFallbackPhonetic(entry.word).catch(() => "/-/");
  return {
    ...entry,
    phonetic,
  };
}

async function main() {
  const wordDir = path.resolve("word");
  const wordFile = fs.readdirSync(wordDir).find((name) => /\u9ad8\u8003\u7b5b\u9009500\u8bcd/.test(name));
  if (!wordFile) {
    throw new Error("Missing gaokao top500 word file");
  }

  const words = fs.readFileSync(path.join(wordDir, wordFile), "utf8")
    .split(/\r?\n/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const sourceFiles = collectJsonFiles(path.resolve("tmp_gaokao_source"));
  const maps = sourceFiles.map(readSourceMap);
  const output = [];

  for (const word of words) {
    const sourceItem = maps.map((map) => map.get(word)).find(Boolean);
    if (sourceItem) {
      output.push(await ensurePhonetic(buildSourceEntry(word, sourceItem)));
      continue;
    }
    output.push(await ensurePhonetic(await buildFallbackEntry(word)));
  }

  const target = path.resolve("scripts", "deck-sources", "gaokao.js");
  fs.writeFileSync(target, `module.exports = ${JSON.stringify(output, null, 2)};\n`, "utf8");
  console.log(JSON.stringify({
    count: output.length,
    target,
    sourceFiles: sourceFiles.length,
    fallbackCount: output.filter((entry) => Object.prototype.hasOwnProperty.call(FALLBACKS, entry.word)).length,
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
