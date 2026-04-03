const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const functionPath = path.resolve(
  __dirname,
  '../cloudfunctions/battleProfile/index.js'
);

function loadBattleProfileModule({
  existingProfile = null,
  eventRecords = [],
  nowIso = '2026-03-31T12:00:00.000Z',
} = {}) {
  const code = fs.readFileSync(functionPath, 'utf8');
  const setCalls = [];
  const addCalls = [];
  const whereCalls = [];

  const docApi = {
    async get() {
      if (!existingProfile) {
        const error = new Error('not found');
        error.errCode = -1;
        throw error;
      }

      return {
        data: existingProfile,
      };
    },
    async set(payload) {
      setCalls.push(payload);
      return {
        stats: {
          updated: 1,
        },
      };
    },
  };

  const databaseMock = {
    collection(name) {
      if (name === 'battle_profiles') {
        return {
          doc() {
            return docApi;
          },
        };
      }

      if (name === 'battle_events') {
        return {
          where(query) {
            whereCalls.push(query);
            return {
              async get() {
                return {
                  data: eventRecords,
                };
              },
            };
          },
          async add(payload) {
            addCalls.push(payload);
            return {
              _id: 'event-1',
            };
          },
        };
      }

      throw new Error(`Unexpected collection: ${name}`);
    },
  };

  const exportsObject = {};
  const RealDate = Date;
  class MockDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) {
        super(nowIso);
        return;
      }

      super(...args);
    }

    static now() {
      return new RealDate(nowIso).getTime();
    }
  }
  const context = {
    require(moduleName) {
      if (moduleName === 'wx-server-sdk') {
        return {
          DYNAMIC_CURRENT_ENV: 'dynamic-env',
          init() {},
          getWXContext() {
            return {
              OPENID: 'user-openid',
            };
          },
          database() {
            return databaseMock;
          },
        };
      }

      throw new Error(`Unexpected module request: ${moduleName}`);
    },
    exports: exportsObject,
    module: { exports: exportsObject },
    console: {
      log() {},
      error() {},
      warn() {},
    },
    Date: MockDate,
  };

  vm.runInNewContext(code, context, { filename: functionPath });

  return {
    main: context.exports.main,
    getSetCalls: () => setCalls,
    getAddCalls: () => addCalls,
    getWhereCalls: () => whereCalls,
  };
}

test('battleProfile records battle history and analytics for the current user', async () => {
  const { main, getSetCalls, getAddCalls } = loadBattleProfileModule({
    existingProfile: {
      stats: {
        total: 2,
        wins: 1,
        maxDamage: 84,
        totalDamage: 150,
      },
      history: Array.from({ length: 20 }, (_, index) => ({
        id: `old-${index}`,
        avgDamage: 60 - index,
      })),
    },
  });

  const result = await main({
    action: 'recordBattle',
    stats: {
      total: 3,
      wins: 2,
      maxDamage: 90,
      totalDamage: 240,
    },
    entry: {
      id: 'new-entry',
      avgDamage: 90,
      bestLine: 'latest line',
    },
  });

  assert.equal(result.success, true);
  assert.equal(getSetCalls().length, 1);
  assert.equal(getSetCalls()[0].data.stats.total, 3);
  assert.equal(getSetCalls()[0].data.history.length, 20);
  assert.equal(getSetCalls()[0].data.history[0].id, 'new-entry');
  assert.equal(getAddCalls().length, 1);
  assert.equal(getAddCalls()[0].data.eventName, 'battle_completed');
  assert.equal(getAddCalls()[0].data.openid, 'user-openid');
});

test('battleProfile returns the stored profile for the current user', async () => {
  const { main } = loadBattleProfileModule({
    existingProfile: {
      stats: {
        total: 5,
        wins: 3,
        maxDamage: 95,
        totalDamage: 400,
      },
      history: [{ id: 'battle-1', bestLine: 'saved line' }],
    },
  });

  const result = await main({
    action: 'getBattleProfile',
  });

  assert.equal(result.success, true);
  assert.equal(result.data.stats.total, 5);
  assert.equal(result.data.history[0].id, 'battle-1');
});

test('battleProfile can track lightweight analytics events without a battle payload', async () => {
  const { main, getAddCalls } = loadBattleProfileModule();

  const result = await main({
    action: 'trackEvent',
    eventName: 'record_page_view',
    payload: {
      source: 'record-page',
    },
  });

  assert.equal(result.success, true);
  assert.equal(getAddCalls().length, 1);
  assert.equal(getAddCalls()[0].data.eventName, 'record_page_view');
  assert.equal(getAddCalls()[0].data.payload.source, 'record-page');
});

test('battleProfile builds a seven day dashboard from profile history and events', async () => {
  const { main, getWhereCalls } = loadBattleProfileModule({
    existingProfile: {
      stats: {
        total: 8,
        wins: 5,
        maxDamage: 97,
        totalDamage: 680,
      },
      history: [
        { id: 'battle-1', roleName: '画饼老板', styleName: '逻辑碾压' },
        { id: 'battle-2', roleName: '画饼老板', styleName: '阴阳怪气' },
        { id: 'battle-3', roleName: '压榨老板', styleName: '逻辑碾压' },
      ],
    },
    eventRecords: [
      { eventName: 'battle_completed', createdAt: '2026-03-31T10:00:00.000Z' },
      { eventName: 'battle_completed', createdAt: '2026-03-30T09:00:00.000Z' },
      { eventName: 'battle_completed', createdAt: '2026-03-28T08:00:00.000Z' },
      { eventName: 'poster_generated', createdAt: '2026-03-31T11:00:00.000Z' },
      { eventName: 'poster_generated', createdAt: '2026-03-31T11:10:00.000Z' },
      { eventName: 'share_invoked', createdAt: '2026-03-30T12:00:00.000Z' },
      { eventName: 'record_page_view', createdAt: '2026-03-28T12:00:00.000Z' },
      { eventName: 'battle_completed', createdAt: '2026-03-24T08:00:00.000Z' },
    ],
  });

  const result = await main({
    action: 'getBattleDashboard',
  });

  assert.equal(getWhereCalls().length, 1);
  assert.equal(getWhereCalls()[0].openid, 'user-openid');
  assert.equal(result.success, true);
  assert.equal(result.data.stats.total, 8);
  assert.equal(result.data.analytics.recentBattles, 3);
  assert.equal(result.data.analytics.activeDays, 3);
  assert.equal(result.data.analytics.posterCount, 2);
  assert.equal(result.data.analytics.shareCount, 1);
  assert.equal(result.data.analytics.favoriteRole, '画饼老板');
  assert.equal(result.data.analytics.favoriteStyle, '逻辑碾压');
  assert.equal(result.data.analytics.trend.length, 7);
  assert.deepEqual(
    Array.from(result.data.analytics.trend, (item) => item.count),
    [0, 0, 0, 1, 0, 1, 1]
  );
  assert.equal(result.data.analytics.trend[6].isToday, true);
});
