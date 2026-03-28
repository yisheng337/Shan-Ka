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
  within: { type: "\u4ecb\u8bcd", meaning: "\u5728\u4e4b\u5185" },
  title: { type: "\u540d\u8bcd", meaning: "\u6807\u9898" },
  track: { type: "\u540d\u8bcd", meaning: "\u8f68\u9053" },
  various: { type: "\u5f62\u5bb9\u8bcd", meaning: "\u5404\u79cd\u7684" },
};

const PHONETIC_OVERRIDES = {
  within: "/w\u026a\u02c8\u00f0\u026an/",
  title: "/\u02c8ta\u026a.tl/",
  track: "/tr\u00e6k/",
  various: "/\u02c8ve\u0259.ri.\u0259s/",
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
  const wordFile = fs.readdirSync(wordDir).find((name) => /\u4e2d\u8003\u7b5b\u9009500\u8bcd/.test(name));
  if (!wordFile) {
    throw new Error("Missing zhongkao top500 word file");
  }

  const words = fs.readFileSync(path.join(wordDir, wordFile), "utf8")
    .split(/\r?\n/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const sourceFiles = collectJsonFiles(path.resolve("tmp_zhongkao_source"));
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

  const target = path.resolve("scripts", "deck-sources", "zhongkao.js");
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
