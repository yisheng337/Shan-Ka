const { resolveMonsterPresentation } = require("./monster-visuals");

const CUSTOM_DECKS_KEY = "ielts_flashcards_custom_decks";
const CLOUD_DECKS_KEY = "ielts_flashcards_cloud_decks";
const DEFAULT_FRONT_HINT = "点击词卡先看释义，再判断自己是否真的认识这个词。";

const OFFICIAL_ENGLISH_DECK_SOURCES = [
  {
    id: "ielts",
    label: "雅思",
    title: "雅思高频题库",
    description: "500 个雅思高频核心词，适合系统学习与短周期复习。",
    badge: "已开放",
    cardCount: 500,
    available: true
  },
  {
    id: "cet4",
    label: "四级",
    title: "四级高频题库",
    description: "500 个四级高频核心词，适合系统学习与考前集中复习。",
    badge: "已开放",
    cardCount: 500,
    available: true
  },
  {
    id: "cet6",
    label: "六级",
    title: "六级高频题库",
    description: "500 个六级高频核心词，适合系统学习与考前集中复习。",
    badge: "已开放",
    cardCount: 500,
    available: true
  },
  {
    id: "gaokao",
    label: "高考",
    title: "高考核心词库",
    description: "500 个高考核心词，适合分阶段学习与考前冲刺复习。",
    badge: "已开放",
    cardCount: 500,
    available: true
  },
  {
    id: "zhongkao",
    label: "中考",
    title: "中考核心词库",
    description: "500 个中考核心词，适合打牢基础与日常循环复习。",
    badge: "已开放",
    cardCount: 500,
    available: true
  }
];

function normalizeCard(card, index) {
  const word = String(card.word || "").trim();
  const monsterPresentation = resolveMonsterPresentation({
    type: card.type,
    level: 1,
    monsterIconKey: card.monsterIconKey,
    seed: `${word}-${index}`
  });

  return {
    word,
    phonetic: String(card.phonetic || "").trim() || "/-/",
    meaning: String(card.meaning || "").trim(),
    type: String(card.type || "").trim() || "词汇",
    example: String(card.example || "").trim() || `Use "${word}" in a sentence you want to remember.`,
    collocation: String(card.collocation || "").trim() || `${word} practice`,
    mnemonic: String(card.mnemonic || "").trim() || `把 ${word} 放进你最熟悉的场景里，反复回想它的意思。`,
    monsterType: monsterPresentation.type,
    monsterIconKey: monsterPresentation.iconKey,
    monsterAsset: monsterPresentation.assetPath,
    monsterEmoji: monsterPresentation.monsterEmoji
  };
}

function buildDeckMetadata(config, category) {
  const cardCount = Number(config.cardCount) || 0;

  return {
    id: String(config.id || "").trim(),
    label: String(config.label || "").trim(),
    title: String(config.title || "").trim(),
    description: String(config.description || "").trim(),
    badge: String(config.badge || "").trim(),
    available: cardCount > 0 && config.available !== false,
    category,
    cardCount,
    frontHint: String(config.frontHint || DEFAULT_FRONT_HINT).trim(),
    createdAt: config.createdAt || Date.now(),
    updatedAt: config.updatedAt || Date.now()
  };
}

function buildDeckRuntime(config, category) {
  const cards = Array.isArray(config.words)
    ? config.words.map(normalizeCard)
    : Array.isArray(config.cards)
      ? config.cards.map(normalizeCard)
      : [];

  return Object.assign({}, buildDeckMetadata(Object.assign({}, config, {
    cardCount: cards.length || config.cardCount || 0
  }), category), {
    cards
  });
}

const OFFICIAL_ENGLISH_DECKS = OFFICIAL_ENGLISH_DECK_SOURCES.map((source) =>
  buildDeckMetadata(source, "official")
);

function getOfficialDeckIds() {
  return OFFICIAL_ENGLISH_DECKS.map((deck) => deck.id);
}

function readCustomDecks() {
  const decks = wx.getStorageSync(CUSTOM_DECKS_KEY);

  if (!Array.isArray(decks)) {
    return [];
  }

  return decks.map((deck) =>
    buildDeckRuntime(
      {
        id: deck.id,
        label: "私人题库",
        title: deck.title,
        description: deck.description || "你手动创建的私人词卡题库。",
        badge: "我的题库",
        frontHint: DEFAULT_FRONT_HINT,
        createdAt: deck.createdAt,
        updatedAt: deck.updatedAt,
        cards: deck.cards,
        available: true
      },
      "custom"
    )
  );
}

