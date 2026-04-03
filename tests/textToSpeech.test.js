const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const textToSpeechPath = path.resolve(
  __dirname,
  '../cloudfunctions/textToSpeech/index.js'
);

function loadVoiceServiceModule({
  env = {},
  ttsResponse = { Audio: 'YmFzZTY0LWF1ZGlv' },
  ttsError = null,
  asrResponse = { Result: 'recognized text' },
  asrError = null,
  tempFileURL = 'https://example.com/audio.pcm',
} = {}) {
  const code = fs.readFileSync(textToSpeechPath, 'utf8');
  let ttsClientConfig;
  let capturedTtsRequest;
  let asrClientConfig;
  let capturedAsrRequest;
  let capturedTempURLRequest;

  class FakeTtsClient {
    constructor(config) {
      ttsClientConfig = config;
    }

    TextToVoice(request) {
      capturedTtsRequest = request;
      if (ttsError) {
        return Promise.reject(ttsError);
      }

      return Promise.resolve(ttsResponse);
    }
  }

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
      if (moduleName === 'tencentcloud-sdk-nodejs-tts') {
        return {
          tts: {
            v20190823: {
              Client: FakeTtsClient,
            },
          },
        };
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

  vm.runInNewContext(code, context, {
    filename: textToSpeechPath,
  });

  return {
    main: context.exports.main,
    getTtsClientConfig: () => ttsClientConfig,
    getCapturedTtsRequest: () => capturedTtsRequest,
    getAsrClientConfig: () => asrClientConfig,
    getCapturedAsrRequest: () => capturedAsrRequest,
    getCapturedTempURLRequest: () => capturedTempURLRequest,
  };
}

test('voice service returns a setup error when credentials are missing', async () => {
  const { main } = loadVoiceServiceModule();

  const result = await main({ text: 'test' });

  assert.equal(result.success, false);
  assert.match(result.message, /语音服务未配置/);
});

test('voice service sends text to Tencent Cloud TTS and returns base64 audio', async () => {
  const { main, getTtsClientConfig, getCapturedTtsRequest } =
    loadVoiceServiceModule({
      env: {
        TENCENTCLOUD_SECRETID: 'secret-id',
        TENCENTCLOUD_SECRETKEY: 'secret-key',
        TENCENTCLOUD_SESSIONTOKEN: 'secret-token',
        TENCENT_TTS_REGION: 'ap-guangzhou',
        TENCENT_TTS_VOICE_TYPE: '101001',
        TENCENT_TTS_CODEC: 'mp3',
      },
    });

  const result = await main({ text: 'play this text' });

  assert.equal(result.success, true);
  assert.equal(result.audio, 'YmFzZTY0LWF1ZGlv');
  assert.equal(result.audioType, 'mp3');
  assert.equal(getTtsClientConfig().credential.secretId, 'secret-id');
  assert.equal(getTtsClientConfig().credential.secretKey, 'secret-key');
  assert.equal(getTtsClientConfig().credential.token, 'secret-token');
  assert.equal(getTtsClientConfig().region, 'ap-guangzhou');
  assert.equal(getCapturedTtsRequest().Text, 'play this text');
  assert.equal(getCapturedTtsRequest().SessionId, 'tts-1');
  assert.equal(getCapturedTtsRequest().VoiceType, 101001);
  assert.equal(getCapturedTtsRequest().Codec, 'mp3');
});

test('voice service surfaces a permission hint for unauthorized TTS calls', async () => {
  const { main } = loadVoiceServiceModule({
    env: {
      TENCENTCLOUD_SECRETID: 'secret-id',
      TENCENTCLOUD_SECRETKEY: 'secret-key',
    },
    ttsError: {
      code: 'AuthFailure.UnauthorizedOperation',
      message:
        'you are not authorized to perform operation (tts:TextToVoice) resource (*) has no permission',
    },
  });

  const result = await main({ text: 'test' });

  assert.equal(result.success, false);
  assert.match(result.message, /tts:TextToVoice/);
});

test('voice service can transcribe uploaded speech through Tencent Cloud ASR', async () => {
  const {
    main,
    getCapturedTempURLRequest,
    getCapturedAsrRequest,
    getAsrClientConfig,
  } = loadVoiceServiceModule({
    env: {
      TENCENT_SECRET_ID: 'secret-id',
      TENCENT_SECRET_KEY: 'secret-key',
      TENCENT_TTS_REGION: 'ap-guangzhou',
    },
  });

  const result = await main({
    action: 'speechToText',
    fileID: 'cloud://demo/voice.pcm',
  });

  assert.equal(result.success, true);
  assert.equal(result.text, 'recognized text');
  assert.deepEqual(Array.from(getCapturedTempURLRequest().fileList), [
    'cloud://demo/voice.pcm',
  ]);
  assert.equal(getCapturedAsrRequest().Url, 'https://example.com/audio.pcm');
  assert.equal(getCapturedAsrRequest().VoiceFormat, 'pcm');
  assert.equal(getAsrClientConfig().credential.secretId, 'secret-id');
  assert.equal(getAsrClientConfig().credential.secretKey, 'secret-key');
  assert.equal(getAsrClientConfig().region, 'ap-guangzhou');
});

test('voice service surfaces an ASR permission hint for speech-to-text actions', async () => {
  const { main } = loadVoiceServiceModule({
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

  const result = await main({
    action: 'speechToText',
    fileID: 'cloud://demo/voice.pcm',
  });

  assert.equal(result.success, false);
  assert.match(result.message, /asr:SentenceRecognition/);
});
