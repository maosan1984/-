const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const speechToTextPath = path.resolve(
  __dirname,
  '../cloudfunctions/speechToText/index.js'
);
const speechToTextCode = fs.readFileSync(speechToTextPath, 'utf8');

function loadSpeechToTextModule({
  env = {},
  asrResponse = { Result: 'recognized text' },
  asrError = null,
  tempFileURL = 'https://example.com/audio.pcm',
} = {}) {
  let capturedTempURLRequest;
  let capturedAsrRequest;
  let asrClientConfig;

  class FakeAsrClient {
    constructor(config) {
      asrClientConfig = config;
    }

    SentenceRecognition(request) {
      capturedAsrRequest = request;
      if (asrError) {
        return Promise.reject(asrError);
      }

      return Promise.resolve(asrResponse);
    }
  }

  const cloudStub = {
    DYNAMIC_CURRENT_ENV: 'dynamic-env',
    init() {},
    getTempFileURL(request) {
      capturedTempURLRequest = request;
      return Promise.resolve({
        fileList: [{ tempFileURL }],
      });
    },
  };

  const exportsObject = {};
  const context = {
    require(moduleName) {
      if (moduleName === 'wx-server-sdk') {
        return cloudStub;
      }
      if (moduleName === 'tencentcloud-sdk-nodejs-asr') {
        return {
          asr: {
            v20190614: {
              Client: FakeAsrClient,
            },
          },
        };
      }
      throw new Error(`Unexpected module request: ${moduleName}`);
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

  vm.runInNewContext(speechToTextCode, context, {
    filename: speechToTextPath,
  });

  return {
    main: context.exports.main,
    getCapturedTempURLRequest: () => capturedTempURLRequest,
    getCapturedAsrRequest: () => capturedAsrRequest,
    getAsrClientConfig: () => asrClientConfig,
  };
}

test('speechToText returns a setup error when credentials are missing', async () => {
  const { main } = loadSpeechToTextModule();

  const result = await main({ fileID: 'cloud://demo/voice.pcm' });

  assert.equal(result.success, false);
  assert.match(result.message, /TENCENT_SECRET_ID/);
});

test('speechToText resolves fileID to a temp url and sends it to Tencent Cloud ASR', async () => {
  const {
    main,
    getCapturedTempURLRequest,
    getCapturedAsrRequest,
    getAsrClientConfig,
  } = loadSpeechToTextModule({
    env: {
      TENCENT_SECRET_ID: 'secret-id',
      TENCENT_SECRET_KEY: 'secret-key',
      TENCENT_ASR_ENGINE: '16k_zh',
      TENCENT_ASR_FORMAT: 'pcm',
      TENCENT_TTS_REGION: 'ap-beijing',
    },
    tempFileURL: 'https://example.com/uploaded-voice.pcm',
  });

  const result = await main({ fileID: 'cloud://demo/voice.pcm' });

  assert.equal(result.success, true);
  assert.equal(result.text, 'recognized text');
  assert.deepEqual(Array.from(getCapturedTempURLRequest().fileList), [
    'cloud://demo/voice.pcm',
  ]);
  assert.equal(getCapturedAsrRequest().Url, 'https://example.com/uploaded-voice.pcm');
  assert.equal(getCapturedAsrRequest().EngSerViceType, '16k_zh');
  assert.equal(getCapturedAsrRequest().VoiceFormat, 'pcm');
  assert.equal(getAsrClientConfig().credential.secretId, 'secret-id');
  assert.equal(getAsrClientConfig().credential.secretKey, 'secret-key');
  assert.equal(getAsrClientConfig().region, 'ap-beijing');
});

test('speechToText accepts a direct url without fetching a temp file url', async () => {
  const {
    main,
    getCapturedTempURLRequest,
    getCapturedAsrRequest,
  } = loadSpeechToTextModule({
    env: {
      TENCENT_SECRET_ID: 'secret-id',
      TENCENT_SECRET_KEY: 'secret-key',
    },
  });

  const result = await main({ url: 'https://example.com/direct-audio.pcm' });

  assert.equal(result.success, true);
  assert.equal(result.text, 'recognized text');
  assert.equal(getCapturedAsrRequest().Url, 'https://example.com/direct-audio.pcm');
  assert.equal(getCapturedTempURLRequest(), undefined);
});

test('speechToText surfaces a permission hint for unauthorized ASR calls', async () => {
  const { main } = loadSpeechToTextModule({
    env: {
      TENCENT_SECRET_ID: 'secret-id',
      TENCENT_SECRET_KEY: 'secret-key',
    },
    asrError: {
      code: 'AuthFailure.UnauthorizedOperation',
      message:
        'you are not authorized to perform operation (asr:SentenceRecognition) resource (*) has no permission',
    },
  });

  const result = await main({ fileID: 'cloud://demo/voice.pcm' });

  assert.equal(result.success, false);
  assert.match(result.message, /asr:SentenceRecognition/);
});
