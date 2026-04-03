// index.js
const { CATEGORY_ROLE_IDS } = require('../../config/roles');

function buildDefaultStats() {
  return {
    total: 0,
    wins: 0,
    maxDamage: 0,
    today: 0,
    totalDamage: 0,
    lastDate: '',
  };
}

Page({
  data: {
    selectedCategory: '',
    selectedRole: '',
    categoryRoles: CATEGORY_ROLE_IDS,
    stats: {
      today: 0,
      total: 0,
      avgDamage: 0,
    },
  },

  onLoad() {
    this.enableNativeShare();
    this.loadStats();
  },

  onShow() {
    this.loadStats();
  },

  enableNativeShare() {
    if (typeof wx.showShareMenu !== 'function') {
      return;
    }

    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline'],
    });
  },

  loadStats() {
    const stats = wx.getStorageSync('battle_stats') || buildDefaultStats();

    // Reset the daily counter when the local date rolls over.
    const today = new Date().toDateString();
    if (stats.lastDate !== today) {
      stats.today = 0;
      stats.lastDate = today;
      wx.setStorageSync('battle_stats', stats);
    }

    const rawAvgDamage =
      stats.total > 0 ? Math.floor((stats.totalDamage || 0) / stats.total) : 0;
    const avgDamage = Math.min(100, Math.max(0, rawAvgDamage));

    this.setData({
      stats: {
        today: stats.today || 0,
        total: stats.total || 0,
        avgDamage,
      },
    });
  },

  selectCategory(e) {
    const category = e.currentTarget.dataset.category;
    const roles = this.data.categoryRoles[category];
    const randomRole = roles[Math.floor(Math.random() * roles.length)];

    this.setData({
      selectedCategory: category,
      selectedRole: randomRole,
    });

    wx.setStorageSync('selected_role', randomRole);
    wx.setStorageSync('selected_style', 'yinyang');
    wx.setStorageSync('selected_level', 'medium');
  },

  goToRoleSelect() {
    wx.navigateTo({
      url: '/pages/role-select/role-select',
    });
  },

  startBattle() {
    if (!this.data.selectedRole) {
      wx.showToast({
        title: '\u8bf7\u5148\u9009\u62e9\u4e00\u4e2a\u5206\u7c7b',
        icon: 'none',
      });
      return;
    }

    wx.navigateTo({
      url: '/pages/chat/chat',
    });
  },

  buildSharePayload() {
    const { stats } = this.data;
    const title =
      '\u6211\u5728\u5435\u4e00\u67b6\u4e2d\u83b7\u5f97\u4e86' +
      stats.avgDamage +
      '\u5206\u5e73\u5747\u653b\u51fb\uff01\u6765\u6311\u6218\u6211\u5427\uff01';

    return {
      title,
      path: '/pages/index/index?from=index-share',
      query: 'from=index-share',
    };
  },

  onShareAppMessage() {
    const payload = this.buildSharePayload();
    return {
      title: payload.title,
      path: payload.path,
    };
  },

  onShareTimeline() {
    const payload = this.buildSharePayload();
    return {
      title: payload.title,
      query: payload.query,
    };
  },
});
