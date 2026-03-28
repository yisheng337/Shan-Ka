function readMiniProgramEnvVersion() {
  try {
    if (
      typeof wx !== "undefined" &&
      typeof wx.getAccountInfoSync === "function"
    ) {
      const info = wx.getAccountInfoSync();
      const envVersion = info && info.miniProgram && info.miniProgram.envVersion;

      if (envVersion) {
        return envVersion;
      }
    }
  } catch (error) {}

  try {
    if (typeof __wxConfig !== "undefined" && __wxConfig && __wxConfig.envVersion) {
      return __wxConfig.envVersion;
    }
  } catch (error) {}

  return "develop";
}

function getMiniProgramEnvLabel(envVersion) {
  const normalizedEnv = envVersion || readMiniProgramEnvVersion();

  if (normalizedEnv === "release") {
    return "正式版";
  }

  if (normalizedEnv === "trial") {
    return "体验版";
  }

  return "开发版";
}

function shouldShowDebugTools(envVersion) {
  const normalizedEnv = envVersion || readMiniProgramEnvVersion();

  // 内部测试阶段，开发版和体验版都保留调试入口。
  return normalizedEnv === "develop" || normalizedEnv === "trial";
}

module.exports = {
  readMiniProgramEnvVersion,
  getMiniProgramEnvLabel,
  shouldShowDebugTools
};
