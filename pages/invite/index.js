const {
  waitForActivationBootstrap,
  activateWithInviteCode,
  readActivationState,
  isActivated
} = require("../../utils/invite-access");

Page({
  data: {
    inviteCode: "",
    submitting: false,
    activated: false,
    checkingActivation: true,
    submitLabel: "确认激活"
  },

  onLoad() {
    wx.setNavigationBarTitle({
      title: "邀请码激活"
    });
  },

  onShow() {
    this.setData({ checkingActivation: true });

    waitForActivationBootstrap().then(() => {
      const activated = isActivated();

      if (activated) {
        this.setData({
          activated: true,
          checkingActivation: false
        });
        this.goDashboard();
        return;
      }

      this.setData({
        activated: false,
        checkingActivation: false
      });
    });
  },

  handleInput(event) {
    this.setData({
      inviteCode: (event.detail && event.detail.value) || ""
    });
  },

  handleSubmit() {
    if (this.data.submitting) {
      return;
    }

    this.setData({
      submitting: true,
      submitLabel: "正在校验"
    });

    activateWithInviteCode(this.data.inviteCode)
      .then((result) => {
        if (!result || !result.success) {
          wx.showToast({
            title: (result && result.message) || "激活失败，请稍后再试",
            icon: "none"
          });
          return;
        }

        const state = readActivationState();
        this.setData({
          activated: state.activationStatus === "activated",
          inviteCode: state.inviteCode || ""
        });

        wx.showToast({
          title: result.message || "激活成功",
          icon: "success"
        });

        setTimeout(() => {
          this.goDashboard();
        }, 240);
      })
      .finally(() => {
        this.setData({
          submitting: false,
          submitLabel: "确认激活"
        });
      });
  },

  handleOpenPrivacy() {
    wx.navigateTo({
      url: "/pages/privacy/index"
    });
  },

  handleOpenAgreement() {
    wx.navigateTo({
      url: "/pages/agreement/index"
    });
  },

  goDashboard() {
    wx.switchTab({
      url: "/pages/dashboard/dashboard"
    });
  }
});
