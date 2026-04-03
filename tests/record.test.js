const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const recordPagePath = path.resolve(__dirname, '../miniprogram/pages/record/record.js');
const recordPageCode = fs.readFileSync(recordPagePath, 'utf8');
const recordWxmlPath = path.resolve(__dirname, '../miniprogram/pages/record/record.wxml');
const recordWxmlCode = fs.readFileSync(recordWxmlPath, 'utf8');
const recordWxssPath = path.resolve(__dirname, '../miniprogram/pages/record/record.wxss');
const recordWxssCode = fs.readFileSync(recordWxssPath, 'utf8');

function loadRecordPage(options = {}) {
  let pageDefinition;
  const storageState = { ...(options.storageState || {}) };
  const wxState = {
    callFunctionCalls: [],
    shareMenuCalls: [],
    toasts: [],
  };

  const context = {
    Page(definition) {
      pageDefinition = definition;
    },
    wx: {
      getStorageSync(key) {
        return storageState[key] || '';
      },
      setStorageSync(key, value) {
        storageState[key] = value;
      },
      showShareMenu(payload) {
        wxState.shareMenuCalls.push(payload || {});
      },
      showToast(payload) {
        wxState.toasts.push(payload);
      },
      cloud: {
        callFunction(payload) {
          wxState.callFunctionCalls.push(payload);
          if (options.cloudCallFunction) {
            return options.cloudCallFunction(payload);
          }
          return Promise.resolve({
            result: {
              success: true,
            },
          });
        },
      },
    },
    console: {
      log() {},
      error() {},
      warn() {},
    },
    setTimeout,
  };

  vm.runInNewContext(recordPageCode, context, { filename: recordPagePath });
  return { page: pageDefinition, storageState, wxState };
}

function createPageInstance(page, data = {}) {
  return {
    ...page,
    data: {
      ...(page.data || {}),
      ...data,
    },
    setData(update, callback) {
      this.data = { ...this.data, ...update };
      if (callback) {
        callback();
      }
    },
  };
}

test('record page surfaces the strongest saved line and the latest battles', () => {
  const { page } = loadRecordPage({
    storageState: {
      battle_stats: {
        total: 4,
        wins: 3,
        maxDamage: 96,
        totalDamage: 350,
      },
      battle_history: [
        {
          id: 'battle-new',
          roleName: '画饼老板',
          styleName: '阴阳怪气',
          levelName: '火力全开',
          avgDamage: 90,
          battleCount: 2,
          bestLine: 'latest line',
          createdAt: '2026-03-31T12:00:00.000Z',
        },
        {
          id: 'battle-best',
          roleName: '压榨老板',
          styleName: '逻辑碾压',
          levelName: '正常',
          avgDamage: 96,
          battleCount: 3,
          bestLine: 'all time best',
          createdAt: '2026-03-30T10:00:00.000Z',
        },
        {
          id: 'battle-old',
          roleName: '甩锅同事',
          styleName: '冷静杀',
          levelName: '温和',
          avgDamage: 72,
          battleCount: 1,
          bestLine: 'older line',
          createdAt: '2026-03-29T08:00:00.000Z',
        },
        {
          id: 'battle-hidden',
          roleName: '白嫖客户',
          styleName: '高情商怼人',
          levelName: '正常',
          avgDamage: 68,
          battleCount: 1,
          bestLine: 'not shown',
          createdAt: '2026-03-28T08:00:00.000Z',
        },
      ],
    },
  });
  const instance = createPageInstance(page);

  page.loadStats.call(instance);

  assert.equal(instance.data.highlight.bestLine, 'all time best');
  assert.equal(instance.data.highlight.roleName, '压榨老板');
  assert.equal(instance.data.recentBattles.length, 4);
  assert.equal(instance.data.recentBattles[0].id, 'battle-new');
  assert.equal(instance.data.recentBattles[3].id, 'battle-hidden');
});

test('record page can sync a cloud profile and update local state', async () => {
  const { page, storageState } = loadRecordPage({
    cloudCallFunction(payload) {
      assert.equal(payload.name, 'battleProfile');
      assert.equal(payload.data.action, 'getBattleDashboard');
      return Promise.resolve({
        result: {
          success: true,
          data: {
            stats: {
              total: 12,
              wins: 8,
              maxDamage: 94,
              totalDamage: 900,
            },
            history: [
              {
                id: 'cloud-battle',
                roleName: '画饼老板',
                styleName: '阴阳怪气',
                levelName: '火力全开',
                avgDamage: 92,
                battleCount: 2,
                bestLine: 'cloud line',
                createdAt: '2026-03-31T12:00:00.000Z',
              },
            ],
            analytics: {
              recentBattles: 4,
              activeDays: 3,
              posterCount: 2,
              shareCount: 1,
              favoriteRole: '画饼老板',
              favoriteStyle: '阴阳怪气',
              trend: [
                { label: '03.25', count: 0, isToday: false },
                { label: '03.26', count: 0, isToday: false },
                { label: '03.27', count: 1, isToday: false },
                { label: '03.28', count: 0, isToday: false },
                { label: '03.29', count: 1, isToday: false },
                { label: '03.30', count: 0, isToday: false },
                { label: '03.31', count: 2, isToday: true },
              ],
            },
          },
        },
      });
    },
  });
  const instance = createPageInstance(page);

  await page.syncCloudProfile.call(instance);

  assert.equal(instance.data.stats.total, 12);
  assert.equal(instance.data.highlight.bestLine, 'cloud line');
  assert.equal(instance.data.recentBattles[0].id, 'cloud-battle');
  assert.equal(instance.data.analytics.favoriteRole, '画饼老板');
  assert.equal(instance.data.analytics.trend[6].count, 2);
  assert.equal(storageState.battle_stats.total, 12);
  assert.equal(storageState.battle_history[0].id, 'cloud-battle');
});

