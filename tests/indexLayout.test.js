const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const indexWxssPath = path.resolve(
  __dirname,
  '../miniprogram/pages/index/index.wxss'
);

test('homepage quick-match cards use a device-safe two-column layout', () => {
  const source = fs.readFileSync(indexWxssPath, 'utf8');

  assert.match(
    source,
    /\.category-grid\s*\{[\s\S]*justify-content:\s*space-between;/,
  );
  assert.match(
    source,
    /\.category-card\s*\{[\s\S]*width:\s*48(\.\d+)?%;/,
  );
  assert.doesNotMatch(source, /\.category-grid\s*\{[\s\S]*gap:/);
  assert.doesNotMatch(source, /\.category-card\s*\{[\s\S]*calc\(/);
});
