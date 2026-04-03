const {
  ROLE_SECTIONS,
  ALL_ROLE_IDS,
} = require('../../config/roles');

Page({
  data: {
    selectedRole: '',
    ...ROLE_SECTIONS,
  },

  onLoad() {
    const selectedRole = wx.getStorageSync('selected_role') || '';
    const nextRole = ALL_ROLE_IDS.includes(selectedRole) ? selectedRole : '';

    if (selectedRole && !nextRole) {
      wx.removeStorageSync('selected_role');
    }

    this.setData({ selectedRole: nextRole });
  },

  selectRole(e) {
    const roleId = e.currentTarget.dataset.id;
    this.setData({ selectedRole: roleId });
    wx.setStorageSync('selected_role', roleId);
  },

  goToModeSelect() {
    if (!this.data.selectedRole) {
      wx.showToast({
        title: '请先选择一个角色',
        icon: 'none',
      });
      return;
    }

    wx.navigateTo({
      url: '/pages/mode-select/mode-select',
    });
  },

  goBack() {
    wx.navigateBack();
  },
});
