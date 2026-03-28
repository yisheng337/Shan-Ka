const { CLOUDBASE_FUNCTIONS } = require("./config");
const { buildWordStateKey } = require("./progress-doc-map");
const { noteCloudSyncSuccess, touchLocalMutation } = require("./progress-sync-meta");
const {
  getLocalProgressUpdatedAt,
  getLocalSnapshot,
  getSyncableWordStates,
  hasMeaningfulLocalProgress
} = require("./progress-local-snapshot");
const { applyCloudSnapshotToLocal, fetchCloudSnapshot } = require("./progress-restore");
const { upsertUserConfigDoc } = require("./progress-user-config-sync");
const { isCloudbaseEnabled, initCloudbase, callCloudFunction } = require("./client");
const { getCurrentOpenid } = require("./progress-cloud-store");

let bootstrapPromise = null;
let taskQueue = Promise.resolve();

function enqueueCloudTask(taskRunner) {
  if (!isCloudbaseEnabled()) {
    return Promise.resolve(false);
  }

  taskQueue = taskQueue
    .catch(() => null)
    .then(() => taskRunner())
    .catch((error) => {
      console.warn("cloud-progress-sync", error);
      return false;
    });

  return taskQueue;
}

async function pushFullSnapshot() {
  const openid = getCurrentOpenid();
  if (!isCloudbaseEnabled() || !openid) {
    return false;
  }

  initCloudbase();
  const snapshot = getLocalSnapshot();
  const updatedAt = Date.now();

  try {
    await upsertUserConfigDoc({
      openid,
      snapshot,
      updatedAt
    });
  } catch (error) {
    console.warn("cloud-user-config-sync", error);
  }

  const response = await callCloudFunction(CLOUDBASE_FUNCTIONS.syncProgress, {
    action: "full",
    updatedAt,
    wordStates: getSyncableWordStates(snapshot.wordStates),
    dailyHistory: Object.keys(snapshot.dailyHistory || {})
      .map((historyKey) => snapshot.dailyHistory[historyKey])
      .filter(Boolean)
  });
  const result = response && response.result;

  if (!result || result.success !== true) {
    throw new Error((result && result.message) || "sync-progress-failed");
  }

  noteCloudSyncSuccess(updatedAt);
  return true;
}

async function pushConfigSnapshot() {
  const openid = getCurrentOpenid();
  if (!isCloudbaseEnabled() || !openid) {
    return false;
  }

  initCloudbase();
  const updatedAt = Date.now();
  await upsertUserConfigDoc({
    openid,
    snapshot: getLocalSnapshot(),
    updatedAt
  });
  noteCloudSyncSuccess(updatedAt);
  return true;
}

async function pushDeckState(deckId) {
  const openid = getCurrentOpenid();
  if (!isCloudbaseEnabled() || !openid || !deckId) {
    return false;
  }

  initCloudbase();
  const snapshot = getLocalSnapshot();
  const updatedAt = Date.now();

  try {
    await upsertUserConfigDoc({
      openid,
      snapshot,
      updatedAt
    });
  } catch (error) {
    console.warn("cloud-user-config-sync", error);
  }

  const response = await callCloudFunction(CLOUDBASE_FUNCTIONS.syncProgress, {
    action: "deck",
    deckId,
    updatedAt,
    wordStates: getSyncableWordStates(snapshot.wordStates).filter((item) => item.deckId === deckId),
    dailyHistory: Object.keys(snapshot.dailyHistory || {})
      .map((historyKey) => snapshot.dailyHistory[historyKey])
      .filter((record) => record && record.deckId === deckId)
  });
  const result = response && response.result;

  if (!result || result.success !== true) {
    throw new Error((result && result.message) || "sync-progress-failed");
  }

  noteCloudSyncSuccess(updatedAt);
  return true;
}

