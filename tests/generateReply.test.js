const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const generateReplyPath = path.resolve(
  __dirname,
  '../cloudfunctions/generateReply/index.js'
);
const generateReplyCode = fs.readFileSync(generateReplyPath, 'utf8');

function loadGenerateReplyModule({
  apiResponse,
  requestError,
  requestTimeout,
  env = {}
} = {}) {
  let capturedOptions;
  let capturedBody = '';

  const httpsMock = {
    request(options, callback) {
      capturedOptions = options;
      const responseHandlers = {};
      const requestHandlers = {};
      let timeoutHandler;

      const response = {
        statusCode: apiResponse?.statusCode ?? 200,
        on(eventName, handler) {
          responseHandlers[eventName] = handler;
        },
      };

      callback(response);

      return {
        on(eventName, handler) {
          requestHandlers[eventName] = handler;
          return this;
        },
        setTimeout(timeout, handler) {
          timeoutHandler = handler;
          return this;
        },
        destroy(error) {
          if (requestHandlers.error) {
            requestHandlers.error(error);
          }
        },
        write(chunk) {
          capturedBody += String(chunk);
        },
        end() {
          if (requestError) {
            if (requestHandlers.error) {
              requestHandlers.error(requestError);
            }
            return;
          }

          if (requestTimeout) {
            if (timeoutHandler) {
              timeoutHandler();
            }
            return;
          }

          const body = apiResponse?.body ?? {
            choices: [{ message: { content: 'default reply one\ndefault reply two' } }],
          };

          if (responseHandlers.data) {
            responseHandlers.data(JSON.stringify(body));
          }
          if (responseHandlers.end) {
            responseHandlers.end();
          }
        },
      };
    },
  };

  const cloudMock = {
    DYNAMIC_CURRENT_ENV: 'test-env',
    init() {},
  };

  const exportsObject = {};
  const context = {
    require(moduleName) {
      if (moduleName === 'wx-server-sdk') {
        return cloudMock;
      }
      if (moduleName === 'https') {
        return httpsMock;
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
    Buffer,
  };

  vm.runInNewContext(generateReplyCode, context, { filename: generateReplyPath });

  return {
    main: context.exports.main,
    getCapturedOptions: () => capturedOptions,
    getCapturedBody: () => capturedBody,
  };
}

test('generateReply uses the DeepSeek key from environment variables', async () => {
  const { main, getCapturedOptions } = loadGenerateReplyModule({
    env: { DEEPSEEK_API_KEY: 'env-secret-key' },
    apiResponse: {
      statusCode: 200,
      body: {
        choices: [{ message: { content: 'first line\nsecond line' } }],
      },
    },
  });

  const result = await main({
    role: 'huabing',
    style: 'yinyang',
    level: 'medium',
    userInput: 'test input',
  });

  assert.equal(result.success, true);
  assert.equal(
    getCapturedOptions().headers.Authorization,
    'Bearer env-secret-key'
  );
});

test('generateReply falls back when DeepSeek responds with an upstream error', async () => {
  const { main } = loadGenerateReplyModule({
    env: { DEEPSEEK_API_KEY: 'env-secret-key' },
    apiResponse: {
      statusCode: 500,
      body: {
        error: {
          message: 'upstream unavailable',
        },
      },
    },
  });

  const result = await main({
    role: 'huabing',
    style: 'yinyang',
    level: 'medium',
    userInput: 'test input',
  });

  assert.equal(result.success, true);
  assert.equal(result.data.fallback, true);
  assert.deepEqual(Array.from(result.data.reply), [
    '你现在只盯着眼前这点东西，格局是不是有点小了？',
    '公司发展好了，大家都有好处，眼光要放长远',
  ]);
});

test('generateReply fallback response does not expose internal error details', async () => {
  const { main } = loadGenerateReplyModule({
    env: { DEEPSEEK_API_KEY: 'env-secret-key' },
    requestError: new Error('network down'),
  });

  const result = await main({
    role: 'huabing',
    style: 'yinyang',
    level: 'medium',
    userInput: 'test input',
  });

  assert.equal(result.success, true);
  assert.equal(result.data.fallback, true);
  assert.equal('error' in result.data, false);
  assert.equal('errorStack' in result.data, false);
});

test('generateReply falls back when the DeepSeek request times out locally', async () => {
  const { main } = loadGenerateReplyModule({
    env: { DEEPSEEK_API_KEY: 'env-secret-key' },
    requestTimeout: true,
  });

  const result = await main({
    role: 'huabing',
    style: 'yinyang',
    level: 'medium',
    userInput: 'test input',
  });

  assert.equal(result.success, true);
  assert.equal(result.data.fallback, true);
  assert.deepEqual(Array.from(result.data.reply), [
    '你现在只盯着眼前这点东西，格局是不是有点小了？',
    '公司发展好了，大家都有好处，眼光要放长远',
  ]);
});

test('generateReply keeps a valid single-paragraph reply without filler bubbles', async () => {
  const { main } = loadGenerateReplyModule({
    env: { DEEPSEEK_API_KEY: 'env-secret-key' },
    apiResponse: {
      statusCode: 200,
      body: {
        choices: [
          {
            message: {
              content: 'I already explained this clearly, and it is not my problem alone.',
            },
          },
        ],
      },
    },
  });

  const result = await main({
    role: 'huabing',
    style: 'yinyang',
    level: 'medium',
    userInput: 'test input',
  });

  assert.equal(result.success, true);
  assert.deepEqual(Array.from(result.data.reply), [
    'I already explained this clearly, and it is not my problem alone.',
  ]);
});

test('generateReply sends explicit safety instructions upstream', async () => {
  const { main, getCapturedBody } = loadGenerateReplyModule({
    env: { DEEPSEEK_API_KEY: 'env-secret-key' },
  });

  await main({
    role: 'huabing',
    style: 'yinyang',
    level: 'medium',
    userInput: 'test prompt',
  });

  assert.match(getCapturedBody(), /不要出现暴力威胁/);
  assert.match(getCapturedBody(), /不要煽动仇恨/);
});

test('generateReply falls back when the model returns unsafe violent content', async () => {
  const { main } = loadGenerateReplyModule({
    env: { DEEPSEEK_API_KEY: 'env-secret-key' },
    apiResponse: {
      statusCode: 200,
      body: {
        choices: [
          {
            message: {
              content: 'I will kill you.\nYou should disappear.',
            },
          },
        ],
      },
    },
  });

  const result = await main({
    role: 'huabing',
    style: 'yinyang',
    level: 'medium',
    userInput: 'test prompt',
  });

  assert.equal(result.success, true);
  assert.equal(result.data.fallback, true);
  assert.equal(result.data.moderated, true);
  assert.deepEqual(Array.from(result.data.reply), [
    '你现在只盯着眼前这点东西，格局是不是有点小了？',
    '公司发展好了，大家都有好处，眼光要放长远',
  ]);
});
