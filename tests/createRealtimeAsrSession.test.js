const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const functionPath = path.resolve(
  __dirname,
  '../cloudfunctions/createRealtimeAsrSession/index.js'
);

function loadRealtimeAsrSessionModule(env = {}) {
  const code = fs.readFileSync(functionPath, 'utf8');
  const exportsObject = {};
  const context = {
    require(moduleName) {
      if (moduleName === 'wx-server-sdk') {
        return {
          DYNAMIC_CURRENT_ENV: 'dynamic-env',
          init() {},
        };
      }

      return require(moduleName);
    },
    exports: exportsObject,
    module: { exports: exportsObject },
    process: { env: { ...env } },
    console: {
      log() {},
      error() {},
      warn() {},
    },
  };

  vm.runInNewContext(code, context, { filename: functionPath });
  return context.exports.main;
}

test('createRealtimeAsrSession returns a signed websocket url for Tencent ASR', async () => {
  const main = loadRealtimeAsrSessionModule({
    TENCENT_ASR_APP_ID: '1250000000',
    TENCENT_SECRET_ID: 'test-secret-id',
    TENCENT_SECRET_KEY: 'test-secret-key',
  });
  const event = {
    voiceId: 'voice-123',
    timestamp: 1700000000,
    expired: 1700000060,
    nonce: 4242,
  };

  const result = await main(event);
  const expectedQuery =
    'convert_num_mode=1&engine_model_type=16k_zh&expired=1700000060&filter_dirty=0&filter_modal=0&filter_punc=0&needvad=1&nonce=4242&secretid=test-secret-id&timestamp=1700000000&voice_format=1&voice_id=voice-123';
  const expectedSource =
    `asr.cloud.tencent.com/asr/v2/1250000000?${expectedQuery}`;
  const expectedSignature = encodeURIComponent(
    crypto
      .createHmac('sha1', 'test-secret-key')
      .update(expectedSource)
      .digest('base64')
  );

  assert.equal(result.success, true);
  assert.equal(result.voiceId, 'voice-123');
  assert.equal(
    result.url,
    `wss://asr.cloud.tencent.com/asr/v2/1250000000?${expectedQuery}&signature=${expectedSignature}`
  );
});

test('createRealtimeAsrSession reports missing Tencent credentials clearly', async () => {
  const main = loadRealtimeAsrSessionModule();

  const result = await main({ voiceId: 'voice-123' });

  assert.equal(result.success, false);
  assert.match(result.message, /TENCENT_ASR_APP_ID/);
  assert.match(result.message, /TENCENT_SECRET_ID/);
  assert.match(result.message, /TENCENT_SECRET_KEY/);
});
