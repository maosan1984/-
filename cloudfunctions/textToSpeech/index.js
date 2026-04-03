const cloud = require('wx-server-sdk');
const { asr } = require('tencentcloud-sdk-nodejs-asr');
const { tts } = require('tencentcloud-sdk-nodejs-tts');

const AsrClient = asr.v20190614.Client;
const TtsClient = tts.v20190823.Client;

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

let sessionCounter = 0;

function getCredentials() {
  const explicitSecretId = process.env.TENCENT_SECRET_ID || '';
  const explicitSecretKey = process.env.TENCENT_SECRET_KEY || '';

  if (explicitSecretId && explicitSecretKey) {
    return {
      secretId: explicitSecretId,
      secretKey: explicitSecretKey,
      token: process.env.TENCENT_TOKEN || '',
    };
  }

  return {
    secretId: process.env.TENCENTCLOUD_SECRETID || '',
    secretKey: process.env.TENCENTCLOUD_SECRETKEY || '',
    token: process.env.TENCENTCLOUD_SESSIONTOKEN || '',
  };
}

function getRegion() {
  return process.env.TENCENT_TTS_REGION || 'ap-guangzhou';
}

function getAsrRegion() {
  return process.env.TENCENT_ASR_REGION || getRegion();
}

function ensureCredentials() {
  const { secretId, secretKey } = getCredentials();

  if (!secretId || !secretKey) {
    return {
      success: false,
      message:
        '语音服务未配置，请设置长期密钥，或给云函数运行角色开放语音接口权限',
    };
  }

  return null;
}

function createBaseConfig() {
  const { secretId, secretKey, token } = getCredentials();

  const credential = {
    secretId,
    secretKey,
  };

  if (token) {
    credential.token = token;
  }

  return {
    credential,
    region: getRegion(),
    profile: {
      httpProfile: {
        endpoint: 'tts.tencentcloudapi.com',
      },
    },
  };
}

function getTtsClient() {
  return new TtsClient(createBaseConfig());
}

function getAsrClient() {
  return new AsrClient({
    ...createBaseConfig(),
    region: getAsrRegion(),
    profile: {
      httpProfile: {
        endpoint: 'asr.tencentcloudapi.com',
      },
    },
  });
}

function nextSessionId() {
  sessionCounter += 1;
  return `tts-${sessionCounter}`;
}

function buildTtsRequest(text) {
  const voiceType = Number(process.env.TENCENT_TTS_VOICE_TYPE || 101001);
  const codec = process.env.TENCENT_TTS_CODEC || 'mp3';

  return {
    Text: text,
    SessionId: nextSessionId(),
    VoiceType: voiceType,
    Codec: codec,
  };
}

function buildAsrRequest(url) {
  return {
    ProjectId: Number(process.env.TENCENT_ASR_PROJECT_ID || 0),
    SubServiceType: 2,
    EngSerViceType: process.env.TENCENT_ASR_ENGINE || '16k_zh',
    SourceType: 0,
    Url: url,
    VoiceFormat: process.env.TENCENT_ASR_FORMAT || 'pcm',
    UsrAudioKey: nextSessionId(),
    DataLen: 0,
    FilterDirty: 0,
    FilterModal: 0,
    FilterPunc: 0,
    ConvertNumMode: 1,
    WordInfo: 0,
  };
}

function buildTtsErrorMessage(error) {
  const message = error?.message || '';
  const code = error?.code || '';

  if (
    code === 'AuthFailure.UnauthorizedOperation' ||
    /not authorized|no permission|UnauthorizedOperation/i.test(message)
  ) {
    return '云函数角色缺少语音合成权限，请开放 tts:TextToVoice';
  }

  if (message.includes('secret')) {
    return 'TTS 凭证错误，请检查 TENCENT_SECRET_ID 和 TENCENT_SECRET_KEY';
  }

  if (message.includes('Text')) {
    return '语音播报文本无效，请缩短内容后重试';
  }

  return '腾讯云语音合成失败，请检查 TTS 服务配置';
}

function buildAsrErrorMessage(error) {
  const message = error?.message || '';
  const code = error?.code || '';

  if (
    code === 'AuthFailure.UnauthorizedOperation' ||
    /not authorized|no permission|UnauthorizedOperation/i.test(message)
  ) {
    return '云函数角色缺少语音识别权限，请开放 asr:SentenceRecognition';
  }

  if (message.includes('secret')) {
    return '语音识别凭证错误，请检查 TENCENT_SECRET_ID 和 TENCENT_SECRET_KEY';
  }

  if (message.includes('VoiceFormat') || message.includes('AudioFormat')) {
    return '语音格式不支持，请检查录音格式配置';
  }

  if (message.includes('Url') || message.includes('下载')) {
    return '语音文件读取失败，请稍后重试';
  }

  return '腾讯云语音识别失败，请检查 ASR 服务配置';
}

async function resolveTempFileURL(fileID) {
  const tempRes = await cloud.getTempFileURL({
    fileList: [fileID],
  });

  const fileItem = tempRes?.fileList?.[0];
  const tempFileURL = fileItem?.tempFileURL || fileItem?.tempFileUrl;

  if (!tempFileURL) {
    throw new Error('无法获取语音文件临时链接');
  }

  return tempFileURL;
}

async function speechToText(event) {
  const fileID = (event.fileID || '').trim();
  const directUrl = (event.url || '').trim();

  if (!fileID && !directUrl) {
    return {
      success: false,
      message: '缺少语音文件',
    };
  }

  try {
    const url = directUrl || (await resolveTempFileURL(fileID));
    const client = getAsrClient();
    const request = buildAsrRequest(url);
    const response = await client.SentenceRecognition(request);
    const text = (response?.Result || '').trim();

    if (!text) {
      return {
        success: false,
        message: '未识别到有效语音内容',
      };
    }

    return {
      success: true,
      text,
    };
  } catch (error) {
    console.error('textToSpeech speechToText failed', error);
    return {
      success: false,
      message: buildAsrErrorMessage(error),
    };
  }
}

async function textToSpeech(event) {
  const text = (event.text || '').trim();

  if (!text) {
    return {
      success: false,
      message: '缺少要播报的文本',
    };
  }

  try {
    const client = getTtsClient();
    const request = buildTtsRequest(text);
    const response = await client.TextToVoice(request);
    const audio = response?.Audio || '';

    if (!audio) {
      return {
        success: false,
        message: '腾讯云语音合成没有返回音频数据',
      };
    }

    return {
      success: true,
      audio,
      audioType: request.Codec,
    };
  } catch (error) {
    console.error('textToSpeech failed', error);
    return {
      success: false,
      message: buildTtsErrorMessage(error),
    };
  }
}

exports.main = async (event = {}) => {
  const credentialsError = ensureCredentials();
  if (credentialsError) {
    return credentialsError;
  }

  if (event.action === 'speechToText') {
    return speechToText(event);
  }

  return textToSpeech(event);
};
