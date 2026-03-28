const CLOUDBASE_ENABLED = true;
const CLOUDBASE_ENV_ID = "card-learning-env-9eiw0k94d03584";

const CLOUDBASE_COLLECTIONS = {
  userConfig: "user_config",
  wordProgress: "word_progress",
  dailyHistory: "daily_history",
  reviewWaveLogs: "review_wave_logs",
  deckCatalog: "deck_catalog",
  inviteCodes: "invite_codes"
};

const MONSTER_BUCKET =
  "6361-card-learning-env-9eiw0k94d03584-1325547731";

function buildMonsterFileId(level, type) {
  return `cloud://${CLOUDBASE_ENV_ID}.${MONSTER_BUCKET}/monster-icons/${level}/${type}.png`;
}

const CLOUDBASE_MONSTER_ASSETS = {
  // 怪兽图已经迁到 CloudBase 云存储，当前优先走 fileId 模式。
  enabled: true,
  mode: "fileId",
  baseUrl: "",
  fileIds: {
    "power-lv0": buildMonsterFileId("lv0", "power"),
    "magic-lv0": buildMonsterFileId("lv0", "magic"),
    "speed-lv0": buildMonsterFileId("lv0", "speed"),
    "guard-lv0": buildMonsterFileId("lv0", "guard"),
    "balanced-lv0": buildMonsterFileId("lv0", "balanced"),
    "power-lv1": buildMonsterFileId("lv1", "power"),
    "magic-lv1": buildMonsterFileId("lv1", "magic"),
    "speed-lv1": buildMonsterFileId("lv1", "speed"),
    "guard-lv1": buildMonsterFileId("lv1", "guard"),
    "balanced-lv1": buildMonsterFileId("lv1", "balanced"),
    "power-lv2": buildMonsterFileId("lv2", "power"),
    "magic-lv2": buildMonsterFileId("lv2", "magic"),
    "speed-lv2": buildMonsterFileId("lv2", "speed"),
    "guard-lv2": buildMonsterFileId("lv2", "guard"),
    "balanced-lv2": buildMonsterFileId("lv2", "balanced"),
    "power-lv3": buildMonsterFileId("lv3", "power"),
    "magic-lv3": buildMonsterFileId("lv3", "magic"),
    "speed-lv3": buildMonsterFileId("lv3", "speed"),
    "guard-lv3": buildMonsterFileId("lv3", "guard"),
    "balanced-lv3": buildMonsterFileId("lv3", "balanced"),
    "power-lvmax": buildMonsterFileId("lvmax", "power"),
    "magic-lvmax": buildMonsterFileId("lvmax", "magic"),
    "speed-lvmax": buildMonsterFileId("lvmax", "speed"),
    "guard-lvmax": buildMonsterFileId("lvmax", "guard"),
    "balanced-lvmax": buildMonsterFileId("lvmax", "balanced")
  }
};

const CLOUDBASE_FUNCTIONS = {
  initDailyTask: "initDailyTask",
  processBattleWave: "processBattleWave",
  addExtraBatch: "addExtraBatch",
  activateInviteCode: "activateInviteCode",
  getCurrentUser: "getCurrentUser",
  syncUserConfig: "syncUserConfig",
  syncProgress: "syncProgress",
  getProgressSnapshot: "getProgressSnapshot"
};

module.exports = {
  CLOUDBASE_ENABLED,
  CLOUDBASE_ENV_ID,
  CLOUDBASE_COLLECTIONS,
  CLOUDBASE_FUNCTIONS,
  CLOUDBASE_MONSTER_ASSETS
};