function readCloudDecks() {
  const decks = wx.getStorageSync(CLOUD_DECKS_KEY);

  if (!Array.isArray(decks)) {
    return [];
  }

  return decks.map((deck) =>
    buildDeckRuntime(
      {
        id: deck.id,
        label: deck.label || "云端题库",
        title: deck.title,
        description: deck.description || "通过 CloudBase 后台导入的题库。",
        badge: deck.badge || "云端",
        frontHint: deck.frontHint || DEFAULT_FRONT_HINT,
        createdAt: deck.createdAt,
        updatedAt: deck.updatedAt,
        cards: deck.cards,
        available: deck.available !== false,
        cardCount: Array.isArray(deck.cards) ? deck.cards.length : deck.cardCount
      },
      "cloud"
    )
  );
}

function saveCustomDecks(decks) {
  wx.setStorageSync(CUSTOM_DECKS_KEY, decks);
}

function saveCloudDecks(decks) {
  const rawDecks = Array.isArray(decks)
    ? decks.map((deck) => ({
        id: deck.id,
        label: deck.label,
        title: deck.title,
        description: deck.description,
        badge: deck.badge,
        frontHint: deck.frontHint,
        available: deck.available !== false,
        createdAt: deck.createdAt,
        updatedAt: deck.updatedAt,
        cardCount: Array.isArray(deck.cards) ? deck.cards.length : Number(deck.cardCount) || 0,
        cards: deck.cards
      }))
    : [];

  wx.setStorageSync(CLOUD_DECKS_KEY, rawDecks);
  return rawDecks;
}

function buildCustomDeckId() {
  return `custom_${Date.now()}`;
}

function upsertCustomDeck(deck) {
  const decks = readCustomDecks();
  const cards = Array.isArray(deck.cards) ? deck.cards.map(normalizeCard) : [];
  const nextDeck = {
    id: deck.id || buildCustomDeckId(),
    title: String(deck.title || "").trim(),
    description: String(deck.description || "").trim(),
    createdAt: deck.createdAt || Date.now(),
    updatedAt: Date.now(),
    cards
  };
  const existingIndex = decks.findIndex((item) => item.id === nextDeck.id);
  const rawDecks = decks.map((item) => ({
    id: item.id,
    title: item.title,
    description: item.description,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    cards: item.cards
  }));

  if (existingIndex >= 0) {
    rawDecks[existingIndex] = nextDeck;
  } else {
    rawDecks.unshift(nextDeck);
  }

  saveCustomDecks(rawDecks);
  return nextDeck.id;
}

function getCustomDeckById(deckId) {
  const decks = readCustomDecks();
  return decks.find((deck) => deck.id === deckId) || null;
}

function getCloudDeckById(deckId) {
  const decks = readCloudDecks();
  return decks.find((deck) => deck.id === deckId) || null;
}

function getOfficialDecksForDisplay() {
  return OFFICIAL_ENGLISH_DECKS.map((localDeck) => {
    const cloudDeck = getCloudDeckById(localDeck.id);

    if (!cloudDeck) {
      return localDeck;
    }

    return Object.assign({}, localDeck, {
      label: cloudDeck.label || localDeck.label,
      title: cloudDeck.title || localDeck.title,
      description: cloudDeck.description || localDeck.description,
      badge: cloudDeck.badge || localDeck.badge,
      frontHint: cloudDeck.frontHint || localDeck.frontHint,
      available: cloudDeck.available !== false && localDeck.available !== false,
      cardCount: cloudDeck.cardCount || localDeck.cardCount,
      createdAt: cloudDeck.createdAt || localDeck.createdAt,
      updatedAt: cloudDeck.updatedAt || localDeck.updatedAt,
      id: localDeck.id,
      category: "official"
    });
  });
}

function getStandaloneCloudDecks() {
  const officialDeckIds = getOfficialDeckIds();
  return readCloudDecks().filter((deck) => officialDeckIds.indexOf(deck.id) < 0);
}

function getAllDecks() {
  return getOfficialDecksForDisplay()
    .filter((deck) => deck.available)
    .concat(getStandaloneCloudDecks())
    .concat(readCustomDecks());
}

function getDeckById(deckId) {
  return getCloudDeckById(deckId)
    || getCustomDeckById(deckId)
    || OFFICIAL_ENGLISH_DECKS.find((deck) => deck.id === deckId)
    || null;
}

module.exports = {
  CUSTOM_DECKS_KEY,
  CLOUD_DECKS_KEY,
  DEFAULT_FRONT_HINT,
  OFFICIAL_ENGLISH_DECK_SOURCES,
  OFFICIAL_ENGLISH_DECKS,
  getAllDecks,
  getOfficialDecksForDisplay,
  getStandaloneCloudDecks,
  readCloudDecks,
  readCustomDecks,
  saveCloudDecks,
  upsertCustomDeck,
  getCloudDeckById,
  getDeckById,
  getCustomDeckById
};
