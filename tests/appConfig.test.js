const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appPath = path.resolve(__dirname, '../miniprogram/app.js');
const appCode = fs.readFileSync(appPath, 'utf8');

function loadApp({ envList = [] } = {}) {
  let appDefinition;
  const initCalls = [];

  const context = {
    App(definition) {
      appDefinition = definition;
    },
    require(moduleName) {
      if (moduleName === './envList') {
        return { envList };
      }
      throw new Error(`Unexpected module request: ${moduleName}`);
    },
    wx: {
      cloud: {
        init(payload) {
          initCalls.push(payload);
        },
      },
    },
    console: {
      error() {},
      warn() {},
      log() {},
    },
  };

  vm.runInNewContext(appCode, context, { filename: appPath });

  return {
    app: appDefinition,
    initCalls,
  };
}

test('app initializes cloud with the first configured env when one is provided', () => {
  const { app, initCalls } = loadApp({
    envList: [{ envId: 'test-env-id' }],
  });

  app.onLaunch();

  assert.equal(initCalls.length, 1);
  assert.equal(initCalls[0].env, 'test-env-id');
  assert.equal(initCalls[0].traceUser, true);
});

test('app avoids hard-coded environment ids when no env list is configured', () => {
  const { app, initCalls } = loadApp();

  app.onLaunch();

  assert.equal(initCalls.length, 1);
  assert.equal('env' in initCalls[0], false);
  assert.equal(initCalls[0].traceUser, true);
});
