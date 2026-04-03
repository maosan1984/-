const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const indexPagePath = path.resolve(__dirname, '../miniprogram/pages/index/index.js');
const indexPageCode = fs.readFileSync(indexPagePath, 'utf8');
const indexPageConfigPath = path.resolve(__dirname, '../miniprogram/pages/index/index.json');
const indexPageConfig = JSON.parse(fs.readFileSync(indexPageConfigPath, 'utf8'));

function loadIndexPage({ storageState = {} } = {}) {
  let pageDefinition;
  const wxState = {
    shareMenuCalls: [],
  };

  const context = {
    Page(definition) {
      pageDefinition = definition;
    },
    require(moduleName) {
      if (moduleName === '../../config/roles') {
        return require(path.resolve(__dirname, '../miniprogram/config/roles.js'));
      }
      throw new Error(`Unexpected module request: ${moduleName}`);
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
    },
    console: {
      log() {},
      warn() {},
      error() {},
    },
  };

  vm.runInNewContext(indexPageCode, context, { filename: indexPagePath });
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

test('homepage average firepower clamps legacy inflated stats to 100', () => {
  const today = new Date().toDateString();
  const { page } = loadIndexPage({
    storageState: {
      battle_stats: {
        total: 1,
        wins: 1,
        maxDamage: 100,
        totalDamage: 260,
        today: 1,
        lastDate: today,
      },
    },
  });
  const instance = createPageInstance(page);

  page.loadStats.call(instance);

  assert.equal(instance.data.stats.avgDamage, 100);
});

test('homepage enables the native share menu on load', () => {
  const { page, wxState } = loadIndexPage();
  const instance = createPageInstance(page);

  page.onLoad.call(instance);

  assert.equal(wxState.shareMenuCalls.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(wxState.shareMenuCalls[0])), {
    withShareTicket: true,
    menus: ['shareAppMessage', 'shareTimeline'],
  });
});

test('homepage page config declares share entry points for friends and timeline', () => {
  assert.equal(indexPageConfig.enableShareAppMessage, true);
  assert.equal(indexPageConfig.enableShareTimeline, true);
});

test('homepage exposes friend and timeline share payloads from the same stats summary', () => {
  const { page } = loadIndexPage();
  const instance = createPageInstance(page, {
    stats: {
      today: 3,
      total: 12,
      avgDamage: 88,
    },
  });

  const friendPayload = page.onShareAppMessage.call(instance);
  const timelinePayload = page.onShareTimeline.call(instance);

  assert.equal(friendPayload.path, '/pages/index/index?from=index-share');
  assert.equal(timelinePayload.query, 'from=index-share');
  assert.equal(friendPayload.title, timelinePayload.title);
  assert.match(friendPayload.title, /88/);
});
