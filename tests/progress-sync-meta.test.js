const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const progressSyncMetaPath = path.resolve(__dirname, "../utils/cloudbase/progress-sync-meta.js");

function withProgressSyncMetaMocks() {
  const storage = {};

  global.wx = {
    getStorageSync(key) {
      return storage[key];
    },
    setStorageSync(key, value) {
      storage[key] = value;
    }
  };

  delete require.cache[progressSyncMetaPath];

  return {
    storage,
    load() {
      return require(progressSyncMetaPath);
    },
    restore() {
      delete require.cache[progressSyncMetaPath];
      delete global.wx;
    }
  };
}

test("touchLocalMutation stores current timestamp as local mutation watermark", function () {
  const mocked = withProgressSyncMetaMocks();
  const originalNow = Date.now;
  Date.now = function () {
    return 1700000000123;
  };

  try {
    const progressSyncMeta = mocked.load();
    const result = progressSyncMeta.touchLocalMutation();

    assert.equal(result, 1700000000123);
    assert.deepEqual(mocked.storage.monster_cloud_sync_meta_v1, {
      lastLocalMutationAt: 1700000000123,
      lastCloudSyncAt: 0
    });
  } finally {
    Date.now = originalNow;
    mocked.restore();
  }
});

test("noteCloudSyncSuccess advances cloud watermark without lowering newer local mutation time", function () {
  const mocked = withProgressSyncMetaMocks();

  try {
    mocked.storage.monster_cloud_sync_meta_v1 = {
      lastLocalMutationAt: 250,
      lastCloudSyncAt: 100
    };

    const progressSyncMeta = mocked.load();
    const result = progressSyncMeta.noteCloudSyncSuccess(200);

    assert.equal(result, 200);
    assert.deepEqual(mocked.storage.monster_cloud_sync_meta_v1, {
      lastLocalMutationAt: 250,
      lastCloudSyncAt: 200
    });
  } finally {
    mocked.restore();
  }
});

test("noteCloudSyncSuccess lifts local mutation time when sync watermark is newer", function () {
  const mocked = withProgressSyncMetaMocks();

  try {
    mocked.storage.monster_cloud_sync_meta_v1 = {
      lastLocalMutationAt: 120,
      lastCloudSyncAt: 100
    };

    const progressSyncMeta = mocked.load();
    progressSyncMeta.noteCloudSyncSuccess(300);

    assert.deepEqual(mocked.storage.monster_cloud_sync_meta_v1, {
      lastLocalMutationAt: 300,
      lastCloudSyncAt: 300
    });
  } finally {
    mocked.restore();
  }
});
