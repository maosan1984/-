// mode-select.js
Page({
  data: {
    selectedStyle: 'yinyang',
    selectedLevel: 'medium',
    styles: [
      { id: 'yinyang', name: '阴阳怪气', desc: '话里有话，绵里藏针' },
      { id: 'luoji', name: '逻辑碾压', desc: '有理有据，无法反驳' },
      { id: 'gaoqing', name: '高情商怼人', desc: '优雅反击，不失风度' },
      { id: 'leng', name: '冷静杀', desc: '冷静克制，一击致命' }
    ],
    levels: [
      { id: 'low', name: '温和', desc: '点到为止，留有余地' },
      { id: 'medium', name: '正常', desc: '正常发挥，不卑不亢' },
      { id: 'high', name: '火力全开', desc: '全力输出，不留情面' }
    ]
  },

  onLoad() {
    const savedStyle = wx.getStorageSync('selected_style') || 'yinyang';
    const savedLevel = wx.getStorageSync('selected_level') || 'medium';
    this.setData({
      selectedStyle: savedStyle,
      selectedLevel: savedLevel
    });
  },

  selectStyle(e) {
    const styleId = e.currentTarget.dataset.id;
    this.setData({ selectedStyle: styleId });
    wx.setStorageSync('selected_style', styleId);
  },

  selectLevel(e) {
    const levelId = e.currentTarget.dataset.id;
    this.setData({ selectedLevel: levelId });
    wx.setStorageSync('selected_level', levelId);
  },

  startBattle() {
    wx.navigateTo({
      url: '/pages/chat/chat'
    });
  },

  goBack() {
    wx.navigateBack();
  }
});
