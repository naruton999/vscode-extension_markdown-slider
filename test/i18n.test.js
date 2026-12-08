'use strict';

const assert = require('node:assert/strict');
const {
  messages,
  resolveLanguage,
  create,
} = require('../media/i18n');

// Japanese is the default; every other language falls back to English.
assert.equal(resolveLanguage(''), 'ja');
assert.equal(resolveLanguage(undefined), 'ja');
assert.equal(resolveLanguage('ja'), 'ja');
assert.equal(resolveLanguage('ja-JP'), 'ja');
assert.equal(resolveLanguage('ja_JP'), 'ja');
assert.equal(resolveLanguage('en'), 'en');
assert.equal(resolveLanguage('en-US'), 'en');
assert.equal(resolveLanguage('fr'), 'en');

// Both dictionaries expose the same keys.
assert.deepEqual(
  Object.keys(messages.ja).sort(),
  Object.keys(messages.en).sort()
);

// Placeholders are replaced, unknown keys are preserved.
assert.equal(
  create('ja').t('divider.valueText', { value: 42 }),
  '上から 42%'
);
assert.equal(
  create('en').t('divider.valueText', { value: 42 }),
  '42% from top'
);
assert.equal(
  create('ja').t('host.linkFailed', { href: 'other.md' }),
  'Markdown Slider: 「other.md」を開けませんでした。'
);
assert.equal(create('en').t('host.linkFailed', { href: 'other.md' }),
  'Markdown Slider: could not open "other.md".'
);
assert.equal(create('ja').t('missing.key'), 'missing.key');

// The UI defaults to Japanese and switches to English for non-Japanese.
assert.equal(create('ja').t('toolbar.outline'), 'アウトライン');
assert.equal(create('en').t('toolbar.outline'), 'Outline');
assert.equal(create('fr').language, 'en');
assert.equal(create('fr').t('toolbar.outline'), 'Outline');

console.log('i18n tests passed');
