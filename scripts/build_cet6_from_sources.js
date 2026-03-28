const fs = require("fs");
const path = require("path");
const https = require("https");

const {
  cleanMeaning,
  normalizeExample,
  buildCollocation,
  buildMnemonic,
} = require("./build_ielts_style_deck");

const SOURCE_FILES = [
  "tmp_cet6_source/1521164633851_CET6_3/CET6_3.json",
  "tmp_cet6_source/unzipped/CET6_2.json",
  "tmp_cet6_source/1521164668667_CET6_1/CET6_1.json",
  "tmp_cet6_source/1521164660466_CET6luan_1/CET6luan_1.json",
];

const POS_MAP = {
  n: "名词",
  v: "动词",
  vi: "动词",
  vt: "动词",
  a: "形容词",
  adj: "形容词",
  ad: "副词",
  adv: "副词",
  prep: "介词",
  conj: "连词",
};

const FALLBACKS = {
  accuracy: { type: "名词", meaning: "准确性" },
  alcoholic: { type: "形容词", meaning: "含酒精的" },
  banish: { type: "动词", meaning: "放逐" },
  behalf: { type: "名词", meaning: "代表" },
  celebrity: { type: "名词", meaning: "名人" },
  certificate: { type: "名词", meaning: "证书" },
  charity: { type: "名词", meaning: "慈善" },
  circulate: { type: "动词", meaning: "传播" },
  conscience: { type: "名词", meaning: "良知" },
  cooperate: { type: "动词", meaning: "合作" },
  correspond: { type: "动词", meaning: "对应" },
  costly: { type: "形容词", meaning: "昂贵的" },
  curiosity: { type: "名词", meaning: "好奇心" },
  dash: { type: "动词", meaning: "猛冲" },
  dawn: { type: "名词", meaning: "黎明" },
  dialect: { type: "名词", meaning: "方言" },
  direct: { type: "形容词", meaning: "直接的" },
  document: { type: "名词", meaning: "文件" },
  emotional: { type: "形容词", meaning: "情绪化的" },
  envy: { type: "名词", meaning: "嫉妒" },
  eventual: { type: "形容词", meaning: "最终的" },
  excellent: { type: "形容词", meaning: "优秀的" },
  faint: { type: "形容词", meaning: "微弱的" },
  fare: { type: "名词", meaning: "车费" },
  feedback: { type: "名词", meaning: "反馈" },
  ferocious: { type: "形容词", meaning: "凶猛的" },
  fever: { type: "名词", meaning: "发烧" },
  flash: { type: "名词", meaning: "闪光" },
  flourish: { type: "动词", meaning: "兴盛" },
  fluent: { type: "形容词", meaning: "流利的" },
  forbid: { type: "动词", meaning: "禁止" },
  fragment: { type: "名词", meaning: "碎片" },
  grace: { type: "名词", meaning: "优雅" },
  gradual: { type: "形容词", meaning: "逐渐的" },
  graph: { type: "名词", meaning: "图表" },
  guideline: { type: "名词", meaning: "指南" },
  haste: { type: "名词", meaning: "匆忙" },
  hedge: { type: "名词", meaning: "树篱" },
  hint: { type: "名词", meaning: "暗示" },
  ignorant: { type: "形容词", meaning: "无知的" },
  image: { type: "名词", meaning: "形象" },
  injure: { type: "动词", meaning: "伤害" },
  innocent: { type: "形容词", meaning: "无辜的" },
  inspect: { type: "动词", meaning: "检查" },
  invade: { type: "动词", meaning: "侵入" },
  jealous: { type: "形容词", meaning: "嫉妒的" },
  kettle: { type: "名词", meaning: "水壶" },
  leak: { type: "动词", meaning: "泄漏" },
  lean: { type: "动词", meaning: "倾斜" },
  liver: { type: "名词", meaning: "肝脏" },
  mechanic: { type: "名词", meaning: "机械工" },
  mercy: { type: "名词", meaning: "仁慈" },
  minute: { type: "形容词", meaning: "微小的" },
  mislead: { type: "动词", meaning: "误导" },
  mode: { type: "名词", meaning: "模式" },
  mood: { type: "名词", meaning: "情绪" },
  namely: { type: "副词", meaning: "也就是" },
  nerve: { type: "名词", meaning: "神经" },
  nevertheless: { type: "副词", meaning: "尽管如此" },
  opera: { type: "名词", meaning: "歌剧" },
  parliament: { type: "名词", meaning: "议会" },
  pill: { type: "名词", meaning: "药丸" },
  pioneer: { type: "名词", meaning: "先锋" },
  poison: { type: "名词", meaning: "毒药" },
  pollute: { type: "动词", meaning: "污染" },
  postpone: { type: "动词", meaning: "推迟" },
  pound: { type: "名词", meaning: "磅" },
  pour: { type: "动词", meaning: "倾倒" },
  proceed: { type: "动词", meaning: "继续进行" },
  profile: { type: "名词", meaning: "简介" },
  protect: { type: "动词", meaning: "保护" },
  pump: { type: "名词", meaning: "泵" },
  raw: { type: "形容词", meaning: "生的" },
  reasonable: { type: "形容词", meaning: "合理的" },
  relax: { type: "动词", meaning: "放松" },
  remark: { type: "名词", meaning: "评论" },
  renew: { type: "动词", meaning: "更新" },
  rent: { type: "名词", meaning: "租金" },
  rescue: { type: "名词", meaning: "救援" },
  resemble: { type: "动词", meaning: "像" },
  respect: { type: "名词", meaning: "尊重" },
  rid: { type: "动词", meaning: "摆脱" },
  roar: { type: "动词", meaning: "咆哮" },
  royal: { type: "形容词", meaning: "皇家的" },
  rub: { type: "动词", meaning: "擦" },
  scarcely: { type: "副词", meaning: "几乎不" },
  scholar: { type: "名词", meaning: "学者" },
  seal: { type: "动词", meaning: "密封" },
  setting: { type: "名词", meaning: "环境" },
  shave: { type: "动词", meaning: "刮胡子" },
  sincere: { type: "形容词", meaning: "真诚的" },
  smooth: { type: "形容词", meaning: "平滑的" },
  sow: { type: "动词", meaning: "播种" },
  spare: { type: "形容词", meaning: "备用的" },
  special: { type: "形容词", meaning: "特别的" },
  specify: { type: "动词", meaning: "明确说明" },
  spin: { type: "动词", meaning: "旋转" },
  spit: { type: "动词", meaning: "吐" },
  spray: { type: "名词", meaning: "喷雾" },
  staff: { type: "名词", meaning: "员工" },
  static: { type: "形容词", meaning: "静态的" },
  stick: { type: "动词", meaning: "粘住" },
  straight: { type: "形容词", meaning: "直的" },
  straw: { type: "名词", meaning: "稻草" },
  stretch: { type: "动词", meaning: "伸展" },
  struggle: { type: "动词", meaning: "挣扎" },
  style: { type: "名词", meaning: "风格" },
  suggestion: { type: "名词", meaning: "建议" },
  suppose: { type: "动词", meaning: "假设" },
  surround: { type: "动词", meaning: "围绕" },
  swallow: { type: "动词", meaning: "吞下" },
  swift: { type: "形容词", meaning: "迅速的" },
  textile: { type: "名词", meaning: "纺织品" },
  thereby: { type: "副词", meaning: "因此" },
  thread: { type: "名词", meaning: "线" },
  throw: { type: "动词", meaning: "投掷" },
  thumb: { type: "名词", meaning: "拇指" },
  thunder: { type: "名词", meaning: "雷" },
  tight: { type: "形容词", meaning: "紧的" },
  timber: { type: "名词", meaning: "木材" },
  toast: { type: "名词", meaning: "烤面包" },
  torch: { type: "名词", meaning: "火炬" },
  transparent: { type: "形容词", meaning: "透明的" },
  tremble: { type: "动词", meaning: "颤抖" },
  triangle: { type: "名词", meaning: "三角形" },
  trumpet: { type: "名词", meaning: "小号" },
  type: { type: "名词", meaning: "类型" },
  undergraduate: { type: "名词", meaning: "本科生" },
  uniform: { type: "名词", meaning: "制服" },
  universal: { type: "形容词", meaning: "普遍的" },
  unknown: { type: "形容词", meaning: "未知的" },
  upper: { type: "形容词", meaning: "上面的" },
  upset: { type: "形容词", meaning: "心烦的" },
  vapor: { type: "名词", meaning: "蒸汽" },
  wander: { type: "动词", meaning: "漫游" },
  warmth: { type: "名词", meaning: "温暖" },
  waterproof: { type: "形容词", meaning: "防水的" },
  weed: { type: "名词", meaning: "杂草" },
  wipe: { type: "动词", meaning: "擦去" },
  wool: { type: "名词", meaning: "羊毛" },
};

