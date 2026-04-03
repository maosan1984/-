const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');

test('shared role catalog excludes retired roles everywhere', () => {
  const roleCatalog = require(path.resolve(
    repoRoot,
    'miniprogram/config/roles.js'
  ));

  assert.deepEqual(roleCatalog.CATEGORY_ROLE_IDS.boss, [
    'huabing',
    'yazha',
    'pua',
  ]);
  assert.equal(roleCatalog.ALL_ROLE_IDS.includes('kpi'), false);

  const chatSource = fs.readFileSync(
    path.resolve(repoRoot, 'miniprogram/pages/chat/chat.js'),
    'utf8'
  );
  const generateReplySource = fs.readFileSync(
    path.resolve(repoRoot, 'cloudfunctions/generateReply/index.js'),
    'utf8'
  );

  assert.equal(chatSource.includes('kpi:'), false);
  assert.equal(generateReplySource.includes('kpi:'), false);
});

test('unused template artifacts are removed from the app workspace', () => {
  assert.equal(
    fs.existsSync(path.resolve(repoRoot, 'miniprogram/pages/example')),
    false
  );
  assert.equal(
    fs.existsSync(path.resolve(repoRoot, 'miniprogram/pages/example/index.js')),
    false
  );
  assert.equal(
    fs.existsSync(
      path.resolve(repoRoot, 'cloudfunctions/quickstartFunctions/index.js')
    ),
    false
  );

  const speechToTextPackage = JSON.parse(
    fs.readFileSync(
      path.resolve(repoRoot, 'cloudfunctions/speechToText/package.json'),
      'utf8'
    )
  );

  assert.equal('axios' in speechToTextPackage.dependencies, false);
});

test('root tooling and cloud deployment config match the cleaned voice architecture', () => {
  const packageJson = JSON.parse(
    fs.readFileSync(path.resolve(repoRoot, 'package.json'), 'utf8')
  );
  const projectConfig = JSON.parse(
    fs.readFileSync(path.resolve(repoRoot, 'project.config.json'), 'utf8')
  );
  const deployConfig = JSON.parse(
    fs.readFileSync(
      path.resolve(repoRoot, 'cloudbaserc.realtime-asr.json'),
      'utf8'
    )
  );

  assert.equal(packageJson.scripts.test, 'node --test');
  assert.equal(projectConfig.projectname, '吵一架');
  assert.deepEqual(projectConfig.condition.miniprogram.list, []);

  const functionNames = deployConfig.functions.map((item) => item.name);
  assert.equal(functionNames.includes('speechToText'), true);
  assert.equal(functionNames.includes('generateReply'), true);

  const textToSpeechConfig = deployConfig.functions.find(
    (item) => item.name === 'textToSpeech'
  );
  assert.equal('TENCENT_ASR_ENGINE' in textToSpeechConfig.envVariables, false);
  assert.equal('TENCENT_ASR_FORMAT' in textToSpeechConfig.envVariables, false);

  const deployScript = fs.readFileSync(
    path.resolve(repoRoot, 'uploadCloudFunction.sh'),
    'utf8'
  );
  assert.equal(deployScript.includes('quickstartFunctions'), false);
  assert.match(deployScript, /speechToText/);
  assert.match(deployScript, /textToSpeech/);
  assert.match(deployScript, /createRealtimeAsrSession/);
  assert.match(deployScript, /generateReply/);
  assert.match(deployScript, /battleProfile/);
});
