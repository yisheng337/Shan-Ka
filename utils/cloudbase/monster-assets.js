const {
  CLOUDBASE_ENABLED,
  CLOUDBASE_MONSTER_ASSETS
} = require("./config");

const STORAGE_KEY = "monster_remote_asset_urls_v5";
const TYPES = ["power", "magic", "speed", "guard", "balanced"];
const LEVELS = ["lv0", "lv1", "lv2", "lv3", "lvmax"];

let assetUrlCache = {};

function getAllMonsterIconKeys() {
  const keys = [];

  LEVELS.forEach((level) => {
    TYPES.forEach((type) => {
      keys.push(`${type}-${level}`);
    });
  });

  return keys;
}

function readStoredCache() {
  try {
    const stored = wx.getStorageSync(STORAGE_KEY);
    return stored && typeof stored === "object" ? stored : {};
  } catch (error) {
    return {};
  }
}

function writeStoredCache(nextCache) {
  assetUrlCache = Object.assign({}, nextCache || {});

  try {
    wx.setStorageSync(STORAGE_KEY, assetUrlCache);
  } catch (error) {
    // 这里只是本地缓存层，写失败也不影响怪兽图正常显示。
  }

  return assetUrlCache;
}

function getConfiguredFileIdMap() {
  const configured =
    (CLOUDBASE_MONSTER_ASSETS && CLOUDBASE_MONSTER_ASSETS.fileIds) || {};

  return getAllMonsterIconKeys().reduce((result, iconKey) => {
    const fileId = String(configured[iconKey] || "").trim();

    if (fileId) {
      result[iconKey] = fileId;
    }

    return result;
  }, {});
}

function hydrateMonsterAssetCache() {
  const configuredMap = getConfiguredFileIdMap();

  // fileId 是兜底值，若本地已缓存下载后的临时文件，则优先用缓存结果。
  assetUrlCache = Object.assign({}, configuredMap, readStoredCache());
  return assetUrlCache;
}

function getRemoteMonsterAssetPath(iconKey) {
  const normalizedKey = String(iconKey || "").trim();

  if (!normalizedKey) {
    return "";
  }

  return assetUrlCache[normalizedKey] || "";
}

function isRemoteMonsterAssetsEnabled() {
  return !!(
    CLOUDBASE_ENABLED &&
    CLOUDBASE_MONSTER_ASSETS &&
    CLOUDBASE_MONSTER_ASSETS.enabled
  );
}

function buildHttpsUrl(iconKey, baseUrl) {
  const match = String(iconKey || "").match(
    /^([a-z]+)-(lv0|lv1|lv2|lv3|lvmax)$/
  );

  if (!match || !baseUrl) {
    return "";
  }

  const normalizedBase = String(baseUrl).replace(/\/+$/, "");
  const type = match[1];
  const level = match[2];
  return `${normalizedBase}/${level}/${type}.png`;
}

function buildHttpsCache() {
  const baseUrl = String(
    (CLOUDBASE_MONSTER_ASSETS && CLOUDBASE_MONSTER_ASSETS.baseUrl) || ""
  ).trim();

  if (!baseUrl) {
    return {};
  }

  return getAllMonsterIconKeys().reduce((result, iconKey) => {
    const url = buildHttpsUrl(iconKey, baseUrl);

    if (url) {
      result[iconKey] = url;
    }

    return result;
  }, {});
}

function syncHttpsMonsterAssets() {
  return Promise.resolve(writeStoredCache(buildHttpsCache()));
}

function syncFileIdMonsterAssets() {
  const configuredMap = getConfiguredFileIdMap();
  const iconKeys = Object.keys(configuredMap);

  if (
    !iconKeys.length ||
    !wx.cloud ||
    typeof wx.cloud.downloadFile !== "function"
  ) {
    return Promise.resolve(writeStoredCache(configuredMap));
  }

  return Promise.all(
    iconKeys.map((iconKey) => {
      const fileId = configuredMap[iconKey];

      return new Promise((resolve) => {
        wx.cloud.downloadFile({
          fileID: fileId,
          success: (result) => {
            const tempFilePath = String(
              (result && result.tempFilePath) || ""
            ).trim();

            resolve({
              iconKey,
              assetPath: tempFilePath || fileId
            });
          },
          fail: () => {
            resolve({
              iconKey,
              assetPath: fileId
            });
          }
        });
      });
    })
  ).then((entries) => {
    const nextCache = entries.reduce((cacheMap, entry) => {
      cacheMap[entry.iconKey] = entry.assetPath;
      return cacheMap;
    }, {});

    return writeStoredCache(nextCache);
  });
}

function syncMonsterAssetCache() {
  if (!isRemoteMonsterAssetsEnabled()) {
    return Promise.resolve(assetUrlCache);
  }

  const mode = String(
    (CLOUDBASE_MONSTER_ASSETS && CLOUDBASE_MONSTER_ASSETS.mode) || "https"
  )
    .trim()
    .toLowerCase();

  if (mode === "fileid") {
    return syncFileIdMonsterAssets();
  }

  return syncHttpsMonsterAssets();
}

module.exports = {
  hydrateMonsterAssetCache,
  getRemoteMonsterAssetPath,
  isRemoteMonsterAssetsEnabled,
  syncMonsterAssetCache
};