const PHONETIC_OVERRIDES = {
  behalf: "/bɪˈhɑːf/",
  certificate: "/səˈtɪfɪkət/",
  ferocious: "/fəˈrəʊʃəs/",
  fever: "/ˈfiːvə/",
  flash: "/flæʃ/",
  flourish: "/ˈflʌrɪʃ/",
  fluent: "/ˈfluːənt/",
  forbid: "/fəˈbɪd/",
  fragment: "/ˈfræɡmənt/",
  grace: "/ɡreɪs/",
  gradual: "/ˈɡrædʒuəl/",
  graph: "/ɡrɑːf/",
  guideline: "/ˈɡaɪdlaɪn/",
  haste: "/heɪst/",
  hedge: "/hedʒ/",
  hint: "/hɪnt/",
  ignorant: "/ˈɪɡnərənt/",
  image: "/ˈɪmɪdʒ/",
  injure: "/ˈɪndʒə/",
  innocent: "/ˈɪnəsənt/",
  inspect: "/ɪnˈspekt/",
  invade: "/ɪnˈveɪd/",
  jealous: "/ˈdʒeləs/",
  kettle: "/ˈketl/",
  leak: "/liːk/",
  lean: "/liːn/",
  liver: "/ˈlɪvə/",
  mechanic: "/məˈkænɪk/",
  mercy: "/ˈmɜːsi/",
  minute: "/maɪˈnjuːt/",
  mislead: "/ˌmɪsˈliːd/",
  mode: "/məʊd/",
  mood: "/muːd/",
  namely: "/ˈneɪmli/",
  nerve: "/nɜːv/",
  nevertheless: "/ˌnevəðəˈles/",
  opera: "/ˈɒprə/",
  parliament: "/ˈpɑːləmənt/",
  pill: "/pɪl/",
  pioneer: "/ˌpaɪəˈnɪə/",
  poison: "/ˈpɔɪzn/",
  pollute: "/pəˈluːt/",
  postpone: "/pəʊstˈpəʊn/",
  pound: "/paʊnd/",
  pour: "/pɔː/",
  proceed: "/prəˈsiːd/",
  profile: "/ˈprəʊfaɪl/",
  protect: "/prəˈtekt/",
  pump: "/pʌmp/",
  raw: "/rɔː/",
  reasonable: "/ˈriːznəbl/",
  relax: "/rɪˈlæks/",
  remark: "/rɪˈmɑːk/",
  renew: "/rɪˈnjuː/",
  rent: "/rent/",
  rescue: "/ˈreskjuː/",
  resemble: "/rɪˈzembl/",
  respect: "/rɪˈspekt/",
  rid: "/rɪd/",
  roar: "/rɔː/",
  royal: "/ˈrɔɪəl/",
  rub: "/rʌb/",
  scarcely: "/ˈskeəsli/",
  scholar: "/ˈskɒlə/",
  seal: "/siːl/",
  setting: "/ˈsetɪŋ/",
  shave: "/ʃeɪv/",
  sincere: "/sɪnˈsɪə/",
  smooth: "/smuːð/",
  sow: "/səʊ/",
  spare: "/speə/",
  special: "/ˈspeʃl/",
  specify: "/ˈspesɪfaɪ/",
  spin: "/spɪn/",
  spit: "/spɪt/",
  spray: "/spreɪ/",
  staff: "/stɑːf/",
  static: "/ˈstætɪk/",
  stick: "/stɪk/",
  straight: "/streɪt/",
  straw: "/strɔː/",
  style: "/staɪl/",
  suggestion: "/səˈdʒestʃən/",
  suppose: "/səˈpəʊz/",
  surround: "/səˈraʊnd/",
  swallow: "/ˈswɒləʊ/",
  swift: "/swɪft/",
  textile: "/ˈtekstaɪl/",
  thereby: "/ˌðeəˈbaɪ/",
  thread: "/θred/",
  throw: "/θrəʊ/",
  thumb: "/θʌm/",
  thunder: "/ˈθʌndə/",
  tight: "/taɪt/",
  timber: "/ˈtɪmbə/",
  toast: "/təʊst/",
  torch: "/tɔːtʃ/",
  transparent: "/trænsˈpærənt/",
  tremble: "/ˈtrembl/",
  triangle: "/ˈtraɪæŋɡl/",
  trumpet: "/ˈtrʌmpɪt/",
  type: "/taɪp/",
  undergraduate: "/ˌʌndəˈɡrædʒuət/",
  uniform: "/ˈjuːnɪfɔːm/",
  universal: "/ˌjuːnɪˈvɜːsl/",
  unknown: "/ʌnˈnəʊn/",
  upper: "/ˈʌpə/",
  upset: "/ʌpˈset/",
  vapor: "/ˈveɪpə/",
  wander: "/ˈwɒndə/",
  warmth: "/wɔːmθ/",
  waterproof: "/ˈwɔːtəpruːf/",
  weed: "/wiːd/",
  wipe: "/waɪp/",
  wool: "/wʊl/",
};

