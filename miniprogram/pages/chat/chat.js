﻿// chat.js
const {
  ROLE_META,
  DEFAULT_ROLE_ID,
  isValidRole
} = require('../../config/roles');

const openingLinesDB = {
  huabing: [
    '老板，您画的饼太大，我消化不良了',
    '上次说的年终奖，是打算明年发吗？',
    '您的承诺我都记着呢，要不要对一下账？',
    '这饼画得，我都快撑死了',
    '升职的事，您是不是忘了？'
  ],
  yazha: [
    '加班费是不是该结一下了？',
    '996是福报，那您怎么不一起福报？',
    '我的身体快熬不住了',
    '家人都快不认识我了',
    '这是加班还是卖命？'
  ],
  pua: [
    '您除了打压还会别的吗？',
    '我是不是真的一无是处？',
    '您这么厉害，怎么不自己做？',
    '我的自信都被您摧毁了',
    '您这是为我好还是在发泄？'
  ],
  koumen: [
    '上次的饭钱还没A呢',
    '您的钱包是焊死了吗？',
    '下次是哪次？改天是哪天？',
    '人情往来是单向的吗？',
    '您这占便宜没够啊？'
  ],
  shuiguo: [
    '这锅我不背',
    '出事就找不到人了？',
    '邮件记录我都留着呢',
    '平时抢功第一名',
    '甩锅甩得挺自然啊？'
  ],
  qianggong: [
    '项目是我做的，您呢？',
    '汇报时您怎么成主角了？',
    '代码提交记录不会说谎',
    '您连项目名字都念不对',
    '摘桃子摘得很开心？'
  ],
  lengbao: [
    '您这是冷暴力知道吗？',
    '轮回消息很有意思？',
    '沟通是两个人的事',
    '您手断了不能打字？',
    '冰箱成精了都没您冷'
  ],
  shuangbiao: [
    '驰名双标就是您吧？',
    '您迟到没事我迟到扣钱？',
    '两套标准玩得挺溜啊',
    '严于律人宽于待己？',
    '您的错是误会我的错是不可原谅？'
  ],
  buhui: [
    '您忙到回个表情的时间都没有？',
    '手机是摆设吗？',
    '已读不回很酷？',
    '感情是两个人的事',
    '您这是冷暴力'
  ],
  baipiao: [
    '知识付费时代了',
    '设计师的时间不值钱？',
    '方案给了人没了',
    '尊重一下劳动成果',
    '先款后货懂吗？'
  ],
  xiugai: [
    '改100版说第一版好？',
    '您的审美是量子态？',
    '设计费按版收费',
    '第一版早就删了',
    '改到怀疑人生'
  ],
  yajia: [
    '一分钱一分货',
    '预算和需求的差距',
    '菜市场买菜呢？',
    '免费的最贵懂吗？',
    '尊重一下专业价值'
  ]
};

const styleNames = {
  yinyang: '阴阳怪气',
  luoji: '逻辑碾压',
  gaoqing: '高情商怼人',
  leng: '冷静杀'
};

const levelNames = {
  low: '温和',
  medium: '正常',
  high: '火力全开'
};

function normalizeRecognizedText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function composeDraftText(baseText, transcript) {
  const base = normalizeRecognizedText(baseText);
  const current = normalizeRecognizedText(transcript);

  if (!base) {
    return current;
  }

  if (!current) {
    return base;
  }

  return `${base}${current}`;
}

function isMissingCloudFunctionError(error) {
  const message = error?.message || '';
  return (
    /FunctionName parameter could not be found/i.test(message) ||
    /FUNCTION_NOT_FOUND/i.test(message) ||
    /errCode:\s*-501000/i.test(message)
  );
}

function buildSpeechRecognitionFailureToast(error) {
  if (isMissingCloudFunctionError(error)) {
    return '当前云环境缺少 speechToText，请部署最新云函数或切换到正确环境';
  }

  return `识别失败:${error?.message || ''}`;
}

function shouldFallbackToLegacySpeechRecognition(result) {
  const message = String(result?.message || '');
  return /asr:SentenceRecognition|缺少语音识别权限|UnauthorizedOperation/i.test(message);
}

function shouldFallbackToSeparatedSpeechRecognition(result) {
  const message = String(result?.message || '');
  return /已拆分为独立云函数|请改用\s*speechToText|改用\s*speechToText/i.test(message);
}

function shouldDisableRealtimeRecognition(error) {
  const message = String(error?.message || error?.errMsg || '');
  return /url not in domain list|不在.*域名|合法域名/i.test(message);
}

function isPrivacyScopeUndeclaredError(error) {
  const message = String(error?.message || error?.errMsg || '');
  return /privacy agreement|privacy api banned/i.test(message);
}

function isPrivacyAuthorizationRejected(error) {
  const message = String(error?.message || error?.errMsg || '');
  return /privacy permission is not authorized|authorize.*deny|auth deny|用户拒绝/i.test(message);
}

function buildPrivacyAuthorizationFailureMessage(error) {
  if (isPrivacyScopeUndeclaredError(error)) {
    return '正式版需先在后台隐私指引里声明录音/麦克风用途';
  }

  if (isPrivacyAuthorizationRejected(error)) {
    return '需先同意隐私授权后才能使用语音输入';
  }

  return '语音功能需先完成隐私授权';
}

