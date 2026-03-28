const SYNC_META_KEY = "monster_cloud_sync_meta_v1";

function readSyncMeta() {
  const stored = wx.getStorageSync(SYNC_META_KEY);
  return stored && typeof stored === "object"
    ? Object.assign({ lastLocalMutationAt: 0, lastCloudSyncAt: 0 }, stored)
    : { lastLocalMutationAt: 0, lastCloudSyncAt: 0 };
}

function saveSyncMeta(meta) {
  wx.setStorageSync(SYNC_META_KEY, meta);
  return meta;
}

function touchLocalMutation() {
  const meta = readSyncMeta();
  meta.lastLocalMutationAt = Date.now();
  saveSyncMeta(meta);
  return meta.lastLocalMutationAt;
}

function noteCloudSyncSuccess(timestamp) {
  const meta = readSyncMeta();
  const syncedAt = Number(timestamp) || Date.now();
  meta.lastCloudSyncAt = syncedAt;
  if ((Number(meta.lastLocalMutationAt) || 0) < syncedAt) {
    meta.lastLocalMutationAt = syncedAt;
  }
  saveSyncMeta(meta);
  return meta.lastCloudSyncAt;
}

module.exports = {
  noteCloudSyncSuccess,
  readSyncMeta,
  saveSyncMeta,
  touchLocalMutation
};
