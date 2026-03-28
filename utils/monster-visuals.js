const LEVEL_KEY_MAP = {
  0: "lv0",
  1: "lv1",
  2: "lv2",
  3: "lv3",
  4: "lvmax",
  max: "lvmax"
};

const { getRemoteMonsterAssetPath } = require("./cloudbase/monster-assets");

const NORMALIZED_TYPES = {
  power: true,
  magic: true,
  speed: true,
  guard: true,
  balanced: true
};

const MONSTER_VISUALS = {
  power: {
    family: "horn-beast",
    palette: "ember",
    emojis: {
      lv0: "\uD83E\uDD5A",
      lv1: "\uD83D\uDC17",
      lv2: "\uD83D\uDC02",
      lv3: "\uD83E\uDDAC",
      lvmax: "\uD83D\uDC09"
    }
  },
  magic: {
    family: "arcane-sprite",
    palette: "violet",
    emojis: {
      lv0: "\uD83E\uDD5A",
      lv1: "\uD83E\uDD84",
      lv2: "\uD83E\uDD89",
      lv3: "\uD83E\uDD9A",
      lvmax: "\uD83E\uDD89"
    }
  },
  speed: {
    family: "swift-runner",
    palette: "cyan",
    emojis: {
      lv0: "\uD83E\uDD5A",
      lv1: "\uD83D\uDC07",
      lv2: "\uD83E\uDD8A",
      lv3: "\uD83D\uDC06",
      lvmax: "\u26A1"
    }
  },
  guard: {
    family: "shell-warden",
    palette: "sage",
    emojis: {
      lv0: "\uD83E\uDD5A",
      lv1: "\uD83D\uDC22",
      lv2: "\uD83E\uDD8F",
      lv3: "\uD83E\uDEE1",
      lvmax: "\uD83C\uDFDB"
    }
  },
  balanced: {
    family: "core-morph",
    palette: "mist",
    emojis: {
      lv0: "\uD83E\uDD5A",
      lv1: "\uD83D\uDC3E",
      lv2: "\uD83D\uDC7E",
      lv3: "\uD83E\uDD89",
      lvmax: "\uD83D\uDC51"
    }
  }
};

const TYPE_RULES = [
  { pattern: /(verb|^v\.?$|vt\.?|vi\.?)/i, type: "power" },
  { pattern: /(adjective|^adj\.?$)/i, type: "magic" },
  { pattern: /(adverb|^adv\.?$)/i, type: "speed" },
  { pattern: /(noun|^n\.?$)/i, type: "guard" },
  { pattern: /动词/, type: "power" },
  { pattern: /形容词/, type: "magic" },
  { pattern: /副词/, type: "speed" },
  { pattern: /名词/, type: "guard" }
];

function normalizeMonsterType(type) {
  const normalized = String(type || "").trim().toLowerCase();

  if (!normalized) {
    return "balanced";
  }

  if (NORMALIZED_TYPES[normalized]) {
    return normalized;
  }

  const matched = TYPE_RULES.find((rule) => rule.pattern.test(normalized));
  return matched ? matched.type : "balanced";
}

function normalizeLevel(level) {
  if (String(level).toLowerCase() === "max") {
    return 4;
  }

  const parsed = Number(level);
  if (Number.isNaN(parsed)) {
    return 0;
  }

  return Math.max(0, Math.min(4, parsed));
}

function buildMonsterIconKey(type, level) {
  const normalizedType = normalizeMonsterType(type);
  const levelKey = LEVEL_KEY_MAP[normalizeLevel(level)] || LEVEL_KEY_MAP[0];
  return `${normalizedType}-${levelKey}`;
}

function getMonsterAssetPath(iconKey) {
  return getRemoteMonsterAssetPath(String(iconKey || "").trim());
}

function hashSeed(seed) {
  const text = String(seed || "monster");
  let total = 0;

  for (let index = 0; index < text.length; index += 1) {
    total = (total + text.charCodeAt(index) * (index + 3)) % 9973;
  }

  return total;
}

function getFallbackMonsterEmoji(type, level, seed) {
  const normalizedType = normalizeMonsterType(type);
  const visual = MONSTER_VISUALS[normalizedType] || MONSTER_VISUALS.balanced;
  const levelKey = LEVEL_KEY_MAP[normalizeLevel(level)] || LEVEL_KEY_MAP[0];
  const emoji = visual.emojis[levelKey];

  if (emoji) {
    return emoji;
  }

  const pool = Object.keys(visual.emojis)
    .map((key) => visual.emojis[key])
    .filter(Boolean);

  if (!pool.length) {
    return MONSTER_VISUALS.balanced.emojis.lv1;
  }

  return pool[hashSeed(seed) % pool.length];
}

function resolveMonsterPresentation(input) {
  const normalizedType = normalizeMonsterType(input && input.type);
  const level = normalizeLevel(input && input.level);
  const iconKey = buildMonsterIconKey(normalizedType, level);

  return {
    type: normalizedType,
    level,
    iconKey,
    assetPath: getMonsterAssetPath(iconKey),
    monsterEmoji: getFallbackMonsterEmoji(normalizedType, level, input && input.seed),
    family: (MONSTER_VISUALS[normalizedType] || MONSTER_VISUALS.balanced).family,
    palette: (MONSTER_VISUALS[normalizedType] || MONSTER_VISUALS.balanced).palette
  };
}

module.exports = {
  MONSTER_VISUALS,
  normalizeMonsterType,
  buildMonsterIconKey,
  getMonsterAssetPath,
  getFallbackMonsterEmoji,
  resolveMonsterPresentation
};
