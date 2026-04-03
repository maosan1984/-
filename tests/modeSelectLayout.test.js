const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const modeSelectWxmlPath = path.resolve(
  __dirname,
  '../miniprogram/pages/mode-select/mode-select.wxml'
);
const modeSelectWxssPath = path.resolve(
  __dirname,
  '../miniprogram/pages/mode-select/mode-select.wxss'
);

test('mode select page uses separate device-safe grids for styles and levels', () => {
  const wxml = fs.readFileSync(modeSelectWxmlPath, 'utf8');
  const wxss = fs.readFileSync(modeSelectWxssPath, 'utf8');

  assert.match(wxml, /<view class="style-grid">/);
  assert.match(wxml, /<view class="level-grid">/);

  assert.match(
    wxss,
    /\.style-grid\s*\{[\s\S]*justify-content:\s*space-between;/,
  );
  assert.match(
    wxss,
    /\.style-card\s*\{[\s\S]*width:\s*48(\.\d+)?%;/,
  );

  assert.match(
    wxss,
    /\.level-grid\s*\{[\s\S]*justify-content:\s*space-between;/,
  );
  assert.match(
    wxss,
    /\.level-card\s*\{[\s\S]*width:\s*31(\.\d+)?%;/,
  );

  assert.doesNotMatch(wxss, /\.style-grid\s*\{[\s\S]*gap:/);
  assert.doesNotMatch(wxss, /\.level-grid\s*\{[\s\S]*gap:/);
});
