const cloud = require("wx-server-sdk");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

function getWordProgressCollection() {
  return db.collection("word_progress");
}

function getDailyHistoryCollection() {
  return db.collection("daily_history");
}

function dedupeDocsById(docs) {
  const map = {};
  (docs || []).forEach((item) => {
    if (item && item._id) {
      map[item._id] = item;
    }
  });
  return Object.keys(map).map((id) => map[id]);
}

async function queryDocsByField(collection, fieldName, value, extra) {
  if (!value) {
    return [];
  }

  const response = await collection
    .where(Object.assign({}, extra || {}, { [fieldName]: value }))
    .limit(100)
    .get();

  return (response && response.data) || [];
}

async function findDocsByCurrentUser(collection, openid, extra) {
  const docsByUserId = await queryDocsByField(collection, "userId", openid, extra);
  const docsByOpenid = await queryDocsByField(collection, "_openid", openid, extra);
  return dedupeDocsById(docsByUserId.concat(docsByOpenid));
}

function buildWordStateKey(deckId, wordId) {
  return `${deckId}::${wordId}`;
}

function buildHistoryKey(deckId, date) {
  return `${deckId}__${date}`;
}

function toWordProgressDoc(openid, state, updatedAt) {
  const source = state && typeof state === "object" ? state : {};
  const monster = source.monster && typeof source.monster === "object" ? source.monster : {};
  const srs = source.srs && typeof source.srs === "object" ? source.srs : {};

  return {
    userId: openid,
    deckId: source.deckId,
    wordId: source.id,
    status: Number(source.status) || 0,
    word: source.word || "",
    phonetic: source.phonetic || "",
    meaning: source.meaning || "",
    type: source.type || "",
    example: source.example || "",
    collocation: source.collocation || "",
    mnemonic: source.mnemonic || "",
    monsterEmoji: source.monsterEmoji || monster.monsterEmoji || "",
    monsterIconKey: source.monsterIconKey || monster.monsterIconKey || "",
    monsterAsset: source.monsterAsset || monster.monsterAsset || "",
    monster: {
      level: Number(monster.level) || 0,
      type: monster.type || "balanced",
      form: monster.form || "egg"
    },
    srs: {
      interval: Number(srs.interval) || 0,
      nextReviewTime: Number(srs.nextReviewTime) || 0
    },
    waveBucket: source.waveBucket || "",
    wrongCount: Number(source.wrongCount) || 0,
    mistakeActive: !!source.mistakeActive,
    repeatToday: !!source.repeatToday,
    repeatOrder: Number(source.repeatOrder) || 0,
    hatchedDate: source.hatchedDate || "",
    lastReviewResult: source.lastReviewResult || "",
    lastReviewTime: Number(source.lastReviewTime) || 0,
    masteredAt: Number(source.masteredAt) || 0,
    firstSeenAt: Number(source.firstSeenAt) || 0,
    lastSeenAt: Number(source.lastSeenAt) || 0,
    localKey: buildWordStateKey(source.deckId, source.id),
    updatedAt: Number(updatedAt) || Date.now()
  };
}

function toDailyHistoryDoc(openid, record, updatedAt) {
  const source = record && typeof record === "object" ? record : {};
  return {
    userId: openid,
    deckId: source.deckId,
    date: source.date,
    learnedCount: Number(source.learnedCount) || 0,
    mainLearnedCount: Number(source.mainLearnedCount) || 0,
    extraLearnedCount: Number(source.extraLearnedCount) || 0,
    wrongCount: Number(source.wrongCount) || 0,
    reviewWaveCount: Number(source.reviewWaveCount) || 0,
    localKey: buildHistoryKey(source.deckId, source.date),
    updatedAt: Number(updatedAt) || Date.now()
  };
}

async function upsertWordProgress(openid, state, updatedAt) {
  if (!state || !state.deckId || !state.id) {
    return null;
  }

  const collection = getWordProgressCollection();
  const docs = await findDocsByCurrentUser(collection, openid, {
    deckId: state.deckId,
    wordId: state.id
  });
  const nextDoc = toWordProgressDoc(openid, state, updatedAt);
  const primary = docs[0];

  if (primary && primary._id) {
    await collection.doc(primary._id).set({ data: nextDoc });
    for (let index = 1; index < docs.length; index += 1) {
      if (docs[index] && docs[index]._id) {
        await collection.doc(docs[index]._id).remove();
      }
    }
    return primary._id;
  }

  const response = await collection.add({ data: nextDoc });
  return response && response._id;
}

async function upsertDailyHistory(openid, record, updatedAt) {
  if (!record || !record.deckId || !record.date) {
    return null;
  }

  const collection = getDailyHistoryCollection();
  const docs = await findDocsByCurrentUser(collection, openid, {
    deckId: record.deckId,
    date: record.date
  });
  const nextDoc = toDailyHistoryDoc(openid, record, updatedAt);
  const primary = docs[0];

  if (primary && primary._id) {
    await collection.doc(primary._id).set({ data: nextDoc });
    for (let index = 1; index < docs.length; index += 1) {
      if (docs[index] && docs[index]._id) {
        await collection.doc(docs[index]._id).remove();
      }
    }
    return primary._id;
  }

  const response = await collection.add({ data: nextDoc });
  return response && response._id;
}

