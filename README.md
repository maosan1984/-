# 吵一架

一个基于微信小程序和腾讯云云函数的 AI 争论模拟器。当前主流程已经包含首页选类目、角色选择、风格强度设置、聊天对抗、战绩展示，以及语音输入和语音播报。

## 当前架构

- 小程序前端：`miniprogram/`
- 云函数：
  - `generateReply`：调用 DeepSeek 生成对抗回复，并做基础安全兜底
  - `speechToText`：腾讯云 ASR 语音识别
  - `textToSpeech`：腾讯云 TTS 语音播报
  - `createRealtimeAsrSession`：预留的实时语音识别签名会话
- 测试：`tests/`

## 开发命令

```bash
npm test
```

## 云函数环境变量

### `generateReply`

- `DEEPSEEK_API_KEY`

### `speechToText`

- `TENCENT_SECRET_ID`
- `TENCENT_SECRET_KEY`
- `TENCENT_ASR_ENGINE`，默认 `16k_zh`
- `TENCENT_ASR_FORMAT`，默认 `pcm`
- `TENCENT_ASR_REGION`，可选，默认 `ap-guangzhou`

### `textToSpeech`

- `TENCENT_SECRET_ID`
- `TENCENT_SECRET_KEY`
- `TENCENT_TTS_REGION`，默认 `ap-guangzhou`
- `TENCENT_TTS_VOICE_TYPE`，默认 `101001`
- `TENCENT_TTS_CODEC`，默认 `mp3`

### `createRealtimeAsrSession`

- `TENCENT_ASR_APP_ID`
- `TENCENT_SECRET_ID`
- `TENCENT_SECRET_KEY`
- `TENCENT_REALTIME_ASR_ENGINE`

## 小程序环境配置

`miniprogram/app.js` 会优先读取 `miniprogram/envList.js` 中的第一个环境配置；如果没有配置环境，会使用当前开发工具里的默认云环境，不再写死单一环境 ID。

## 目前这轮整改的重点

- 语音识别统一走 `speechToText`
- `textToSpeech` 回归纯 TTS 职责
- 聊天页识别完成后自动清理云端上传的录音文件
- `generateReply` 补一层安全提示和危险输出回退