test('record page enables native share menu on load', () => {
  const { page, wxState } = loadRecordPage();
  const instance = createPageInstance(page);

  page.onLoad.call(instance);

  assert.equal(wxState.shareMenuCalls.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(wxState.shareMenuCalls[0])), {
    withShareTicket: true,
    menus: ['shareAppMessage', 'shareTimeline'],
  });
});

test('record page builds native share payload from the current battle summary', () => {
  const { page } = loadRecordPage();
  const instance = createPageInstance(page, {
    levelName: '嘴炮王者',
    winRate: 88,
    stats: {
      total: 18,
      wins: 15,
      maxDamage: 96,
      totalDamage: 1500,
    },
    highlight: {
      roleName: '压榨老板',
      styleName: '逻辑碾压',
      bestLine: 'all time best',
      avgDamage: 96,
    },
  });

  const payload = page.buildSharePayload.call(instance);

  assert.deepEqual(JSON.parse(JSON.stringify(payload)), {
    title: '我是嘴炮王者，18场对线最高攻击96',
    path: '/pages/index/index?from=record-share',
    query: 'from=record-share',
  });
});

test('record page shares through native friend and timeline handlers', () => {
  const { page, wxState } = loadRecordPage();
  const instance = createPageInstance(page, {
    levelName: '嘴炮王者',
    winRate: 88,
    stats: {
      total: 18,
      wins: 15,
      maxDamage: 96,
      totalDamage: 1500,
    },
  });

  const friendPayload = page.onShareAppMessage.call(instance);
  const timelinePayload = page.onShareTimeline.call(instance);

  assert.deepEqual(JSON.parse(JSON.stringify(friendPayload)), {
    title: '我是嘴炮王者，18场对线最高攻击96',
    path: '/pages/index/index?from=record-share',
  });
  assert.deepEqual(JSON.parse(JSON.stringify(timelinePayload)), {
    title: '我是嘴炮王者，18场对线最高攻击96',
    query: 'from=record-share',
  });
  assert.equal(wxState.callFunctionCalls.length, 2);
  assert.equal(wxState.callFunctionCalls[0].data.eventName, 'share_invoked');
  assert.equal(wxState.callFunctionCalls[0].data.payload.channel, 'friend');
  assert.equal(wxState.callFunctionCalls[1].data.eventName, 'share_invoked');
  assert.equal(wxState.callFunctionCalls[1].data.payload.channel, 'timeline');
});

test('record page exposes the full battle history list instead of truncating to three entries', () => {
  const { page } = loadRecordPage({
    storageState: {
      battle_stats: {
        total: 4,
        wins: 3,
        maxDamage: 96,
        totalDamage: 350,
      },
      battle_history: [
        { id: 'battle-new', avgDamage: 90, battleCount: 2, bestLine: 'latest line' },
        { id: 'battle-best', avgDamage: 96, battleCount: 3, bestLine: 'all time best' },
        { id: 'battle-old', avgDamage: 72, battleCount: 1, bestLine: 'older line' },
        { id: 'battle-hidden', avgDamage: 68, battleCount: 1, bestLine: 'not shown' },
      ],
    },
  });
  const instance = createPageInstance(page);

  page.loadStats.call(instance);

  assert.equal(instance.data.recentBattles.length, 4);
  assert.equal(instance.data.recentBattles[3].id, 'battle-hidden');
});

test('record page template uses the redesigned battle report layout and single native share button', () => {
  assert.match(recordWxmlCode, /record-page/);
  assert.match(recordWxmlCode, /summary-board/);
  assert.match(recordWxmlCode, /rank-spotlight/);
  assert.match(recordWxmlCode, /quote-card/);
  assert.match(recordWxmlCode, /badge-wall/);
  assert.match(recordWxmlCode, /history-card/);
  assert.match(recordWxmlCode, /open-type="share"/);
  assert.match(recordWxmlCode, /share-bar/);
  assert.doesNotMatch(recordWxmlCode, /把这份战报发出去/);
  assert.doesNotMatch(recordWxmlCode, /点一下交给微信，分享给朋友还是朋友圈，让用户自己选就行/);
  assert.doesNotMatch(recordWxmlCode, /share-canvas/);
  assert.doesNotMatch(recordWxmlCode, /保存海报/);

  assert.match(recordWxssCode, /\.record-page/);
  assert.match(recordWxssCode, /\.summary-board/);
  assert.match(recordWxssCode, /\.rank-spotlight/);
  assert.match(recordWxssCode, /\.quote-card/);
  assert.match(recordWxssCode, /\.badge-wall/);
  assert.match(recordWxssCode, /\.history-card/);
  assert.match(recordWxssCode, /\.share-bar/);
  assert.doesNotMatch(recordWxssCode, /\.share-canvas/);
});
