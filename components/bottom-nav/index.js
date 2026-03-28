Component({
  properties: {
    current: {
      type: String,
      value: "dashboard"
    }
  },

  data: {
    items: [
      {
        key: "dashboard",
        label: "首页",
        icon: "H",
        path: "/pages/dashboard/dashboard"
      },
      {
        key: "decks",
        label: "题库",
        icon: "K",
        path: "/pages/home/home"
      },
      {
        key: "stats",
        label: "统计",
        icon: "T",
        path: "/pages/stats/stats"
      },
      {
        key: "settings",
        label: "设置",
        icon: "S",
        path: "/pages/settings/settings"
      }
    ]
  },

  methods: {
    handleSwitch(event) {
      const key = event.currentTarget.dataset.key;
      const path = event.currentTarget.dataset.path;

      if (!path || key === this.properties.current) {
        return;
      }

      wx.switchTab({
        url: path
      });
    }
  }
});