function readLines(file) {
  return fs.readFileSync(path.resolve(file), "utf8").split(/\r?\n/).filter(Boolean);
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
  const rawType = normalizePos(trans?.pos) || normalizePos(item?.content?.word?.content?.syno?.synos?.[0]?.pos) || "名词";
  const meaning = cleanMeaning(trans?.tranCn || "", rawType);
  const phonetic = normalizePhone(item?.content?.word?.content?.ukphone || item?.content?.word?.content?.usphone || item?.content?.word?.content?.phone);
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

async function main() {
  const wordFile = fs.readdirSync(path.resolve("word")).find((name) => /CET6/i.test(name));
  const words = fs.readFileSync(path.resolve("word", wordFile), "utf8")
    .split(/\r?\n/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const maps = SOURCE_FILES.map(readSourceMap);
  const output = [];

  for (const word of words) {
    const sourceItem = maps.map((map) => map.get(word)).find(Boolean);
    if (sourceItem) {
      output.push(buildSourceEntry(word, sourceItem));
      continue;
    }
    output.push(await buildFallbackEntry(word));
  }

  const target = path.resolve("scripts", "deck-sources", "cet6.js");
  fs.writeFileSync(target, `module.exports = ${JSON.stringify(output, null, 2)};\n`, "utf8");
  console.log(JSON.stringify({ count: output.length, target }, null, 2));
  console.log(JSON.stringify(output.slice(0, 12), null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
