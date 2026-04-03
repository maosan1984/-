const cloud = require('wx-server-sdk');
const crypto = require('node:crypto');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

function getEnvConfig() {
  return {
    appId:
      process.env.TENCENT_ASR_APP_ID ||
      process.env.TENCENTCLOUD_ASR_APPID ||
      '',
    secretId:
      process.env.TENCENT_SECRET_ID ||
      process.env.TENCENTCLOUD_SECRETID ||
      '',
    secretKey:
      process.env.TENCENT_SECRET_KEY ||
      process.env.TENCENTCLOUD_SECRETKEY ||
      '',
    engineModelType: process.env.TENCENT_REALTIME_ASR_ENGINE || '16k_zh',
    needVad: Number(process.env.TENCENT_REALTIME_ASR_NEEDVAD || 1),
  };
}

function buildErrorMessage() {
  return (
    '实时语音识别未配置，请在云函数环境变量中设置 ' +
    'TENCENT_ASR_APP_ID、TENCENT_SECRET_ID、TENCENT_SECRET_KEY'
  );
}

function buildSignedUrl({
  appId,
  secretId,
  secretKey,
  voiceId,
  engineModelType,
  needVad,
  timestamp,
  expired,
  nonce,
}) {
  const params = {
    convert_num_mode: 1,
    engine_model_type: engineModelType,
    expired,
    filter_dirty: 0,
    filter_modal: 0,
    filter_punc: 0,
    needvad: needVad,
    nonce,
    secretid: secretId,
    timestamp,
    voice_format: 1,
    voice_id: voiceId,
  };

  const query = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  const signSource = `asr.cloud.tencent.com/asr/v2/${appId}?${query}`;
  const signature = encodeURIComponent(
    crypto.createHmac('sha1', secretKey).update(signSource).digest('base64')
  );

  return `wss://asr.cloud.tencent.com/asr/v2/${appId}?${query}&signature=${signature}`;
}

exports.main = async (event = {}) => {
  const { appId, secretId, secretKey, engineModelType, needVad } = getEnvConfig();
  const voiceId = String(event.voiceId || '').trim();

  if (!appId || !secretId || !secretKey) {
    return {
      success: false,
      message: buildErrorMessage(),
    };
  }

  if (!voiceId) {
    return {
      success: false,
      message: '缺少 voiceId，无法创建实时语音识别连接',
    };
  }

  const timestamp = Number(event.timestamp || Math.floor(Date.now() / 1000));
  const expired = Number(event.expired || timestamp + 60);
  const nonce = Number(event.nonce || Date.now());

  return {
    success: true,
    voiceId,
    url: buildSignedUrl({
      appId,
      secretId,
      secretKey,
      voiceId,
      engineModelType,
      needVad,
      timestamp,
      expired,
      nonce,
    }),
  };
};
