const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const OFFSET_KEY = "DEBUG_TIME_OFFSET";
const { shouldShowDebugTools } = require("../../utils/runtime-env");

function readOffset() {
  return Number(wx.getStorageSync(OFFSET_KEY) || 0);
}

function writeOffset(offset) {
  wx.setStorageSync(OFFSET_KEY, offset);
  return offset;
}

// 调试页只允许改“时间偏移量”，业务逻辑仍然统一读取当前虚拟时间。
function getCurrentVirtualTime() {
  const offset = readOffset();
  const now = new Date(Date.now() + offset);
  const pad = (n) => String(n).padStart(2, "0");

  return {
    dateStr: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    timeStr: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    offsetDays: Math.round(offset / ONE_DAY_MS)
  };
}

Page({
  data: {
    dateStr: "",
    timeStr: "",
    offsetDays: 0
  },

  onShow() {
    if (!shouldShowDebugTools()) {
      wx.switchTab({ url: "/pages/settings/settings" });
      return;
    }

    this.refresh();
  },

  refresh() {
    const currentTime = getCurrentVirtualTime();

    this.setData({
      dateStr: currentTime.dateStr,
      timeStr: currentTime.timeStr,
      offsetDays: currentTime.offsetDays
    });
  },

  handleAdvanceDays(event) {
    const days = Number(event.currentTarget.dataset.days || 1);
    const next = writeOffset(readOffset() + days * ONE_DAY_MS);

    this.refresh();
    wx.showToast({
      title: `已快进到 +${Math.round(next / ONE_DAY_MS)} 天`,
      icon: "success"
    });
  },

  handleRewindDay() {
    const next = writeOffset(Math.max(0, readOffset() - ONE_DAY_MS));

    this.refresh();
    wx.showToast({
      title: `已回退到 +${Math.round(next / ONE_DAY_MS)} 天`,
      icon: "none"
    });
  },

  handleReset() {
    writeOffset(0);
    this.refresh();
    wx.showToast({
      title: "时间已重置为真实时间",
      icon: "success"
    });
  },

  handleGoBack() {
    wx.navigateBack();
  }
});