async function pushWordState(deckId, wordId) {
  const openid = getCurrentOpenid();
  if (!isCloudbaseEnabled() || !openid || !deckId || !wordId) {
    return false;
  }

  initCloudbase();
  const snapshot = getLocalSnapshot();
  const updatedAt = Date.now();
  const state = snapshot.wordStates[buildWordStateKey(deckId, wordId)] || null;
  const todayPrefix = `${deckId}__`;

  try {
    await upsertUserConfigDoc({
      openid,
      snapshot,
      updatedAt
    });
  } catch (error) {
    console.warn("cloud-user-config-sync", error);
  }

  const response = await callCloudFunction(CLOUDBASE_FUNCTIONS.syncProgress, {
    action: "word",
    deckId,
    wordId,
    updatedAt,
    state,
    dailyHistory: Object.keys(snapshot.dailyHistory || {})
      .filter((historyKey) => historyKey.indexOf(todayPrefix) === 0)
      .map((historyKey) => snapshot.dailyHistory[historyKey])
      .filter(Boolean)
  });
  const result = response && response.result;

  if (!result || result.success !== true) {
    throw new Error((result && result.message) || "sync-progress-failed");
  }

  noteCloudSyncSuccess(updatedAt);
  return true;
}

async function deleteDeckProgressFromCloud(deckId) {
  const openid = getCurrentOpenid();
  if (!isCloudbaseEnabled() || !openid || !deckId) {
    return false;
  }

  initCloudbase();
  await callCloudFunction(CLOUDBASE_FUNCTIONS.syncProgress, {
    action: "deleteDeck",
    deckId
  });

  try {
    await upsertUserConfigDoc({
      openid,
      snapshot: getLocalSnapshot(),
      updatedAt: Date.now()
    });
  } catch (error) {
    console.warn("cloud-user-config-sync", error);
  }

  noteCloudSyncSuccess(Date.now());
  return true;
}

function queueFullSnapshotSync() {
  return enqueueCloudTask(pushFullSnapshot);
}

function queueConfigSync() {
  return enqueueCloudTask(pushConfigSnapshot);
}

function queueDeckSync(deckId) {
  return enqueueCloudTask(() => pushDeckState(deckId));
}

function queueWordStateSync(deckId, wordId) {
  return enqueueCloudTask(() => pushWordState(deckId, wordId));
}

function queueDeckDeletion(deckId) {
  return enqueueCloudTask(() => deleteDeckProgressFromCloud(deckId));
}

function bootstrapCloudProgress() {
  if (!isCloudbaseEnabled()) {
    return Promise.resolve(false);
  }

  if (bootstrapPromise) {
    return bootstrapPromise;
  }

  bootstrapPromise = enqueueCloudTask(async () => {
    initCloudbase();
    const cloudSnapshot = await fetchCloudSnapshot();
    const localSnapshot = getLocalSnapshot();
    const hasLocal = hasMeaningfulLocalProgress(localSnapshot);
    const hasCloud =
      !!cloudSnapshot.userConfigDoc ||
      (cloudSnapshot.wordProgressDocs && cloudSnapshot.wordProgressDocs.length > 0) ||
      (cloudSnapshot.dailyHistoryDocs && cloudSnapshot.dailyHistoryDocs.length > 0);

    if (!hasCloud) {
      if (hasLocal) {
        await pushFullSnapshot();
      }
      return true;
    }

    if (!hasLocal) {
      applyCloudSnapshotToLocal(cloudSnapshot);
      return true;
    }

    const cloudUpdatedAt = Number(cloudSnapshot.userConfigDoc && cloudSnapshot.userConfigDoc.updatedAt) || 0;
    const localUpdatedAt = getLocalProgressUpdatedAt(localSnapshot);

    if (cloudUpdatedAt > localUpdatedAt) {
      applyCloudSnapshotToLocal(cloudSnapshot);
      return true;
    }

    if (localUpdatedAt === cloudUpdatedAt) {
      return true;
    }

    await pushFullSnapshot();
    return true;
  });

  return bootstrapPromise;
}

module.exports = {
  bootstrapCloudProgress,
  touchLocalMutation,
  queueConfigSync,
  queueDeckSync,
  queueWordStateSync,
  queueDeckDeletion,
  queueFullSnapshotSync
};
