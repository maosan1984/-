const DEFAULT_BADGES = [
  { id: 1, name: '初出茅庐', icon: '🌱', unlocked: false },
  { id: 2, name: '小试牛刀', icon: '🗡️', unlocked: false },
  { id: 3, name: '吵架达人', icon: '🎯', unlocked: false },
  { id: 4, name: '嘴炮王者', icon: '👑', unlocked: false },
  { id: 5, name: '常胜将军', icon: '🏆', unlocked: false },
  { id: 6, name: '攻击力 MAX', icon: '⚡', unlocked: false },
];

function resolveLevel(stats, winRate) {
  if (stats.total >= 50 && stats.maxDamage >= 95) {
    return {
      levelIcon: '👑',
      levelName: '吵架之神',
      levelDesc: '神一般的压制力，开口就是决胜局。',
    };
  }

  if (stats.total >= 30 && winRate >= 80) {
    return {
      levelIcon: '🥇',
      levelName: '嘴炮王者',
      levelDesc: '输出稳定，节奏感和胜率都已经成型。',
    };
  }

  if (stats.total >= 20 && stats.maxDamage >= 90) {
    return {
      levelIcon: '🏆',
      levelName: '常胜将军',
      levelDesc: '火力稳定，已经具备很强的压制感。',
    };
  }

  if (stats.total >= 10) {
    return {
      levelIcon: '🎯',
      levelName: '吵架达人',
      levelDesc: '开始形成自己的节奏，关键句也越来越狠。',
    };
  }

  if (stats.total >= 5) {
    return {
      levelIcon: '🥉',
      levelName: '吵架熟手',
      levelDesc: '已经找到状态，再多来几轮就能成型。',
    };
  }

  return {
    levelIcon: '🌱',
    levelName: '吵架新手',
    levelDesc: '还需要多练几轮，手感正在升温。',
  };
}

function resolveBadges(stats, winRate) {
  const badges = DEFAULT_BADGES.map((badge) => ({ ...badge, unlocked: false }));
  if (stats.total >= 1) badges[0].unlocked = true;
  if (stats.total >= 5) badges[1].unlocked = true;
  if (stats.total >= 10) badges[2].unlocked = true;
  if (stats.total >= 20) badges[3].unlocked = true;
  if (winRate >= 50) badges[4].unlocked = true;
  if (stats.maxDamage >= 90) badges[5].unlocked = true;
  return badges;
}

function resolveHighlight(history) {
  const entries = Array.isArray(history) ? history : [];
  const candidates = entries.filter((item) => item && item.bestLine);

  if (candidates.length === 0) {
    return {
      bestLine: '先去打一场，把今天最狠的一句留在这里。',
      roleName: '等待开打',
      styleName: '尚未记录',
      avgDamage: 0,
    };
  }

  return candidates.reduce((best, item) => {
    if (!best) {
      return item;
    }

    return Number(item.avgDamage || 0) > Number(best.avgDamage || 0) ? item : best;
  }, null);
}

function resolveHeroSubtitle(stats, winRate, highlight) {
  if (stats.total <= 0) {
    return '先去打一场，让这里出现你的第一份战报。';
  }

  if (highlight && highlight.bestLine && highlight.roleName && highlight.roleName !== '等待开打') {
    return `最近最有杀伤力的一句来自 ${highlight.roleName}，当前胜率 ${winRate}%。`;
  }

  if (winRate >= 60) {
    return `这段时间状态不错，已经打了 ${stats.total} 场，继续把火力顶上去。`;
  }

  return `已经对线 ${stats.total} 场，最高攻击 ${stats.maxDamage}，下一场继续抬高上限。`;
}

function normalizeStats(stats) {
  return {
    total: Number(stats?.total || 0),
    wins: Number(stats?.wins || 0),
    maxDamage: Number(stats?.maxDamage || 0),
    totalDamage: Number(stats?.totalDamage || 0),
  };
}

function formatHistoryTime(value) {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  return `${month}-${day} ${hour}:${minute}`;
}

function normalizeHistory(history) {
  if (!Array.isArray(history)) {
    return [];
  }

  return history.map((item) => ({
    ...item,
    displayTime: formatHistoryTime(item?.createdAt),
  }));
}

function buildDefaultTrend() {
  const trend = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let offset = 6; offset >= 0; offset -= 1) {
    const current = new Date(today);
    current.setDate(today.getDate() - offset);
    trend.push({
      label: `${String(current.getMonth() + 1).padStart(2, '0')}.${String(
        current.getDate()
      ).padStart(2, '0')}`,
      count: 0,
      isToday: offset === 0,
    });
  }

  return trend;
}

