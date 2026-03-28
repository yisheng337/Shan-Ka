const WAVE_SIZE = 10;

function clampPlanSize(size) {
  const parsed = Number(size) || WAVE_SIZE;
  const snapped = Math.round(parsed / WAVE_SIZE) * WAVE_SIZE;
  return Math.max(WAVE_SIZE, Math.min(100, snapped || WAVE_SIZE));
}

function buildUserConfigDoc(input) {
  const source = input || {};
  const settings = source.settings || {};
  const currentPlan = source.currentPlan || null;
  const activation = source.activation || {};
  const auth = source.auth || {};

  return {
    userId: source.userId,
    activeDeckId: String(source.activeDeckId || "").trim(),
    defaultPlanSize: clampPlanSize(settings.defaultPlanSize),
    currentPlanId: currentPlan ? `${currentPlan.deckId}__${currentPlan.createdDate}` : "",
    isPlanActive: !!(currentPlan && currentPlan.status === "active"),
    activationStatus: activation.activationStatus === "activated" ? "activated" : "pending",
    inviteCode: String(activation.inviteCode || "").trim(),
    inviteCodeId: String(activation.inviteCodeId || "").trim(),
    activatedAt: Number(activation.activatedAt) || 0,
    loginStatus: auth.loginStatus === "ready" ? "ready" : "unknown",
    openid: String(auth.openid || "").trim(),
    unionid: String(auth.unionid || "").trim(),
    appid: String(auth.appid || "").trim(),
    lastLoginAt: Number(auth.lastLoginAt) || 0,
    waveSize: WAVE_SIZE,
    updatedAt: source.updatedAt || Date.now()
  };
}

function buildWordProgressDoc(input) {
  const state = input && input.state ? input.state : {};
  const monster = state.monster || {};
  const srs = state.srs || {};

  return {
    userId: input.userId,
    deckId: state.deckId,
    wordId: state.id,
    status: state.status,
    word: state.word,
    phonetic: state.phonetic,
    meaning: state.meaning,
    type: state.type,
    example: state.example,
    collocation: state.collocation,
    mnemonic: state.mnemonic,
    monsterEmoji: state.monsterEmoji || monster.monsterEmoji || "",
    monsterIconKey: state.monsterIconKey || monster.monsterIconKey || "",
    monsterAsset: state.monsterAsset || monster.monsterAsset || "",
    monster: {
      level: Number(monster.level) || 0,
      type: monster.type || "balanced",
      form: monster.form || "egg"
    },
    srs: {
      interval: Number(srs.interval) || 0,
      nextReviewTime: Number(srs.nextReviewTime) || 0
    },
    waveBucket: state.waveBucket || "",
    wrongCount: Number(state.wrongCount) || 0,
    mistakeActive: !!state.mistakeActive,
    repeatToday: !!state.repeatToday,
    repeatOrder: Number(state.repeatOrder) || 0,
    hatchedDate: state.hatchedDate || "",
    lastReviewResult: state.lastReviewResult || "",
    lastReviewTime: Number(state.lastReviewTime) || 0,
    masteredAt: Number(state.masteredAt) || 0,
    firstSeenAt: Number(state.firstSeenAt) || 0,
    lastSeenAt: Number(state.lastSeenAt) || 0,
    updatedAt: input.updatedAt || Date.now()
  };
}

function buildDailyHistoryDoc(input) {
  const record = input && input.record ? input.record : {};

  return {
    userId: input.userId,
    deckId: record.deckId,
    date: record.date,
    learnedCount: Number(record.learnedCount) || 0,
    mainLearnedCount: Number(record.mainLearnedCount) || 0,
    extraLearnedCount: Number(record.extraLearnedCount) || 0,
    wrongCount: Number(record.wrongCount) || 0,
    reviewWaveCount: Number(record.reviewWaveCount) || 0,
    updatedAt: input.updatedAt || Date.now()
  };
}

module.exports = {
  WAVE_SIZE,
  clampPlanSize,
  buildUserConfigDoc,
  buildWordProgressDoc,
  buildDailyHistoryDoc
};
