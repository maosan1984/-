const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const chatPagePath = path.resolve(__dirname, '../miniprogram/pages/chat/chat.js');
const chatPageCode = fs.readFileSync(chatPagePath, 'utf8');

function loadChatPage(options = {}) {
  let pageDefinition;
  const roleConfigPath = path.resolve(
    __dirname,
    '../miniprogram/config/roles.js'
  );
  const storageState = { ...(options.storageState || {}) };
  const wxState = {
    toasts: [],
    loadingCalls: [],
    hideLoadingCount: 0,
    audioContexts: [],
    callFunctionCalls: [],
    deletedFiles: [],
    fileWrites: [],
    modals: [],
    socketConnections: [],
    switchTabs: [],
    storageWrites: [],
  };

  const context = {
    Page(definition) {
      pageDefinition = definition;
    },
    require(moduleName) {
      if (moduleName === '../../config/roles') {
        return require(roleConfigPath);
      }
      throw new Error(`Unexpected module request: ${moduleName}`);
    },
    wx: {
      env: {
        USER_DATA_PATH: '/user/data',
      },
      getStorageSync() {
        if (options.getStorageSync) {
          return options.getStorageSync(...arguments);
        }

        const key = arguments[0];
        return Object.prototype.hasOwnProperty.call(storageState, key)
          ? storageState[key]
          : '';
      },
      setStorageSync() {
        const [key, value] = arguments;
        storageState[key] = value;
        wxState.storageWrites.push({ key, value });
        if (options.setStorageSync) {
          options.setStorageSync(...arguments);
        }
      },
      showToast(payload) {
        wxState.toasts.push(payload);
      },
      showLoading(payload) {
        wxState.loadingCalls.push(payload);
      },
      hideLoading() {
        wxState.hideLoadingCount += 1;
      },
      vibrateShort() {},
      getSetting(payload) {
        if (options.getSetting) {
          return options.getSetting(payload);
        }
        payload.success({ authSetting: { 'scope.record': true } });
      },
      authorize(payload) {
        if (options.authorize) {
          return options.authorize(payload);
        }
        payload.success();
      },
      requirePrivacyAuthorize(payload) {
        if (options.requirePrivacyAuthorize) {
          return options.requirePrivacyAuthorize(payload);
        }
        payload.success && payload.success({});
      },
      openSetting() {},
      showModal(payload) {
        wxState.modals.push(payload);
        if (options.showModal) {
          return options.showModal(payload);
        }
      },
      connectSocket(payload) {
        if (options.connectSocket) {
          return options.connectSocket(payload, wxState);
        }

        const handlers = {};
        const socketTask = {
          payload,
          sentMessages: [],
          closeCalls: [],
          onOpen(handler) {
            handlers.open = handler;
          },
          onMessage(handler) {
            handlers.message = handler;
          },
          onError(handler) {
            handlers.error = handler;
          },
          onClose(handler) {
            handlers.close = handler;
          },
          send(sendPayload) {
            this.sentMessages.push(sendPayload);
            sendPayload.success && sendPayload.success();
          },
          close(closePayload = {}) {
            this.closeCalls.push(closePayload);
            closePayload.success && closePayload.success();
          },
          triggerOpen(response = {}) {
            handlers.open && handlers.open(response);
          },
          triggerMessage(response) {
            handlers.message && handlers.message(response);
          },
          triggerError(response) {
            handlers.error && handlers.error(response);
          },
          triggerClose(response = {}) {
            handlers.close && handlers.close(response);
          },
        };

        wxState.socketConnections.push({ payload, socketTask });
        return socketTask;
      },
      switchTab(payload) {
        wxState.switchTabs.push(payload);
        if (options.switchTab) {
          return options.switchTab(payload);
        }
      },
      createInnerAudioContext() {
        const audioContext = {
          src: '',
          obeyMuteSwitch: true,
          stopCalled: 0,
          playCalled: 0,
          destroyCalled: 0,
          stop() {
            this.stopCalled += 1;
          },
          play() {
            this.playCalled += 1;
          },
          destroy() {
            this.destroyCalled += 1;
          },
        };
        wxState.audioContexts.push(audioContext);
        return audioContext;
      },
      getFileSystemManager() {
        return {
          writeFile(payload) {
            wxState.fileWrites.push(payload);
            if (options.fileWriteFailure) {
              return payload.fail(options.fileWriteFailure);
            }

            payload.success && payload.success();
          },
          unlink() {},
        };
      },
      getRecorderManager() {
        if (options.getRecorderManager) {
          return options.getRecorderManager();
        }
        return {
          onStart() {},
          onStop() {},
          onError() {},
          onFrameRecorded() {},
          start() {},
          stop() {},
        };
      },
      cloud: {
        callFunction(payload) {
          wxState.callFunctionCalls.push(payload);
          if (options.cloudCallFunction) {
            return options.cloudCallFunction(payload);
          }
          return Promise.resolve({});
        },
        getTempFileURL(payload) {
          if (options.cloudGetTempFileURL) {
            return options.cloudGetTempFileURL(payload);
          }
          return Promise.resolve({
            fileList: [{ tempFileURL: 'https://example.com/audio.pcm' }],
          });
        },
        uploadFile(payload) {
          if (options.cloudUploadFile) {
            return options.cloudUploadFile(payload);
          }
          return Promise.resolve();
        },
        deleteFile(payload) {
          wxState.deletedFiles.push(payload);
          if (options.cloudDeleteFile) {
            return options.cloudDeleteFile(payload);
          }
          return Promise.resolve({ fileList: [] });
        },
      },
    },
    console: {
      log() {},
      error() {},
      warn() {},
    },
    setInterval,
    clearInterval,
    setTimeout,
  };

  vm.runInNewContext(chatPageCode, context, { filename: chatPagePath });
  return { page: pageDefinition, wxState };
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

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

test('chat fallback replies keep battle statistics in sync', () => {
  const { page } = loadChatPage();
  const instance = createPageInstance(page, {
    messages: [],
    role: 'huabing',
    battleCount: 0,
    totalDamage: 0,
  });
  instance.scrollToBottom = () => {};

  page.useFallbackReply.call(instance);

  assert.equal(instance.data.messages.length, 2);
  assert.equal(instance.data.battleCount, 1);
  assert.ok(instance.data.totalDamage >= 70);
});

test('speech recognition success auto-sends a user message and triggers AI reply', async () => {
  const recognizedText = 'recognized speech';
  const { page, wxState } = loadChatPage({
    cloudCallFunction(payload) {
      assert.equal(payload.name, 'speechToText');
      assert.equal(payload.data.fileID, 'cloud://voice-file');
      return Promise.resolve({
        result: {
          success: true,
          text: recognizedText,
        },
      });
    },
  });
  const instance = createPageInstance(page, {
    messages: [],
    role: 'huabing',
    inputValue: '',
    showOpeningTip: true,
    isTranscribing: true,
  });

  let aiInput = '';
  let scrolled = false;
  instance.getAIReply = (value) => {
    aiInput = value;
  };
  instance.scrollToBottom = () => {
    scrolled = true;
  };

  await page.callSpeechToText.call(instance, 'cloud://voice-file');

  assert.equal(instance.data.messages.length, 1);
  assert.equal(instance.data.messages[0].type, 'user');
  assert.equal(instance.data.messages[0].content, recognizedText);
  assert.equal(instance.data.inputValue, '');
  assert.equal(instance.data.showOpeningTip, false);
  assert.equal(instance.data.isTranscribing, false);
  assert.equal(aiInput, recognizedText);
  assert.equal(scrolled, true);
  assert.equal(wxState.callFunctionCalls.length, 1);
  assert.equal(wxState.callFunctionCalls[0].name, 'speechToText');
  assert.equal(wxState.deletedFiles.length, 1);
  assert.deepEqual(Array.from(wxState.deletedFiles[0].fileList), [
    'cloud://voice-file',
  ]);
  assert.equal(wxState.hideLoadingCount, 1);
});

test('voice input defaults to upload recognition for release stability', async () => {
  let recorderStartOptions = null;
  let recorderStartHandler = null;
  const { page, wxState } = loadChatPage({
    getRecorderManager() {
      return {
        onStart(handler) {
          recorderStartHandler = handler;
        },
        onStop() {},
        onError() {},
        onFrameRecorded() {},
        start(options) {
          recorderStartOptions = options;
          recorderStartHandler && recorderStartHandler();
        },
        stop() {},
      };
    },
  });
  const instance = createPageInstance(page, {
    isRecording: false,
    isTranscribing: false,
  });
  instance.startRecordTimer = () => {};
  instance.stopRecordTimer = () => {};
  instance.isVoiceTouchActive = true;

  page.initRecorder.call(instance);
  await page.startRecord.call(instance);

  assert.equal(instance.currentVoiceMode, 'upload');
  assert.equal(recorderStartOptions.sampleRate, 16000);
  assert.equal(recorderStartOptions.frameSize, undefined);
  assert.equal(wxState.callFunctionCalls.length, 0);
  assert.equal(wxState.socketConnections.length, 0);
});

test('voice input requests privacy authorization before checking record permission', async () => {
  let requirePrivacyAuthorizeCalled = false;
  let getSettingCalled = false;
  let recorderStartCalled = false;
  const { page } = loadChatPage({
    requirePrivacyAuthorize(payload) {
      requirePrivacyAuthorizeCalled = true;
      payload.success({});
    },
    getSetting(payload) {
      getSettingCalled = true;
      payload.success({ authSetting: { 'scope.record': true } });
    },
    getRecorderManager() {
      return {
        onStart() {},
        onStop() {},
        onError() {},
        onFrameRecorded() {},
        start() {
          recorderStartCalled = true;
        },
        stop() {},
      };
    },
  });
  const instance = createPageInstance(page, {
    isRecording: false,
    isTranscribing: false,
  });

  page.initRecorder.call(instance);
  await page.startRecord.call(instance);

  assert.equal(requirePrivacyAuthorizeCalled, true);
  assert.equal(getSettingCalled, true);
  assert.equal(recorderStartCalled, true);
});

test('onLoad prefers the stable upload voice strategy for release builds', () => {
  const { page } = loadChatPage();
  const instance = createPageInstance(page);
  instance.refreshOpeningLines = () => {};

  page.onLoad.call(instance);

  assert.equal(instance.preferRealtimeRecognition, false);
  assert.equal(instance.speechRecognitionBackend, 'legacy');
});

test('voice input starts realtime recognition when the session can be created', async () => {
  const { page, wxState } = loadChatPage({
    cloudCallFunction(payload) {
      assert.equal(payload.name, 'createRealtimeAsrSession');
      return Promise.resolve({
        result: {
          success: true,
          voiceId: 'voice-123',
          url: 'wss://asr.example.com/socket',
        },
      });
    },
  });
  const instance = createPageInstance(page, {
    isRecording: false,
    isTranscribing: false,
  });
  instance.startRecordTimer = () => {};
  instance.stopRecordTimer = () => {};
  instance.isVoiceTouchActive = true;
  instance.preferRealtimeRecognition = true;

  page.initRecorder.call(instance);
  await page.startRecord.call(instance);

  assert.equal(instance.currentVoiceMode, 'realtime');
  assert.equal(instance.data.isConnectingVoice, true);
  assert.equal(wxState.callFunctionCalls.length, 1);
  assert.equal(wxState.callFunctionCalls[0].name, 'createRealtimeAsrSession');
  assert.equal(wxState.socketConnections.length, 1);
});

test('voice input falls back to local upload mode when realtime startup fails', async () => {
  let recorderStartOptions = null;
  let recorderStartHandler = null;
  const { page, wxState } = loadChatPage({
    cloudCallFunction(payload) {
      assert.equal(payload.name, 'createRealtimeAsrSession');
      return Promise.resolve({
        result: {
          success: false,
          message: 'realtime unavailable',
        },
      });
    },
    getRecorderManager() {
      return {
        onStart(handler) {
          recorderStartHandler = handler;
        },
        onStop() {},
        onError() {},
        onFrameRecorded() {},
        start(options) {
          recorderStartOptions = options;
          recorderStartHandler && recorderStartHandler();
        },
        stop() {},
      };
    },
  });
  const instance = createPageInstance(page, {
    isRecording: false,
    isTranscribing: false,
  });
  instance.startRecordTimer = () => {};
  instance.stopRecordTimer = () => {};
  instance.isVoiceTouchActive = true;
  instance.preferRealtimeRecognition = true;

  page.initRecorder.call(instance);
  await page.startRecord.call(instance);

  assert.equal(instance.currentVoiceMode, 'upload');
  assert.equal(recorderStartOptions.sampleRate, 16000);
  assert.equal(recorderStartOptions.numberOfChannels, 1);
  assert.equal(recorderStartOptions.format, 'PCM');
  assert.equal(recorderStartOptions.frameSize, undefined);
  assert.equal(wxState.callFunctionCalls.length, 1);
  assert.equal(wxState.callFunctionCalls[0].name, 'createRealtimeAsrSession');
  assert.equal(wxState.socketConnections.length, 0);
});

test('voice input falls back to upload mode when the realtime socket domain is rejected', async () => {
  let recorderStartOptions = null;
  let recorderStartHandler = null;
  const { page, wxState } = loadChatPage({
    cloudCallFunction(payload) {
      assert.equal(payload.name, 'createRealtimeAsrSession');
      return Promise.resolve({
        result: {
          success: true,
          voiceId: 'voice-123',
          url: 'wss://asr.cloud.tencent.com/socket',
        },
      });
    },
    connectSocket(payload, state) {
      const handlers = {};
      const socketTask = {
        payload,
        onOpen(handler) {
          handlers.open = handler;
        },
        onMessage(handler) {
          handlers.message = handler;
        },
        onError(handler) {
          handlers.error = handler;
          handlers.error({ errMsg: 'fail:url not in domain list' });
        },
        onClose(handler) {
          handlers.close = handler;
        },
        send() {},
        close(closePayload = {}) {
          closePayload.success && closePayload.success();
        },
      };

      state.socketConnections.push({ payload, socketTask });
      return socketTask;
    },
    getRecorderManager() {
      return {
        onStart(handler) {
          recorderStartHandler = handler;
        },
        onStop() {},
        onError() {},
        onFrameRecorded() {},
        start(options) {
          recorderStartOptions = options;
          recorderStartHandler && recorderStartHandler();
        },
        stop() {},
      };
    },
  });
  const instance = createPageInstance(page, {
    isRecording: false,
    isTranscribing: false,
  });
  instance.startRecordTimer = () => {};
  instance.stopRecordTimer = () => {};
  instance.isVoiceTouchActive = true;
  instance.preferRealtimeRecognition = true;

  page.initRecorder.call(instance);
  await page.startRecord.call(instance);
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.equal(instance.currentVoiceMode, 'upload');
  assert.equal(recorderStartOptions.sampleRate, 16000);
  assert.equal(recorderStartOptions.frameSize, undefined);
  assert.equal(wxState.toasts.length, 0);
  assert.equal(wxState.callFunctionCalls.length, 1);
  assert.equal(wxState.callFunctionCalls[0].name, 'createRealtimeAsrSession');
  assert.equal(wxState.socketConnections.length, 1);
});

test('voice input stops retrying realtime after the socket domain is rejected once', async () => {
  const recorderStartOptions = [];
  let recorderStartHandler = null;
  const { page, wxState } = loadChatPage({
    cloudCallFunction(payload) {
      assert.equal(payload.name, 'createRealtimeAsrSession');
      return Promise.resolve({
        result: {
          success: true,
          voiceId: 'voice-123',
          url: 'wss://asr.cloud.tencent.com/socket',
        },
      });
    },
    connectSocket(payload, state) {
      const handlers = {};
      const socketTask = {
        payload,
        onOpen(handler) {
          handlers.open = handler;
        },
        onMessage(handler) {
          handlers.message = handler;
        },
        onError(handler) {
          handlers.error = handler;
          handlers.error({ errMsg: 'fail:url not in domain list' });
        },
        onClose(handler) {
          handlers.close = handler;
        },
        send() {},
        close(closePayload = {}) {
          closePayload.success && closePayload.success();
        },
      };

      state.socketConnections.push({ payload, socketTask });
      return socketTask;
    },
    getRecorderManager() {
      return {
        onStart(handler) {
          recorderStartHandler = handler;
        },
        onStop() {},
        onError() {},
        onFrameRecorded() {},
        start(options) {
          recorderStartOptions.push(options);
          recorderStartHandler && recorderStartHandler();
        },
        stop() {},
      };
    },
  });
  const instance = createPageInstance(page, {
    isRecording: false,
    isTranscribing: false,
  });
  instance.startRecordTimer = () => {};
  instance.stopRecordTimer = () => {};
  instance.isVoiceTouchActive = true;
  instance.preferRealtimeRecognition = true;

  page.initRecorder.call(instance);
  await page.startRecord.call(instance);
  await new Promise((resolve) => setTimeout(resolve, 0));

  page.cleanupRecognitionSession.call(instance, { preserveDraft: true });
  instance.isVoiceTouchActive = true;
  await page.startRecord.call(instance);

  assert.equal(recorderStartOptions.length, 2);
  assert.equal(wxState.callFunctionCalls.length, 1);
  assert.equal(wxState.socketConnections.length, 1);
  assert.equal(recorderStartOptions[0].frameSize, undefined);
  assert.equal(recorderStartOptions[1].frameSize, undefined);
});

test('stale realtime socket close does not cancel the upload fallback recording', async () => {
  let recorderStartHandler = null;
  let recorderStopCount = 0;
  const { page, wxState } = loadChatPage({
    cloudCallFunction(payload) {
      assert.equal(payload.name, 'createRealtimeAsrSession');
      return Promise.resolve({
        result: {
          success: true,
          voiceId: 'voice-123',
          url: 'wss://asr.cloud.tencent.com/socket',
        },
      });
    },
    connectSocket(payload, state) {
      const handlers = {};
      const socketTask = {
        payload,
        onOpen(handler) {
          handlers.open = handler;
        },
        onMessage(handler) {
          handlers.message = handler;
        },
        onError(handler) {
          handlers.error = handler;
          handlers.error({ errMsg: 'fail:url not in domain list' });
          setTimeout(() => {
            handlers.close && handlers.close({});
          }, 0);
        },
        onClose(handler) {
          handlers.close = handler;
        },
        send() {},
        close(closePayload = {}) {
          closePayload.success && closePayload.success();
        },
      };

      state.socketConnections.push({ payload, socketTask });
      return socketTask;
    },
    getRecorderManager() {
      return {
        onStart(handler) {
          recorderStartHandler = handler;
        },
        onStop() {},
        onError() {},
        onFrameRecorded() {},
        start() {
          recorderStartHandler && recorderStartHandler();
        },
        stop() {
          recorderStopCount += 1;
        },
      };
    },
  });
  const instance = createPageInstance(page, {
    isRecording: false,
    isTranscribing: false,
  });
  instance.startRecordTimer = () => {};
  instance.stopRecordTimer = () => {};
  instance.isVoiceTouchActive = true;

  page.initRecorder.call(instance);
  await page.startRecord.call(instance);
  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.equal(instance.currentVoiceMode, 'upload');
  assert.equal(instance.data.isRecording, true);
  assert.equal(instance.hasRecognitionError, false);
  assert.equal(recorderStopCount, 0);
  assert.equal(wxState.toasts.length, 0);
});

test('realtime recognition slices build the current draft and auto-send the final text', async () => {
  const { page } = loadChatPage();
  const instance = createPageInstance(page, {
    inputValue: '',
    isTranscribing: true,
  });

  let submittedText = '';
  instance.submitUserMessage = (text) => {
    submittedText = text;
    return true;
  };

  page.resetRecognitionState.call(instance);
  page.applyRecognitionResult.call(instance, {
    index: 0,
    slice_type: 0,
    voice_text_str: 'you ',
  });
  assert.equal(instance.data.inputValue, 'you');

  page.applyRecognitionResult.call(instance, {
    index: 0,
    slice_type: 2,
    voice_text_str: 'you said',
  });
  page.applyRecognitionResult.call(instance, {
    index: 1,
    slice_type: 0,
    voice_text_str: ' no',
  });

  assert.equal(instance.data.inputValue, 'you saidno');

  await page.finishVoiceInput.call(instance);

  assert.equal(submittedText, 'you saidno');
  assert.equal(instance.data.isTranscribing, false);
});

test('speech recognition failure clears transcribing state and surfaces a retry hint', async () => {
  const { page, wxState } = loadChatPage({
    cloudCallFunction(payload) {
      assert.equal(payload.name, 'speechToText');
      return Promise.reject(new Error('network down'));
    },
  });
  const instance = createPageInstance(page, {
    isTranscribing: true,
  });
  instance.scrollToBottom = () => {};

  await page.callSpeechToText.call(instance, 'cloud://voice-file');

  assert.equal(instance.data.isTranscribing, false);
  assert.equal(wxState.hideLoadingCount, 1);
  assert.equal(wxState.toasts.length, 1);
  assert.match(wxState.toasts[0].title, /识别失败/);
  assert.equal(wxState.deletedFiles.length, 1);
  assert.deepEqual(Array.from(wxState.deletedFiles[0].fileList), [
    'cloud://voice-file',
  ]);
});

test('speech recognition falls back to speechToText when the voice service delegates STT', async () => {
  const recognizedText = 'separate path result';
  const { page, wxState } = loadChatPage({
    cloudCallFunction(payload) {
      if (payload.name === 'textToSpeech') {
        return Promise.resolve({
          result: {
            success: false,
            message: 'speechToText 已拆分为独立云函数，请改用 speechToText',
          },
        });
      }

      assert.equal(payload.name, 'speechToText');
      assert.equal(payload.data.fileID, 'cloud://voice-file');
      return Promise.resolve({
        result: {
          success: true,
          text: recognizedText,
        },
      });
    },
  });
  const instance = createPageInstance(page, {
    messages: [],
    inputValue: '',
    showOpeningTip: true,
    isTranscribing: true,
  });
  instance.speechRecognitionBackend = 'legacy';

  let aiInput = '';
  instance.getAIReply = (value) => {
    aiInput = value;
  };
  instance.scrollToBottom = () => {};

  await page.callSpeechToText.call(instance, 'cloud://voice-file');

  assert.equal(instance.data.messages.length, 1);
  assert.equal(instance.data.messages[0].content, recognizedText);
  assert.equal(aiInput, recognizedText);
  assert.equal(wxState.callFunctionCalls.length, 2);
  assert.equal(wxState.callFunctionCalls[0].name, 'textToSpeech');
  assert.equal(wxState.callFunctionCalls[1].name, 'speechToText');
});

test('speech recognition missing function shows a deployment hint when no compatible backend exists', async () => {
  const { page, wxState } = loadChatPage({
    cloudCallFunction(payload) {
      if (payload.name === 'speechToText') {
        return Promise.reject(
          new Error(
            'cloud.callFunction:fail Error: errCode: -501000 | errMsg: FunctionName parameter could not be found.'
          )
        );
      }

      return Promise.resolve({
        result: {
          success: false,
          message: 'speechToText 已拆分为独立云函数，请改用 speechToText',
        },
      });
    },
  });
  const instance = createPageInstance(page, {
    isTranscribing: true,
  });
  instance.scrollToBottom = () => {};

  await page.callSpeechToText.call(instance, 'cloud://voice-file');

  assert.equal(instance.data.isTranscribing, false);
  assert.equal(wxState.hideLoadingCount, 1);
  assert.equal(wxState.toasts.length, 1);
  assert.match(wxState.toasts[0].title, /缺少 speechToText|部署最新云函数|切换到正确环境/);
  assert.equal(wxState.callFunctionCalls.length, 2);
});

test('speech recognition remembers the legacy backend after speechToText is missing once', async () => {
  const calls = [];
  const { page } = loadChatPage({
    cloudCallFunction(payload) {
      calls.push(payload.name);
      if (payload.name === 'speechToText') {
        return Promise.reject(
          new Error(
            'cloud.callFunction:fail Error: errCode: -501000 | errMsg: FunctionName parameter could not be found.'
          )
        );
      }

      assert.equal(payload.name, 'textToSpeech');
      assert.equal(payload.data.action, 'speechToText');
      return Promise.resolve({
        result: {
          success: true,
          text: 'legacy result',
        },
      });
    },
  });
  const instance = createPageInstance(page, {
    isTranscribing: true,
  });
  instance.submitUserMessage = () => true;

  await page.callSpeechToText.call(instance, 'cloud://voice-file-1');
  instance.setData({ isTranscribing: true });
  await page.callSpeechToText.call(instance, 'cloud://voice-file-2');

  assert.deepEqual(calls, ['speechToText', 'textToSpeech', 'textToSpeech']);
});

test('speech recognition falls back to legacy backend when speechToText lacks ASR permission', async () => {
  const calls = [];
  const { page, wxState } = loadChatPage({
    cloudCallFunction(payload) {
      calls.push(payload.name);
      if (payload.name === 'speechToText') {
        return Promise.resolve({
          result: {
            success: false,
            message: '云函数角色缺少语音识别权限，请开放 asr:SentenceRecognition',
          },
        });
      }

      assert.equal(payload.name, 'textToSpeech');
      assert.equal(payload.data.action, 'speechToText');
      return Promise.resolve({
        result: {
          success: true,
          text: 'legacy permission fallback',
        },
      });
    },
  });
  const instance = createPageInstance(page, {
    isTranscribing: true,
  });
  let submittedText = '';
  instance.submitUserMessage = (text) => {
    submittedText = text;
    return true;
  };

  await page.callSpeechToText.call(instance, 'cloud://voice-file');

  assert.deepEqual(calls, ['speechToText', 'textToSpeech']);
  assert.equal(submittedText, 'legacy permission fallback');
  assert.equal(instance.speechRecognitionBackend, 'legacy');
  assert.equal(wxState.toasts.length, 0);
});

test('using an opening line sends it immediately instead of filling the composer', () => {
  const { page } = loadChatPage();
  const instance = createPageInstance(page, {
    inputValue: 'old draft',
    showOpeningTip: true,
  });

  let submittedText = '';
  instance.submitUserMessage = (text) => {
    submittedText = text;
    return true;
  };

  page.useOpeningLine.call(instance, {
    currentTarget: {
      dataset: {
        text: 'send this now',
      },
    },
  });

  assert.equal(submittedText, 'send this now');
  assert.equal(instance.data.inputValue, 'old draft');
  assert.equal(instance.data.showOpeningTip, true);
});

test('voice toggle switches into hold-to-talk mode and shows a prompt', () => {
  const { page, wxState } = loadChatPage();
  const instance = createPageInstance(page, {
    isVoiceMode: false,
    isRecording: false,
    isConnectingVoice: false,
    isTranscribing: false,
  });

  page.toggleVoiceMode.call(instance);

  assert.equal(instance.data.isVoiceMode, true);
  assert.equal(wxState.toasts.length, 1);
  assert.equal(wxState.toasts[0].title, '按住说话');
});

test('press-and-hold recording is blocked while speech is being transcribed', () => {
  const { page } = loadChatPage();
  const instance = createPageInstance(page, {
    isRecording: false,
    isTranscribing: true,
  });

  let didStartRecord = false;
  instance.doStartRecord = () => {
    didStartRecord = true;
  };

  page.startRecord.call(instance);

  assert.equal(didStartRecord, false);
});

test('press-and-hold recording ignores duplicate starts before recording actually begins', async () => {
  let getSettingCount = 0;
  const queuedSuccessHandlers = [];
  let recorderStartCount = 0;
  const { page, wxState } = loadChatPage({
    getSetting(payload) {
      getSettingCount += 1;
      queuedSuccessHandlers.push(payload.success);
    },
    getRecorderManager() {
      return {
        onStart() {},
        onStop() {},
        onError() {},
        onFrameRecorded() {},
        start() {
          recorderStartCount += 1;
        },
        stop() {},
      };
    },
    cloudCallFunction(payload) {
      assert.equal(payload.name, 'createRealtimeAsrSession');
      return Promise.resolve({
        result: {
          success: false,
          message: 'realtime unavailable',
        },
      });
    },
  });
  const instance = createPageInstance(page, {
    isRecording: false,
    isTranscribing: false,
  });
  instance.preferRealtimeRecognition = true;
  page.initRecorder.call(instance);

  page.handleVoiceTouchStart.call(instance);
  page.handleVoiceTouchStart.call(instance);
  await new Promise((resolve) => setTimeout(resolve, 0));
  queuedSuccessHandlers[0]({ authSetting: { 'scope.record': true } });
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.equal(getSettingCount, 1);
  assert.equal(recorderStartCount, 1);
  assert.equal(wxState.callFunctionCalls.length, 1);
  assert.equal(wxState.callFunctionCalls[0].name, 'createRealtimeAsrSession');
  assert.equal(wxState.socketConnections.length, 0);
});

test('empty or very short recordings do not upload and show a retry toast', () => {
  let stopHandler = null;
  const { page, wxState } = loadChatPage({
    getRecorderManager() {
      return {
        onStart() {},
        onStop(handler) {
          stopHandler = handler;
        },
        onError() {},
        start() {},
        stop() {},
      };
    },
  });
  const instance = createPageInstance(page, {
    isRecording: true,
  });
  let processedPath = '';
  instance.processVoice = (filePath) => {
    processedPath = filePath;
  };
  instance.stopRecordTimer = () => {};

  page.initRecorder.call(instance);
  stopHandler({
    duration: 0,
    fileSize: 0,
    tempFilePath: 'wxfile://tmp-empty.pcm',
  });

  assert.equal(processedPath, '');
  assert.equal(wxState.toasts.length, 1);
  assert.equal(wxState.toasts[0].title, '录音太短，请重试');
});

test('speakText synthesizes audio through cloud tts, writes a file, and plays it', async () => {
  const { page, wxState } = loadChatPage({
    cloudCallFunction(payload) {
      if (payload.name === 'textToSpeech') {
        return Promise.resolve({
          result: {
            success: true,
            audio: 'YmFzZTY0LWF1ZGlv',
            audioType: 'mp3',
          },
        });
      }

      throw new Error(`Unexpected cloud function: ${payload.name}`);
    },
  });
  const instance = createPageInstance(page);

  page.initSpeechPlayer.call(instance);
  await page.speakText.call(instance, 'play this');

  assert.equal(wxState.callFunctionCalls.length, 1);
  assert.equal(wxState.callFunctionCalls[0].name, 'textToSpeech');
  assert.equal(wxState.callFunctionCalls[0].data.text, 'play this');
  assert.equal(wxState.fileWrites.length, 1);
  assert.equal(wxState.fileWrites[0].encoding, 'base64');
  assert.match(wxState.fileWrites[0].filePath, /\/user\/data\/tts-\d+\.mp3$/);
  assert.equal(wxState.audioContexts.length, 1);
  assert.equal(wxState.audioContexts[0].src, wxState.fileWrites[0].filePath);
  assert.equal(wxState.audioContexts[0].stopCalled, 1);
  assert.equal(wxState.audioContexts[0].playCalled, 1);
});

test('AI reply success keeps text-only mode without auto speech', async () => {
  const reply = ['first line', 'second line'];
  const { page, wxState } = loadChatPage({
    cloudCallFunction(payload) {
      if (payload.name === 'generateReply') {
        return Promise.resolve({
          result: {
            success: true,
            data: {
              reply,
              damage_score: 88,
              fallback: false,
            },
          },
        });
      }

      throw new Error(`Unexpected cloud function: ${payload.name}`);
    },
  });
  const instance = createPageInstance(page, {
    role: 'huabing',
    style: 'yinyang',
    level: 'medium',
    messages: [{ type: 'user', content: 'test message' }],
    battleCount: 0,
    totalDamage: 0,
  });
  instance.scrollToBottom = () => {};

  await page.getAIReply.call(instance, 'test message');

  assert.equal(instance.data.messages.length, 3);
  assert.equal(instance.data.battleCount, 1);
  assert.equal(instance.data.totalDamage, 88);
  assert.equal(wxState.callFunctionCalls.length, 1);
  assert.equal(wxState.callFunctionCalls[0].name, 'generateReply');
});

test('late AI replies append to the latest message list instead of overwriting newer turns', async () => {
  const deferredReplies = [createDeferred(), createDeferred()];
  let requestIndex = 0;
  const { page } = loadChatPage({
    cloudCallFunction(payload) {
      assert.equal(payload.name, 'generateReply');
      return deferredReplies[requestIndex++].promise;
    },
  });
  const instance = createPageInstance(page, {
    role: 'huabing',
    style: 'yinyang',
    level: 'medium',
    messages: [{ type: 'user', content: 'first turn' }],
    battleCount: 0,
    totalDamage: 0,
  });
  instance.scrollToBottom = () => {};

  const firstReplyPromise = page.getAIReply.call(instance, 'first turn');
  instance.setData({
    messages: [...instance.data.messages, { type: 'user', content: 'second turn' }],
  });
  const secondReplyPromise = page.getAIReply.call(instance, 'second turn');

  deferredReplies[1].resolve({
    result: {
      success: true,
      data: {
        reply: ['second reply'],
        damage_score: 80,
        fallback: false,
      },
    },
  });
  await secondReplyPromise;

  deferredReplies[0].resolve({
    result: {
      success: true,
      data: {
        reply: ['first reply'],
        damage_score: 70,
        fallback: false,
      },
    },
  });
  await firstReplyPromise;

  assert.deepEqual(
    Array.from(instance.data.messages, (item) => item.content),
    ['first turn', 'second turn', 'second reply', 'first reply']
  );
  assert.equal(instance.data.battleCount, 2);
  assert.equal(instance.data.totalDamage, 150);
});

test('retry reply uses a continuation prompt instead of replaying the last user message', () => {
  const { page } = loadChatPage();
  const instance = createPageInstance(page, {
    isReplying: false,
    messages: [
      { type: 'user', content: 'you are always late' },
      { type: 'ai', content: 'i am busy' },
      { type: 'user', content: 'and you still leave me on read' },
      { type: 'ai', content: 'stop rushing me' },
    ],
  });

  let capturedPrompt = '';
  instance.getAIReply = (prompt) => {
    capturedPrompt = prompt;
  };

  page.generateReply.call(instance);

  assert.notEqual(capturedPrompt, 'and you still leave me on read');
  assert.match(capturedPrompt, /继续回应/);
  assert.match(capturedPrompt, /用户：and you still leave me on read/);
  assert.match(capturedPrompt, /对方：stop rushing me/);
});

test('ending an empty battle exits without polluting battle stats', () => {
  const existingStats = {
    total: 2,
    wins: 1,
    maxDamage: 88,
    totalDamage: 140,
    today: 1,
  };
  const { page, wxState } = loadChatPage({
    storageState: {
      battle_stats: { ...existingStats },
    },
  });
  const instance = createPageInstance(page, {
    battleCount: 0,
    totalDamage: 0,
  });

  page.endBattle.call(instance);

  assert.equal(wxState.storageWrites.length, 0);
  assert.equal(wxState.modals.length, 1);
  assert.match(wxState.modals[0].content, /不计入战绩/);

  wxState.modals[0].success({ confirm: true, cancel: false });

  assert.equal(wxState.switchTabs.length, 1);
  assert.equal(wxState.switchTabs[0].url, '/pages/index/index');
});

test('ending a battle stores average damage per match instead of raw turn sum', () => {
  const { page, wxState } = loadChatPage({
    storageState: {
      battle_stats: {
        total: 2,
        wins: 1,
        maxDamage: 84,
        totalDamage: 140,
        today: 0,
      },
    },
  });
  const instance = createPageInstance(page, {
    battleCount: 4,
    totalDamage: 360,
  });

  page.endBattle.call(instance);

  const savedStats = wxState.storageWrites.find(
    (item) => item.key === 'battle_stats'
  ).value;
  assert.equal(savedStats.total, 3);
  assert.equal(savedStats.today, 1);
  assert.equal(savedStats.wins, 2);
  assert.equal(savedStats.maxDamage, 90);
  assert.equal(savedStats.totalDamage, 230);
});

test('ending a battle stores a capped recent history entry with the strongest line', () => {
  const existingHistory = Array.from({ length: 20 }, (_, index) => ({
    id: `battle-${index}`,
    avgDamage: 70 - index,
    bestLine: `old line ${index}`,
  }));
  const { page, wxState } = loadChatPage({
    storageState: {
      battle_stats: {
        total: 0,
        wins: 0,
        maxDamage: 0,
        totalDamage: 0,
        today: 0,
      },
      battle_history: existingHistory,
    },
    cloudCallFunction(payload) {
      assert.equal(payload.name, 'battleProfile');
      assert.equal(payload.data.action, 'recordBattle');
      assert.equal(payload.data.entry.bestLine, 'strongest line');
      assert.equal(payload.data.stats.total, 1);
      return Promise.resolve({
        result: {
          success: true,
        },
      });
    },
  });
  const instance = createPageInstance(page, {
    role: 'huabing',
    roleInfo: {
      name: '画饼老板',
    },
    style: 'yinyang',
    styleName: '阴阳怪气',
    level: 'high',
    levelName: '火力全开',
    battleCount: 2,
    totalDamage: 180,
    messages: [
      { type: 'user', content: 'first turn' },
      { type: 'ai', content: 'sharp comeback', damage: 88 },
      { type: 'ai', content: 'strongest line', damage: 95 },
    ],
  });
  instance.navigateHomeWithoutSaving = () => {};

  page.endBattle.call(instance);

  const historyWrite = wxState.storageWrites.find(
    (item) => item.key === 'battle_history'
  );

  assert.ok(historyWrite);
  assert.equal(historyWrite.value.length, 20);
  assert.equal(historyWrite.value[0].role, 'huabing');
  assert.equal(historyWrite.value[0].roleName, '画饼老板');
  assert.equal(historyWrite.value[0].styleName, '阴阳怪气');
  assert.equal(historyWrite.value[0].levelName, '火力全开');
  assert.equal(historyWrite.value[0].avgDamage, 90);
  assert.equal(historyWrite.value[0].battleCount, 2);
  assert.equal(historyWrite.value[0].bestLine, 'strongest line');
  assert.equal(wxState.callFunctionCalls.length, 1);
  assert.equal(wxState.callFunctionCalls[0].name, 'battleProfile');
});

test('speakText surfaces the backend reason when manual playback fails', async () => {
  const { page, wxState } = loadChatPage({
    cloudCallFunction(payload) {
      if (payload.name === 'textToSpeech') {
        return Promise.reject(new Error('tts down'));
      }

      throw new Error(`Unexpected cloud function: ${payload.name}`);
    },
  });
  const instance = createPageInstance(page);

  page.initSpeechPlayer.call(instance);
  await page.speakText.call(instance, 'test');

  assert.equal(wxState.toasts.length, 1);
  assert.equal(wxState.toasts[0].title, 'tts down');
});