function normalizeAnalytics(analytics) {
  const trendSeed = buildDefaultTrend();
  const rawTrend = Array.isArray(analytics?.trend) ? analytics.trend : [];
  const trend = trendSeed.map((seed, index) => {
    const item = rawTrend[index] || {};
    return {
      label: item.label || seed.label,
      count: Number(item.count || 0),
      isToday: Boolean(item.isToday || seed.isToday),
    };
  });

  return {
    recentBattles: Number(analytics?.recentBattles || 0),
    activeDays: Number(analytics?.activeDays || 0),
    posterCount: Number(analytics?.posterCount || 0),
    shareCount: Number(analytics?.shareCount || 0),
    favoriteRole: analytics?.favoriteRole || '暂无偏好',
    favoriteStyle: analytics?.favoriteStyle || '暂无偏好',
    trend,
  };
}

function buildShareTitle(levelName, stats) {
  return `我是${levelName}，${stats.total}场对线最高攻击${stats.maxDamage}`;
}

Page({
  data: {
    stats: normalizeStats(),
    winRate: 0,
    levelIcon: '🌱',
    levelName: '吵架新手',
    levelDesc: '还需要多练几轮，手感正在升温。',
    heroSubtitle: '先去打一场，让这里出现你的第一份战报。',
    badges: DEFAULT_BADGES,
    unlockedBadgeCount: 0,
    highlight: {
      bestLine: '先去打一场，把今天最狠的一句留在这里。',
      roleName: '等待开打',
      styleName: '尚未记录',
      avgDamage: 0,
    },
    recentBattles: [],
    analytics: normalizeAnalytics(),
  },

  onLoad() {
    this.enableNativeShare();
    this.loadStats();
  },

  onShow() {
    this.loadStats();
    this.syncCloudProfile();
    this.trackAnalyticsEvent('record_page_view', {
      source: 'record-page',
    });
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

  applyBattleProfile(statsInput, historyInput) {
    const stats = normalizeStats(statsInput);
    const history = normalizeHistory(historyInput);
    const winRate =
      stats.total > 0 ? Math.floor(((stats.wins || 0) / stats.total) * 100) : 0;

    const levelInfo = resolveLevel(stats, winRate);
    const badges = resolveBadges(stats, winRate);
    const highlight = resolveHighlight(history);

    this.setData({
      stats,
      winRate,
      levelIcon: levelInfo.levelIcon,
      levelName: levelInfo.levelName,
      levelDesc: levelInfo.levelDesc,
      heroSubtitle: resolveHeroSubtitle(stats, winRate, highlight),
      badges,
      unlockedBadgeCount: badges.filter((badge) => badge.unlocked).length,
      highlight,
      recentBattles: history,
    });
  },

  applyAnalytics(analyticsInput) {
    this.setData({
      analytics: normalizeAnalytics(analyticsInput),
    });
  },

  loadStats() {
    const stats = wx.getStorageSync('battle_stats') || normalizeStats();
    const history = wx.getStorageSync('battle_history') || [];
    this.applyBattleProfile(stats, history);
    this.applyAnalytics();
  },

  syncCloudProfile() {
    if (!wx.cloud || typeof wx.cloud.callFunction !== 'function') {
      return Promise.resolve(false);
    }

    return wx.cloud
      .callFunction({
        name: 'battleProfile',
        data: {
          action: 'getBattleDashboard',
        },
      })
      .then((res) => {
        if (!res.result || !res.result.success || !res.result.data) {
          return false;
        }

        const { stats, history, analytics } = res.result.data;

        if (typeof wx.setStorageSync === 'function') {
          wx.setStorageSync('battle_stats', stats);
          wx.setStorageSync('battle_history', history);
        }

        this.applyBattleProfile(stats, history);
        this.applyAnalytics(analytics);
        return true;
      })
      .catch((error) => {
        console.warn('拉取云端战绩失败', error);
        return false;
      });
  },

  trackAnalyticsEvent(eventName, payload = {}) {
    if (!wx.cloud || typeof wx.cloud.callFunction !== 'function') {
      return Promise.resolve(false);
    }

    return wx.cloud
      .callFunction({
        name: 'battleProfile',
        data: {
          action: 'trackEvent',
          eventName,
          payload,
        },
      })
      .catch((error) => {
        console.warn('记录埋点失败', error);
        return false;
      });
  },

  buildSharePayload() {
    const { levelName, stats } = this.data;
    return {
      title: buildShareTitle(levelName, stats),
      path: '/pages/index/index?from=record-share',
      query: 'from=record-share',
    };
  },

  shareResult() {
    this.trackAnalyticsEvent('share_button_tapped', {
      source: 'record-page',
    });
  },

  onShareAppMessage() {
    const payload = this.buildSharePayload();
    this.trackAnalyticsEvent('share_invoked', {
      source: 'record-page',
      channel: 'friend',
    });

    return {
      title: payload.title,
      path: payload.path,
    };
  },

  onShareTimeline() {
    const payload = this.buildSharePayload();
    this.trackAnalyticsEvent('share_invoked', {
      source: 'record-page',
      channel: 'timeline',
    });

    return {
      title: payload.title,
      query: payload.query,
    };
  },
});
