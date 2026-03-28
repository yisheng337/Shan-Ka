const fs = require("fs");
const path = require("path");

const IELTS_WORDS = require("./deck-sources/ielts");
const CET4_WORDS = require("./deck-sources/cet4");
const CET6_WORDS = require("./deck-sources/cet6");
const GAOKAO_WORDS = require("./deck-sources/gaokao");
const ZHONGKAO_WORDS = require("./deck-sources/zhongkao");

const OUTPUT_DIR = path.join(__dirname, "cloudbase-export", "official-decks");

const OFFICIAL_DECKS = [
  {
    deckId: "ielts",
    label: "雅思",
    title: "雅思高频题库",
    description: "雅思高频核心词，适合系统学习与短周期复习。",
    badge: "云端",
    cards: IELTS_WORDS
  },
  {
    deckId: "cet4",
    label: "四级",
    title: "四级高频题库",
    description: "四级高频核心词，适合基础巩固与阶段冲刺。",
    badge: "云端",
    cards: CET4_WORDS
  },
  {
    deckId: "cet6",
    label: "六级",
    title: "六级高频题库",
    description: "六级高频核心词，适合集中冲刺。",
    badge: "云端",
    cards: CET6_WORDS
  },
  {
    deckId: "gaokao",
    label: "高考",
    title: "高考核心词库",
    description: "高考核心词库，适合阅读与基础写作训练。",
    badge: "云端",
    cards: GAOKAO_WORDS
  },
  {
    deckId: "zhongkao",
    label: "中考",
    title: "中考核心词库",
    description: "中考核心词库，适合基础巩固与考前复习。",
    badge: "云端",
    cards: ZHONGKAO_WORDS
  }
];

function ensureDirectory(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function buildCloudDeckDoc(deck) {
  const cards = Array.isArray(deck.cards)
    ? deck.cards.map((card) => ({
        word: card.word,
        phonetic: card.phonetic,
        type: card.type,
        meaning: card.meaning,
        example: card.example,
        collocation: card.collocation,
        mnemonic: card.mnemonic
      }))
    : [];

  return {
    deckId: deck.deckId,
    label: deck.label,
    title: deck.title,
    description: deck.description,
    badge: deck.badge,
    available: cards.length > 0,
    cards
  };
}

function main() {
  ensureDirectory(OUTPUT_DIR);

  const manifest = OFFICIAL_DECKS.map((deck) => {
    const doc = buildCloudDeckDoc(deck);
    const outputPath = path.join(OUTPUT_DIR, `${deck.deckId}.json`);

    fs.writeFileSync(outputPath, `${JSON.stringify(doc, null, 2)}\n`, "utf8");

    return {
      deckId: deck.deckId,
      title: deck.title,
      cardCount: Array.isArray(deck.cards) ? deck.cards.length : 0,
      file: outputPath
    };
  });

  fs.writeFileSync(
    path.join(OUTPUT_DIR, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8"
  );

  console.log(`Exported ${manifest.length} official decks to ${OUTPUT_DIR}`);
  manifest.forEach((item) => {
    console.log(`${item.deckId}: ${item.cardCount} cards`);
  });
}

main();