async function syncFull(openid, event) {
  const updatedAt = Number(event && event.updatedAt) || Date.now();
  const wordStates = Array.isArray(event && event.wordStates) ? event.wordStates : [];
  const dailyHistory = Array.isArray(event && event.dailyHistory) ? event.dailyHistory : [];
  const remoteWordDocs = await findDocsByCurrentUser(getWordProgressCollection(), openid);
  const remoteHistoryDocs = await findDocsByCurrentUser(getDailyHistoryCollection(), openid);
  const nextWordKeys = {};
  const nextHistoryKeys = {};

  for (const state of wordStates) {
    if (!state || !state.deckId || !state.id) {
      continue;
    }
    nextWordKeys[buildWordStateKey(state.deckId, state.id)] = true;
    await upsertWordProgress(openid, state, updatedAt);
  }

  for (const record of dailyHistory) {
    if (!record || !record.deckId || !record.date) {
      continue;
    }
    nextHistoryKeys[buildHistoryKey(record.deckId, record.date)] = true;
    await upsertDailyHistory(openid, record, updatedAt);
  }

  for (const doc of remoteWordDocs) {
    const key = buildWordStateKey(doc.deckId, doc.wordId);
    if (!nextWordKeys[key] && doc && doc._id) {
      await getWordProgressCollection().doc(doc._id).remove();
    }
  }

  for (const doc of remoteHistoryDocs) {
    const key = buildHistoryKey(doc.deckId, doc.date);
    if (!nextHistoryKeys[key] && doc && doc._id) {
      await getDailyHistoryCollection().doc(doc._id).remove();
    }
  }
}

async function syncDeck(openid, event) {
  const deckId = String(event && event.deckId || "").trim();
  if (!deckId) {
    return;
  }

  const updatedAt = Number(event && event.updatedAt) || Date.now();
  const wordStates = Array.isArray(event && event.wordStates) ? event.wordStates : [];
  const dailyHistory = Array.isArray(event && event.dailyHistory) ? event.dailyHistory : [];
  const remoteWordDocs = await findDocsByCurrentUser(getWordProgressCollection(), openid, { deckId });
  const remoteHistoryDocs = await findDocsByCurrentUser(getDailyHistoryCollection(), openid, { deckId });
  const nextWordKeys = {};
  const nextHistoryKeys = {};

  for (const state of wordStates) {
    if (!state || state.deckId !== deckId || !state.id) {
      continue;
    }
    nextWordKeys[buildWordStateKey(state.deckId, state.id)] = true;
    await upsertWordProgress(openid, state, updatedAt);
  }

  for (const record of dailyHistory) {
    if (!record || record.deckId !== deckId || !record.date) {
      continue;
    }
    nextHistoryKeys[buildHistoryKey(record.deckId, record.date)] = true;
    await upsertDailyHistory(openid, record, updatedAt);
  }

  for (const doc of remoteWordDocs) {
    const key = buildWordStateKey(doc.deckId, doc.wordId);
    if (!nextWordKeys[key] && doc && doc._id) {
      await getWordProgressCollection().doc(doc._id).remove();
    }
  }

  for (const doc of remoteHistoryDocs) {
    const key = buildHistoryKey(doc.deckId, doc.date);
    if (!nextHistoryKeys[key] && doc && doc._id) {
      await getDailyHistoryCollection().doc(doc._id).remove();
    }
  }
}

async function syncWord(openid, event) {
  const updatedAt = Number(event && event.updatedAt) || Date.now();
  const state = event && event.state ? event.state : null;
  const dailyHistory = Array.isArray(event && event.dailyHistory) ? event.dailyHistory : [];

  if (state && state.deckId && state.id) {
    await upsertWordProgress(openid, state, updatedAt);
  }

  for (const record of dailyHistory) {
    await upsertDailyHistory(openid, record, updatedAt);
  }
}

async function deleteDeck(openid, event) {
  const deckId = String(event && event.deckId || "").trim();
  if (!deckId) {
    return;
  }

  const remoteWordDocs = await findDocsByCurrentUser(getWordProgressCollection(), openid, { deckId });
  const remoteHistoryDocs = await findDocsByCurrentUser(getDailyHistoryCollection(), openid, { deckId });

  for (const doc of remoteWordDocs) {
    if (doc && doc._id) {
      await getWordProgressCollection().doc(doc._id).remove();
    }
  }

  for (const doc of remoteHistoryDocs) {
    if (doc && doc._id) {
      await getDailyHistoryCollection().doc(doc._id).remove();
    }
  }
}

exports.main = async (event) => {
  const wxContext = cloud.getWXContext();
  const openid = String(wxContext.OPENID || "").trim();
  const action = String(event && event.action || "").trim();

  if (!openid) {
    return {
      success: false,
      message: "openid-missing"
    };
  }

  try {
    if (action === "full") {
      await syncFull(openid, event);
    } else if (action === "deck") {
      await syncDeck(openid, event);
    } else if (action === "word") {
      await syncWord(openid, event);
    } else if (action === "deleteDeck") {
      await deleteDeck(openid, event);
    } else {
      return {
        success: false,
        message: "unknown-action"
      };
    }

    return {
      success: true
    };
  } catch (error) {
    console.warn("sync-progress-failed", error);
    return {
      success: false,
      message: "sync-progress-failed"
    };
  }
};
