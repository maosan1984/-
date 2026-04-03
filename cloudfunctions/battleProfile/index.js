const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

function normalizeStats(stats = {}) {
  return {
    total: Number(stats.total || 0),
    wins: Number(stats.wins || 0),
    maxDamage: Number(stats.maxDamage || 0),
    totalDamage: Number(stats.totalDamage || 0),
  };
}

function normalizeHistory(history = []) {
  return Array.isArray(history) ? history.filter(Boolean).slice(0, 20) : [];
}

function getDayKey(dateInput) {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

function buildTrendSkeleton(now = new Date()) {
  const base = new Date(now);
  base.setHours(0, 0, 0, 0);
  const trend = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const current = new Date(base);
    current.setDate(base.getDate() - offset);
    const label = `${String(current.getMonth() + 1).padStart(2, '0')}.${String(
      current.getDate()
    ).padStart(2, '0')}`;

    trend.push({
      key: getDayKey(current),
      label,
      count: 0,
      isToday: offset === 0,
    });
  }

  return trend;
}

function resolveFavorite(history, fields) {
  const counter = new Map();

  history.forEach((item) => {
    if (!item) {
      return;
    }

    const value = fields.map((field) => item[field]).find(Boolean);
    if (!value) {
      return;
    }

    counter.set(value, (counter.get(value) || 0) + 1);
  });

  const entries = Array.from(counter.entries()).sort((left, right) => {
    if (right[1] !== left[1]) {
      return right[1] - left[1];
    }

    return String(left[0]).localeCompare(String(right[0]), 'zh-Hans-CN');
  });

  return entries[0]?.[0] || '暂无偏好';
}

function buildAnalytics(history, events, now = new Date()) {
  const trend = buildTrendSkeleton(now);
  const trendMap = new Map(trend.map((item) => [item.key, item]));
  const trendStartKey = trend[0]?.key || '';
  let recentBattles = 0;
  let posterCount = 0;
  let shareCount = 0;
  const activeDays = new Set();

  events.forEach((event) => {
    const key = getDayKey(event?.createdAt);
    if (!key || key < trendStartKey || !trendMap.has(key)) {
      return;
    }

    activeDays.add(key);

    if (event.eventName === 'battle_completed') {
      recentBattles += 1;
      trendMap.get(key).count += 1;
    }

    if (event.eventName === 'poster_generated') {
      posterCount += 1;
    }

    if (event.eventName === 'share_invoked') {
      shareCount += 1;
    }
  });

  return {
    recentBattles,
    activeDays: activeDays.size,
    posterCount,
    shareCount,
    favoriteRole: resolveFavorite(history, ['roleName', 'role']),
    favoriteStyle: resolveFavorite(history, ['styleName', 'style']),
    trend: trend.map(({ label, count, isToday }) => ({
      label,
      count,
      isToday,
    })),
  };
}

async function getExistingProfile(openid) {
  try {
    const result = await db.collection('battle_profiles').doc(openid).get();
    return result.data || null;
  } catch (error) {
    if (error?.errCode === -1 || /not found/i.test(error?.message || '')) {
      return null;
    }
    throw error;
  }
}

async function trackEvent(openid, eventName, payload = {}) {
  await db.collection('battle_events').add({
    data: {
      openid,
      eventName,
      payload,
      createdAt: new Date().toISOString(),
    },
  });
}

async function recordBattle(openid, event) {
  const profile = await getExistingProfile(openid);
  const existingHistory = normalizeHistory(profile?.history);
  const nextStats = normalizeStats(event.stats);
  const nextEntry = {
    ...(event.entry || {}),
    createdAt: event.entry?.createdAt || new Date().toISOString(),
  };
  const nextHistory = [nextEntry, ...existingHistory.filter((item) => item.id !== nextEntry.id)].slice(0, 20);

  await db.collection('battle_profiles').doc(openid).set({
    data: {
      openid,
      stats: nextStats,
      history: nextHistory,
      updatedAt: new Date().toISOString(),
    },
  });

  await trackEvent(openid, 'battle_completed', {
    avgDamage: nextEntry.avgDamage || 0,
    battleCount: nextEntry.battleCount || 0,
    role: nextEntry.role || '',
    style: nextEntry.style || '',
    level: nextEntry.level || '',
  });

  return {
    success: true,
    data: {
      stats: nextStats,
      history: nextHistory,
    },
  };
}

async function getBattleProfile(openid) {
  const profile = await getExistingProfile(openid);

  if (!profile) {
    return {
      success: true,
      data: {
        stats: normalizeStats(),
        history: [],
      },
    };
  }

  return {
    success: true,
    data: {
      stats: normalizeStats(profile.stats),
      history: normalizeHistory(profile.history),
    },
  };
}

async function getBattleDashboard(openid) {
  const profile = await getExistingProfile(openid);
  const stats = normalizeStats(profile?.stats);
  const history = normalizeHistory(profile?.history);
  const eventResult = await db.collection('battle_events').where({ openid }).get();
  const events = Array.isArray(eventResult?.data) ? eventResult.data : [];

  return {
    success: true,
    data: {
      stats,
      history,
      analytics: buildAnalytics(history, events),
    },
  };
}

exports.main = async (event = {}) => {
  const { OPENID } = cloud.getWXContext();
  const action = event.action || 'getBattleProfile';

  if (action === 'recordBattle') {
    return recordBattle(OPENID, event);
  }

  if (action === 'trackEvent') {
    await trackEvent(OPENID, event.eventName || 'unknown_event', event.payload || {});
    return {
      success: true,
    };
  }

  if (action === 'getBattleDashboard') {
    return getBattleDashboard(OPENID);
  }

  return getBattleProfile(OPENID);
};