Page({
  data: {
    role: '',
    style: 'yinyang',
    level: 'medium',
    roleInfo: {},
    styleName: '阴阳怪气',
    levelName: '正常',
    messages: [],
    inputValue: '',
    showOpeningTip: true,
    openingLines: [],
    scrollToView: '',
    battleCount: 0,
    totalDamage: 0,
    isReplying: false,
    isVoiceMode: false,
    isConnectingVoice: false,
    isRecording: false,
    isTranscribing: false,
    recordTime: 0
  },

  recorderManager: null,
  asrSocketTask: null,
  audioContext: null,
  speechFilePath: '',
  isPreparingRecord: false,
  pendingStopRecord: false,
  isRecognitionReady: false,
  hasRecognitionError: false,
  hasSentRecognitionEnd: false,
  shouldIgnoreSocketClose: false,
  isVoiceTouchActive: false,
  preferRealtimeRecognition: false,
  isRealtimeRecognitionDisabled: false,
  speechRecognitionBackend: 'auto',
  recognitionSegments: null,
  recognitionBaseText: '',
  currentVoiceId: '',
  currentVoiceMode: '',
  recognitionEndTimer: null,

  onLoad() {
    this.preferRealtimeRecognition = false;
    this.speechRecognitionBackend = 'legacy';

    const storedRole = wx.getStorageSync('selected_role') || DEFAULT_ROLE_ID;
    const role = isValidRole(storedRole) ? storedRole : DEFAULT_ROLE_ID;

    if (role !== storedRole) {
      wx.setStorageSync('selected_role', role);
    }
    const style = wx.getStorageSync('selected_style') || 'yinyang';
    const level = wx.getStorageSync('selected_level') || 'medium';

    this.setData({
      role,
      style,
      level,
      roleInfo: ROLE_META[role] || ROLE_META[DEFAULT_ROLE_ID],
      styleName: styleNames[style] || '阴阳怪气',
      levelName: levelNames[level] || '正常'
    });

    this.refreshOpeningLines();
    this.initSpeechPlayer();
    this.initRecorder();
  },

  onUnload() {
    this.stopRecordTimer();
    this.cleanupRecognitionSession({
      skipSetData: true,
      preserveDraft: true,
    });
    this.destroySpeechPlayer();
  },

  initSpeechPlayer() {
    if (this.audioContext || typeof wx.createInnerAudioContext !== 'function') {
      return;
    }

    this.audioContext = wx.createInnerAudioContext();
    this.audioContext.obeyMuteSwitch = false;
  },

  destroySpeechPlayer() {
    if (!this.audioContext) {
      this.cleanupSpeechFile();
      return;
    }

    this.audioContext.stop();
    this.audioContext.destroy();
    this.audioContext = null;
    this.cleanupSpeechFile();
  },

  speakReplies(reply) {
    const speechText = Array.isArray(reply)
      ? reply.filter(Boolean).join(' ')
      : reply;

    return this.speakText(speechText);
  },

  speakText(text) {
    const content = (text || '').trim();
    if (!content) {
      return Promise.resolve(false);
    }

    this.initSpeechPlayer();
    if (!this.audioContext) {
      return Promise.resolve(false);
    }

    return wx.cloud.callFunction({
      name: 'textToSpeech',
      data: { text: content }
    }).then((res) => {
      if (!res.result || !res.result.success) {
        throw new Error(res.result?.message || '语音播报失败');
      }

      return this.writeSpeechAudioFile(res.result.audio, res.result.audioType);
    }).then((filePath) => {
      this.audioContext.stop();
      this.audioContext.src = filePath;
      this.audioContext.play();
      return filePath;
    }).catch((error) => {
      console.error('语音播报失败', error);
      wx.showToast({
        title: (error?.message || '语音播报失败').slice(0, 20),
        icon: 'none'
      });
      return false;
    });
  },

  writeSpeechAudioFile(audioBase64, audioType = 'mp3') {
    const content = (audioBase64 || '').trim();
    if (!content) {
      return Promise.reject(new Error('语音音频为空'));
    }

    const extension = (audioType || 'mp3').toLowerCase();
    const fsManager = wx.getFileSystemManager();
    const filePath = `${wx.env.USER_DATA_PATH}/tts-${Date.now()}.${extension}`;

    this.cleanupSpeechFile();

    return new Promise((resolve, reject) => {
      fsManager.writeFile({
        filePath,
        data: content,
        encoding: 'base64',
        success: () => {
          this.speechFilePath = filePath;
          resolve(filePath);
        },
        fail: reject
      });
    });
  },

  cleanupSpeechFile() {
    if (!this.speechFilePath) {
      return;
    }

    const oldFilePath = this.speechFilePath;
    this.speechFilePath = '';

    if (typeof wx.getFileSystemManager !== 'function') {
      return;
    }

    try {
      wx.getFileSystemManager().unlink({
        filePath: oldFilePath,
        fail: () => {}
      });
    } catch (error) {
      console.warn('清理语音缓存失败', error);
    }
  },

  initRecorder() {
    this.recorderManager = wx.getRecorderManager();

    this.recorderManager.onStart(() => {
      console.log('录音开始');
      this.isPreparingRecord = false;
      this.setData({
        isConnectingVoice: false,
        isRecording: true,
        isTranscribing: false,
        recordTime: 0
      });
      this.startRecordTimer();

       if (this.pendingStopRecord || !this.isVoiceTouchActive) {
        this.pendingStopRecord = false;
        this.stopRecord();
      }
    });

    this.recorderManager.onStop((res) => {
      console.log('录音结束', res);
      const isRealtimeMode = this.currentVoiceMode === 'realtime';

      if (this.hasRecognitionError) {
        this.stopRecordTimer();
        return;
      }

      this.isPreparingRecord = false;
      this.pendingStopRecord = false;
      this.isVoiceTouchActive = false;
      this.setData({ isRecording: false });
      this.stopRecordTimer();

      const isEmptyRecord =
        (!res.tempFilePath && !this.hasSentRecognitionEnd) ||
        Number(res.fileSize || 0) <= 0 ||
        (
          Number(res.duration || 0) < 300 &&
          !(isRealtimeMode ? this.getRecognizedText() : '')
        );

      if (isEmptyRecord) {
        this.cleanupRecognitionSession({ preserveDraft: true });
        wx.showToast({ title: '录音太短，请重试', icon: 'none' });
        return;
      }

      if (!isRealtimeMode) {
        this.cleanupRecognitionSession({ preserveDraft: true });
        this.processVoice(res.tempFilePath);
        return;
      }

      this.sendRecognitionEndSignal();
    });

    this.recorderManager.onError((err) => {
      console.error('录音错误', err);
      this.handleRecognitionFailure(err);
    });

    if (typeof this.recorderManager.onFrameRecorded === 'function') {
      this.recorderManager.onFrameRecorded((res) => {
        if (res && res.frameBuffer) {
          this.sendAudioFrame(res.frameBuffer);
        }

        if (res && res.isLastFrame) {
          this.sendRecognitionEndSignal();
        }
      });
    }
  },

  startRecordTimer() {
    this.recordTimer = setInterval(() => {
      this.setData({ recordTime: this.data.recordTime + 1 });
      if (this.data.recordTime >= 60) {
        this.stopRecord();
      }
    }, 1000);
  },

  stopRecordTimer() {
    if (this.recordTimer) {
      clearInterval(this.recordTimer);
      this.recordTimer = null;
    }
  },

  handleVoiceTouchStart() {
    if (this.data.isTranscribing || this.data.isConnectingVoice) {
      wx.showToast({ title: '识别中，请稍候', icon: 'none' });
      return;
    }

    this.isVoiceTouchActive = true;
    this.pendingStopRecord = false;
    this.startRecord();
  },

  handleVoiceTouchEnd() {
    this.isVoiceTouchActive = false;

    if (this.data.isRecording) {
      this.stopRecord();
      return;
    }

    this.pendingStopRecord = true;
  },

  handleVoiceTouchCancel() {
    this.handleVoiceTouchEnd();
  },

  ensurePrivacyAuthorization() {
    if (typeof wx.requirePrivacyAuthorize !== 'function') {
      return Promise.resolve(true);
    }

    return new Promise((resolve) => {
      wx.requirePrivacyAuthorize({
        success: () => {
          resolve(true);
        },
        fail: (error) => {
          console.warn('隐私授权失败', error);
          this.isPreparingRecord = false;
          wx.showToast({
            title: buildPrivacyAuthorizationFailureMessage(error).slice(0, 20),
            icon: 'none'
          });
          resolve(false);
        }
      });
    });
  },

  startRecord() {
    // 防止重复触发
    if (
      this.data.isRecording ||
      this.data.isTranscribing ||
      this.data.isConnectingVoice ||
      this.data.isReplying ||
      this.isPreparingRecord
    ) {
      console.log('已经在录音中，忽略');
      return Promise.resolve(false);
    }
    
    console.log('开始录音按钮被按下');
    this.isPreparingRecord = true;
    
    // 震动反馈
    wx.vibrateShort({ type: 'light' });

    return this.ensurePrivacyAuthorization().then((privacyAuthorized) => {
      if (!privacyAuthorized) {
        return false;
      }

      // 检查权限
      return new Promise((resolve) => {
        wx.getSetting({
          success: (res) => {
            console.log('权限状态:', res.authSetting);
            if (!res.authSetting['scope.record']) {
              wx.authorize({
                scope: 'scope.record',
                success: () => {
                  console.log('授权成功');
                  resolve(this.startVoiceRecognitionSession());
                },
                fail: (err) => {
                  console.error('授权失败:', err);
                  this.isPreparingRecord = false;
                  wx.showModal({
                    title: '需要录音权限',
                    content: '请在设置中开启录音权限',
                    success: (modalRes) => {
                      if (modalRes.confirm) {
                        wx.openSetting();
                      }
                    }
                  });
                  resolve(false);
                }
              });
              return;
            }

            resolve(this.startVoiceRecognitionSession());
          },
          fail: (err) => {
            console.error('获取权限设置失败:', err);
            this.isPreparingRecord = false;
            resolve(false);
          }
        });
      });
    });
  },

  shouldUseRealtimeRecognition() {
    return (
      this.preferRealtimeRecognition === true &&
      !this.isRealtimeRecognitionDisabled &&
      typeof wx.connectSocket === 'function' &&
      !!wx.cloud &&
      typeof wx.cloud.callFunction === 'function'
    );
  },

  startVoiceRecognitionSession() {
    if (this.shouldUseRealtimeRecognition()) {
      return this.startRealtimeRecognitionSession({ silentFailure: true }).then((started) => {
        if (started) {
          return true;
        }

        return this.startUploadRecognitionSession();
      });
    }

    return this.startUploadRecognitionSession();
  },

  startUploadRecognitionSession() {
    this.resetRecognitionState();
    this.currentVoiceMode = 'upload';

    this.setData({
      isConnectingVoice: false,
      isTranscribing: false,
      recordTime: 0,
      inputValue: this.recognitionBaseText,
    });

    this.doStartRecord();
    return true;
  },

  doStartRecord() {
    console.log('执行开始录音');
    const options = {
      duration: 60000,
      sampleRate: 16000,
      numberOfChannels: 1,
      encodeBitRate: 96000,
      format: 'PCM'
    };

    if (this.currentVoiceMode === 'realtime') {
      options.frameSize = 6.4;
    }

    try {
      this.recorderManager.start(options);
      console.log('录音start调用成功');
    } catch (err) {
      this.handleRecognitionFailure(err);
    }
  },

  stopRecord() {
    console.log('停止录音按钮被释放');
    if (!this.data.isRecording) {
      console.log('没有在录音，忽略');
      return;
    }
    this.recorderManager.stop();
  },

  resetRecognitionState() {
    this.recognitionSegments = {};
    this.recognitionBaseText = this.data.inputValue || '';
    this.currentVoiceId = '';
    this.currentVoiceMode = '';
    this.isRecognitionReady = false;
    this.hasRecognitionError = false;
    this.hasSentRecognitionEnd = false;
    this.shouldIgnoreSocketClose = false;

    if (this.recognitionEndTimer) {
      clearTimeout(this.recognitionEndTimer);
      this.recognitionEndTimer = null;
    }
  },

  buildVoiceId() {
    return `wx-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  },

  startRealtimeRecognitionSession(options = {}) {
    const { silentFailure = false } = options;
    this.resetRecognitionState();
    this.currentVoiceId = this.buildVoiceId();
    this.currentVoiceMode = 'realtime';

    this.setData({
      isConnectingVoice: true,
      isTranscribing: false,
      recordTime: 0,
      inputValue: this.recognitionBaseText,
    });

    return wx.cloud.callFunction({
      name: 'createRealtimeAsrSession',
      data: {
        voiceId: this.currentVoiceId,
      }
    }).then((res) => {
      if (!res.result || !res.result.success || !res.result.url) {
        throw new Error(res.result?.message || '语音识别启动失败');
      }

      this.currentVoiceId = res.result.voiceId || this.currentVoiceId;
      this.openRecognitionSocket(res.result.url);
      return true;
    }).catch((error) => {
      if (shouldDisableRealtimeRecognition(error)) {
        this.isRealtimeRecognitionDisabled = true;
      }

      if (silentFailure) {
        console.warn('实时语音识别启动失败，回退为上传识别', error);
        this.cleanupRecognitionSession({ preserveDraft: true });
        return false;
      }

      this.handleRecognitionFailure(error);
      return false;
    });
  },

  openRecognitionSocket(url) {
    if (typeof wx.connectSocket !== 'function') {
      throw new Error('当前基础库不支持语音识别连接');
    }

    this.asrSocketTask = wx.connectSocket({ url });
    const socketTask = this.asrSocketTask;

    socketTask.onOpen(() => {
      if (this.asrSocketTask !== socketTask) {
        return;
      }

      console.log('语音识别连接已打开');
    });

    socketTask.onMessage((res) => {
      if (this.asrSocketTask !== socketTask) {
        return;
      }

      this.handleRecognitionSocketMessage(res);
    });

    socketTask.onError((error) => {
      if (this.asrSocketTask !== socketTask) {
        return;
      }

      if (this.fallbackToUploadRecognition(error)) {
        return;
      }

      this.handleRecognitionFailure(error);
    });

    socketTask.onClose(() => {
      if (this.asrSocketTask !== socketTask) {
        return;
      }

      if (this.shouldIgnoreSocketClose) {
        this.shouldIgnoreSocketClose = false;
        return;
      }

      if (this.fallbackToUploadRecognition(new Error('语音识别连接已断开'))) {
        return;
      }

      if (this.data.isRecording || this.data.isTranscribing || this.isPreparingRecord) {
        this.handleRecognitionFailure(new Error('语音识别连接已断开'));
      }
    });
  },

  fallbackToUploadRecognition(error) {
    const canFallback =
      this.currentVoiceMode === 'realtime' &&
      !this.isRecognitionReady &&
      !this.data.isRecording &&
      !this.data.isTranscribing;

    if (!canFallback) {
      return false;
    }

    const touchActive = this.isVoiceTouchActive;
    const pendingStop = this.pendingStopRecord;
    const preparingRecord = this.isPreparingRecord;

    if (shouldDisableRealtimeRecognition(error)) {
      this.isRealtimeRecognitionDisabled = true;
    }

    console.warn('实时语音识别不可用，回退为上传识别', error);
    this.cleanupRecognitionSession({ preserveDraft: true });
    this.isVoiceTouchActive = touchActive;
    this.pendingStopRecord = pendingStop;
    this.isPreparingRecord = preparingRecord;

    return this.startUploadRecognitionSession();
  },

  handleRecognitionSocketMessage(res) {
    let payload = res && res.data;

    if (typeof payload === 'string') {
      try {
        payload = JSON.parse(payload);
      } catch (error) {
        console.warn('无法解析语音识别消息', payload);
        return;
      }
    }

    if (!payload) {
      return;
    }

    if (payload.code && payload.code !== 0) {
      this.handleRecognitionFailure(new Error(payload.message || '语音识别失败'));
      return;
    }

    if (!this.isRecognitionReady) {
      this.isRecognitionReady = true;
      this.doStartRecord();
    }

    if (payload.result) {
      this.applyRecognitionResult(payload.result);
    }

    if (payload.final === 1) {
      this.finishVoiceInput();
    }
  },

  applyRecognitionResult(result) {
    if (!result) {
      return;
    }

    const index = Number(result.index || 0);
    const text = normalizeRecognizedText(result.voice_text_str);
    const sliceType = Number(result.slice_type);
    const current = this.recognitionSegments[index] || {
      finalText: '',
      interimText: '',
    };

    if (sliceType === 2) {
      current.finalText = text;
      current.interimText = '';
    } else {
      current.interimText = text;
    }

    this.recognitionSegments[index] = current;
    this.setData({
      inputValue: this.getRecognizedText(),
    });
  },

  getRecognizedText() {
    const segments = this.recognitionSegments || {};
    const transcript = Object.keys(segments)
      .sort((left, right) => Number(left) - Number(right))
      .map((key) => {
        const item = segments[key] || {};
        return item.finalText || item.interimText || '';
      })
      .join('');

    return composeDraftText(this.recognitionBaseText, transcript);
  },

  sendAudioFrame(frameBuffer) {
    if (!frameBuffer || !this.asrSocketTask || !this.isRecognitionReady || this.hasSentRecognitionEnd) {
      return;
    }

    this.asrSocketTask.send({
      data: frameBuffer,
      fail: (error) => {
        this.handleRecognitionFailure(error);
      }
    });
  },

  sendRecognitionEndSignal() {
    if (this.hasSentRecognitionEnd) {
      return;
    }

    this.hasSentRecognitionEnd = true;
    this.setData({
      isRecording: false,
      isConnectingVoice: false,
      isTranscribing: true,
    });

    if (!this.asrSocketTask) {
      this.finishVoiceInput();
      return;
    }

    this.asrSocketTask.send({
      data: JSON.stringify({ type: 'end' }),
      success: () => {
        this.recognitionEndTimer = setTimeout(() => {
          this.finishVoiceInput();
        }, 5000);
      },
      fail: (error) => {
        this.handleRecognitionFailure(error);
      }
    });
  },

  async finishVoiceInput() {
    const text = normalizeRecognizedText(this.getRecognizedText());

    this.cleanupRecognitionSession({
      preserveDraft: !text,
    });

    if (!text) {
      wx.showToast({ title: '没听清，再说一次', icon: 'none' });
      return false;
    }

    const submitted = this.submitUserMessage(text);

    if (!submitted) {
      this.setData({ inputValue: text });
    }

    return submitted;
  },

  cleanupRecognitionSession(options = {}) {
    const { skipSetData = false, preserveDraft = false } = options;

    if (this.recognitionEndTimer) {
      clearTimeout(this.recognitionEndTimer);
      this.recognitionEndTimer = null;
    }

    if (this.asrSocketTask) {
      const socketTask = this.asrSocketTask;
      this.asrSocketTask = null;
      this.shouldIgnoreSocketClose = true;
      try {
        socketTask.close({});
      } catch (error) {
        console.warn('关闭语音识别连接失败', error);
        this.shouldIgnoreSocketClose = false;
      }
    }

    this.stopRecordTimer();
    this.isPreparingRecord = false;
    this.pendingStopRecord = false;
    this.isVoiceTouchActive = false;
    this.isRecognitionReady = false;
    this.hasSentRecognitionEnd = false;
    this.currentVoiceId = '';
    this.currentVoiceMode = '';
    this.recognitionSegments = {};

    if (!skipSetData) {
      this.setData({
        isConnectingVoice: false,
        isRecording: false,
        isTranscribing: false,
        recordTime: 0,
        inputValue: preserveDraft ? (this.recognitionBaseText || '') : this.data.inputValue,
      });
    }
  },

  handleRecognitionFailure(error) {
    if (this.hasRecognitionError) {
      return false;
    }

    this.hasRecognitionError = true;
    console.error('语音识别失败', error);

    try {
      if (this.data.isRecording && this.recorderManager) {
        this.recorderManager.stop();
      }
    } catch (stopError) {
      console.warn('停止录音失败', stopError);
    }

    const message =
      error?.message ||
      error?.errMsg ||
      '语音识别失败，请重试';

    this.cleanupRecognitionSession({ preserveDraft: true });
    wx.showToast({
      title: String(message).slice(0, 20),
      icon: 'none'
    });

    return false;
  },

  processVoice(filePath) {
    console.log('开始处理语音，文件路径:', filePath);
    if (!filePath) {
      wx.showToast({ title: '录音失败，请重试', icon: 'none' });
      return;
    }

    this.setData({
      isTranscribing: true,
      showOpeningTip: false,
    });
    wx.showLoading({ title: '识别中...' });

    // 上传文件到云存储（带重试）
    const cloudPath = `voice/${Date.now()}.pcm`;
    console.log('上传云路径:', cloudPath);
    
    this.uploadWithRetry(filePath, cloudPath, 3);
  },

  // 带重试的上传
  uploadWithRetry(filePath, cloudPath, maxRetries) {
    let attempt = 0;
    
    const tryUpload = () => {
      attempt++;
      console.log(`第${attempt}次尝试上传...`);
      
      wx.cloud.uploadFile({
        cloudPath,
        filePath,
        success: (uploadRes) => {
          console.log('上传成功', uploadRes);
          this.callSpeechToText(uploadRes.fileID);
        },
        fail: (err) => {
          console.error(`第${attempt}次上传失败:`, err);
          if (attempt < maxRetries) {
            console.log('准备重试...');
            setTimeout(tryUpload, 1000); // 1秒后重试
          } else {
            wx.hideLoading();
            this.setData({ isTranscribing: false });
            console.error('上传失败，已达最大重试次数');
            wx.showToast({ title: '上传失败，请检查网络', icon: 'none' });
          }
        }
      });
    };
    
    tryUpload();
  },

  // 调用语音识别
  callSpeechToText(fileID) {
    let usedLegacyFallback = false;
    let legacyFallbackReason = '';
    const preferredBackend = this.speechRecognitionBackend;

    const handleRecognitionResult = (res) => {
      console.log('云函数返回:', res);
      if (res.result && res.result.success) {
        const recognizedText = normalizeRecognizedText(res.result.text);
        const text = composeDraftText(this.recognitionBaseText, recognizedText);
        if (text) {
          this.submitUserMessage(text);
        } else {
          wx.showToast({ title: '未识别到语音', icon: 'none' });
        }
        return;
      }

      if (
        usedLegacyFallback &&
        legacyFallbackReason !== 'missing-function' &&
        shouldFallbackToSeparatedSpeechRecognition(res.result)
      ) {
        legacyFallbackReason = 'split';
        this.speechRecognitionBackend = 'separate';
        console.warn('统一语音服务提示 speechToText 独立部署，切换到 speechToText 识别链路');
        return callSeparatedSpeechRecognition().then(handleRecognitionResult);
      }

      if (
        !usedLegacyFallback &&
        shouldFallbackToLegacySpeechRecognition(res.result)
      ) {
        usedLegacyFallback = true;
        legacyFallbackReason = 'permission';
        this.speechRecognitionBackend = 'legacy';
        console.warn('speechToText 权限不足，尝试兼容旧版 textToSpeech 识别链路');
        return callLegacySpeechRecognition().then(handleRecognitionResult);
      }

      const fallbackMessage = legacyFallbackReason === 'missing-function'
        ? '当前云环境缺少 speechToText，请部署最新云函数或切换到正确环境'
        : (res.result?.message || '识别失败');
      console.error('识别失败:', res.result);
      wx.showToast({ title: fallbackMessage, icon: 'none' });
    };

    const callLegacySpeechRecognition = () => wx.cloud.callFunction({
      name: 'textToSpeech',
      data: {
        action: 'speechToText',
        fileID
      }
    });

    const callSeparatedSpeechRecognition = () => wx.cloud.callFunction({
      name: 'speechToText',
      data: {
        fileID
      }
    });

    const callPrimarySpeechRecognition = () => {
      if (preferredBackend === 'legacy') {
        usedLegacyFallback = true;
        return callLegacySpeechRecognition();
      }

      return callSeparatedSpeechRecognition().catch((error) => {
        if (!isMissingCloudFunctionError(error)) {
          throw error;
        }

        usedLegacyFallback = true;
        legacyFallbackReason = 'missing-function';
        this.speechRecognitionBackend = 'legacy';
        console.warn('speechToText 云函数缺失，尝试兼容旧版 textToSpeech 识别链路');
        return callLegacySpeechRecognition();
      });
    };

    return callPrimarySpeechRecognition().then(handleRecognitionResult).catch(err => {
      console.error('语音识别失败', err);
      wx.showToast({ title: buildSpeechRecognitionFailureToast(err), icon: 'none' });
    }).finally(() => {
      this.cleanupUploadedVoiceFile(fileID);
      wx.hideLoading();
      this.setData({ isTranscribing: false });
    });
  },

  cleanupUploadedVoiceFile(fileID) {
    if (!fileID || !wx.cloud || typeof wx.cloud.deleteFile !== 'function') {
      return Promise.resolve(false);
    }

    return wx.cloud.deleteFile({
      fileList: [fileID]
    }).catch((error) => {
      console.warn('清理云端语音文件失败', error);
      return false;
    });
  },

  refreshOpeningLines() {
    const { role } = this.data;
    const lines = openingLinesDB[role] || openingLinesDB[DEFAULT_ROLE_ID];
    const shuffled = [...lines].sort(() => 0.5 - Math.random());
    this.setData({
      openingLines: shuffled.slice(0, 3)
    });
  },

  showOpeningTip() {
    this.setData({ showOpeningTip: true });
  },

  hideOpeningTip() {
    this.setData({ showOpeningTip: false });
  },

  toggleVoiceMode() {
    if (this.data.isRecording || this.data.isConnectingVoice || this.data.isTranscribing) {
      wx.showToast({
        title: '语音处理中，请稍候',
        icon: 'none'
      });
      return;
    }

    const nextVoiceMode = !this.data.isVoiceMode;
    this.setData({
      isVoiceMode: nextVoiceMode
    });

    if (nextVoiceMode) {
      wx.showToast({
        title: '按住说话',
        icon: 'none'
      });
    }
  },

  useOpeningLine(e) {
    const text = e.currentTarget.dataset.text;
    this.submitUserMessage(text);
  },

  onInput(e) {
    this.setData({ inputValue: e.detail.value });
  },

  buildContinuePrompt() {
    const speakerName = this.data.roleInfo?.name || '对方';
    const transcript = (this.data.messages || [])
      .slice(-4)
      .map((message) => {
        const label = message.type === 'user' ? '用户' : speakerName;
        return `${label}：${message.content}`;
      })
      .join('\n');

    if (!transcript) {
      return '继续回应这一轮争论，保持刚才的语气和立场，不要重复原话。';
    }

    return `基于下面这段刚刚发生的争论继续回应，保持你刚才的语气和立场，不要重复原话，也不要总结成建议：\n${transcript}`;
  },

  appendAiReplies(reply, damage) {
    const safeReply = Array.isArray(reply)
      ? reply.filter(Boolean)
      : [reply].filter(Boolean);
    const aiMessages = safeReply.map((content) => ({
      type: 'ai',
      content,
      damage
    }));

    return new Promise((resolve) => {
      this.setData({
        messages: [...(this.data.messages || []), ...aiMessages],
        battleCount: this.data.battleCount + 1,
        totalDamage: this.data.totalDamage + damage,
        isReplying: false
      }, () => {
        this.scrollToBottom();
        resolve(false);
      });
    });
  },

  submitUserMessage(content) {
    const text = (content || '').trim();
    if (!text) {
      return false;
    }

    if (this.data.isReplying) {
      wx.showToast({
        title: '对方还在回嘴，稍等一下',
        icon: 'none'
      });
      return false;
    }

    const { messages } = this.data;
    const newMessages = [...messages, {
      type: 'user',
      content: text
    }];

    this.setData({
      messages: newMessages,
      inputValue: '',
      showOpeningTip: false,
      isReplying: true
    }, () => {
      this.scrollToBottom();
      this.getAIReply(text);
    });

    return true;
  },

  sendMessage() {
    this.submitUserMessage(this.data.inputValue);
  },

  getAIReply(userInput) {
    const { role, style, level } = this.data;

    wx.showLoading({ title: '思考中...' });

    return wx.cloud.callFunction({
      name: 'generateReply',
      data: {
        role,
        style,
        level,
        userInput
      }
    }).then(res => {
      wx.hideLoading();
      console.log('AI回复结果:', res);

      if (res.result && res.result.success) {
        const { reply, damage_score, fallback, error } = res.result.data;
        
        // 如果使用了备用回复，显示提示
        if (fallback) {
          console.warn('使用了备用回复，AI调用失败:', error);
          wx.showToast({ 
            title: 'AI服务暂时不可用', 
            icon: 'none',
            duration: 2000
          });
        }
        
        return this.appendAiReplies(reply, damage_score);
      } else {
        return this.useFallbackReply();
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('AI调用失败:', err);
      return this.useFallbackReply();
    });
  },

  useFallbackReply() {
    const { role } = this.data;
    const fallbacks = {
      huabing: ['你现在只盯着眼前这点东西，格局是不是有点小了？', '公司发展好了，大家都有好处，眼光要放长远'],
      yazha: ['结果做不出来，说这些有用吗？', '别人都能做到，为什么你不行？'],
      pua: ['你要多从自己身上找原因', '我对你已经很宽容了'],
      koumen: ['下次我请，这次先这样吧', '都是同事，计较这么多干嘛'],
      shuiguo: ['这个本来就不是我负责的', '我当时明明发邮件了，你没看到吗？'],
      qianggong: ['这个项目我也一直在跟', '要不是我提醒，你们方向都错了'],
      lengbao: ['我现在不想聊这个，可以吗？', '你要这么想我也没办法'],
      shuangbiao: ['情况不一样，你不能一概而论吧？', '我那是特殊情况'],
      buhui: ['我忙着呢，哪有时间看手机', '这点小事也要一直说吗？'],
      baipiao: ['预算就这样，你看能不能想办法优化一下？', '你们服务不是应该包含这个吗？'],
      xiugai: ['我觉得是你没有理解我的意思', '这个方向不对，换个思路'],
      yajia: ['别人比你便宜一半', '你就顺手做一下，用不了多少时间']
    };

    const reply = fallbacks[role] || ['你说的我不同意', '我觉得你想多了'];
    const damage = Math.floor(Math.random() * 20) + 70;
    return this.appendAiReplies(reply, damage);
  },

  generateReply() {
    if (this.data.isReplying) {
      wx.showToast({
        title: '对方还在回嘴，稍等一下',
        icon: 'none'
      });
      return;
    }

    if (!this.data.messages.length) {
      wx.showToast({
        title: '先发送一条消息',
        icon: 'none'
      });
      return;
    }

    this.setData({
      isReplying: true
    }, () => {
      this.getAIReply(this.buildContinuePrompt());
    });
  },

  increaseIntensity() {
    const levels = ['low', 'medium', 'high'];
    const currentIndex = levels.indexOf(this.data.level);
    const nextIndex = Math.min(currentIndex + 1, levels.length - 1);
    const nextLevel = levels[nextIndex];

    this.setData({
      level: nextLevel,
      levelName: levelNames[nextLevel]
    });

    wx.setStorageSync('selected_level', nextLevel);

    wx.showToast({
      title: `已切换至${levelNames[nextLevel]}`,
      icon: 'none'
    });
  },

  changeStyle() {
    const styles = ['yinyang', 'luoji', 'gaoqing', 'leng'];
    const currentIndex = styles.indexOf(this.data.style);
    const nextIndex = (currentIndex + 1) % styles.length;
    const nextStyle = styles[nextIndex];

    this.setData({
      style: nextStyle,
      styleName: styleNames[nextStyle]
    });

    wx.setStorageSync('selected_style', nextStyle);

    wx.showToast({
      title: `已切换至${styleNames[nextStyle]}`,
      icon: 'none'
    });
  },

  scrollToBottom() {
    this.setData({
      scrollToView: 'scroll-bottom'
    });
  },

  navigateHomeWithoutSaving() {
    wx.switchTab({
      url: '/pages/index/index'
    });
  },

  confirmExitWithoutBattle() {
    wx.showModal({
      title: '结束本轮',
      content: '这轮还没开打，不计入战绩。确认返回首页吗？',
      success: (res) => {
        if (res.confirm) {
          this.navigateHomeWithoutSaving();
        }
      }
    });
  },

  buildBattleHistoryEntry(avgDamage) {
    const aiMessages = (this.data.messages || []).filter((message) => {
      return message.type === 'ai' && message.content;
    });

    const strongestMessage = aiMessages.reduce((best, message) => {
      if (!best) {
        return message;
      }

      return Number(message.damage || 0) > Number(best.damage || 0)
        ? message
        : best;
    }, null);

    return {
      id: `battle-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
      role: this.data.role,
      roleName: this.data.roleInfo?.name || '',
      style: this.data.style,
      styleName: this.data.styleName || '',
      level: this.data.level,
      levelName: this.data.levelName || '',
      avgDamage,
      battleCount: this.data.battleCount || 0,
      bestLine: strongestMessage?.content || '',
      createdAt: new Date().toISOString()
    };
  },

  syncBattleProfile(entry, stats) {
    if (!wx.cloud || typeof wx.cloud.callFunction !== 'function') {
      return Promise.resolve(false);
    }

    return wx.cloud.callFunction({
      name: 'battleProfile',
      data: {
        action: 'recordBattle',
        entry,
        stats
      }
    }).catch((error) => {
      console.warn('同步云端战绩失败', error);
      return false;
    });
  },

  saveBattleStats(avgDamage) {
    let stats = wx.getStorageSync('battle_stats') || { total: 0, wins: 0, maxDamage: 0, totalDamage: 0, today: 0 };
    stats.total += 1;
    stats.today = (stats.today || 0) + 1;
    stats.totalDamage = (stats.totalDamage || 0) + avgDamage;
    if (avgDamage > 80) stats.wins += 1;
    if (avgDamage > stats.maxDamage) stats.maxDamage = avgDamage;
    wx.setStorageSync('battle_stats', stats);

    const history = wx.getStorageSync('battle_history') || [];
    const entry = this.buildBattleHistoryEntry(avgDamage);
    const nextHistory = [entry, ...history].slice(0, 20);
    wx.setStorageSync('battle_history', nextHistory);
    this.syncBattleProfile(entry, stats);
  },

  endBattle() {
    const { battleCount, totalDamage } = this.data;
    const avgDamage = battleCount > 0 ? Math.floor(totalDamage / battleCount) : 0;

    if (battleCount <= 0) {
      this.confirmExitWithoutBattle();
      return;
    }

    this.saveBattleStats(avgDamage);

    wx.showModal({
      title: '战斗结束',
      content: `本轮平均攻击力：${avgDamage}分\n${avgDamage > 80 ? '恭喜获胜！' : '再接再厉！'}`,
      showCancel: false,
      success: () => {
        this.navigateHomeWithoutSaving();
      }
    });
  }
});
