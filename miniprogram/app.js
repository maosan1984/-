const { envList } = require('./envList');

App({
  onLaunch() {
    const primaryEnv = Array.isArray(envList) && envList.length > 0
      ? envList[0].envId || envList[0]
      : '';

    this.globalData = {
      env: primaryEnv,
    };

    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
      return;
    }

    const initOptions = {
      traceUser: true,
    };

    if (this.globalData.env) {
      initOptions.env = this.globalData.env;
    }

    wx.cloud.init(initOptions);
  },
});
