const { waitForActivationBootstrap, isActivated } = require("../../utils/invite-access");

Page({
  data: {
    statusText: "正在同步账号状态..."
  },

  onShow() {
    if (this._routing) {
      return;
    }

    this._routing = true;
    this.bootstrapAndRoute();
  },

  bootstrapAndRoute() {
    Promise.resolve(waitForActivationBootstrap())
      .catch((error) => {
        console.warn("boot-wait-activation", error);
        return false;
      })
      .then((bootstrapReady) => {
        if (isActivated()) {
          wx.switchTab({
            url: "/pages/dashboard/dashboard"
          });
          return;
        }

        if (!bootstrapReady) {
          wx.showToast({
            title: "账号状态同步失败，请稍后再试",
            icon: "none"
          });
          return;
        }

        wx.reLaunch({
          url: "/pages/invite/index"
        });
      })
      .finally(() => {
        this._routing = false;
      });
  }
});
