'use strict';

const assert = require('node:assert/strict');
const { computeTextEdit } = require('../src/textEdit');

/**
 * Apply the computed edit to the old text, exactly like the extension does
 * through a VS Code TextEdit.
 *
 * @param {string} oldText
 * @param {string} newText
 * @returns {{ result: string, edit: { start: number, end: number, text: string } }}
 */
function applyEdit(oldText, newText) {
  const edit = computeTextEdit(oldText, newText);
  const result =
    oldText.slice(0, edit.start) + edit.text + oldText.slice(edit.end);

  return { result, edit };
}

const roundTripCases = [
  ['', ''],
  ['hello', 'hello'],
  ['hello', 'hello world'],
  ['hello world', 'hello'],
  ['# Title', '# Better title'],
  ['abc\ndef\n', 'abc\nxyz\ndef\n'],
  ['日本語のテキスト', '日本語のテキストです'],
  ['😀abc', '😀xabc'],
  ['a😀b', 'a😁b'],
  ['x😀', 'y😀'],
  ['line 1\nline 2', 'line 1\nline 2\nline 3'],
  ['- [ ] task', '- [x] task'],
];

for (const [oldText, newText] of roundTripCases) {
  const { result } = applyEdit(oldText, newText);
  assert.equal(
    result,
    newText,
    `round trip failed for ${JSON.stringify(oldText)} -> ${JSON.stringify(
      newText
    )}`
  );
}

// The edit should be the changed span, not the whole document.
{
  const oldText = 'hello world';
  const newText = 'hello brave world';
  const { edit } = applyEdit(oldText, newText);

  assert.equal(edit.start, 6);
  assert.equal(edit.end, 6);
  assert.equal(edit.text, 'brave ');
}

// Deleting a middle range.
{
  const oldText = 'one two three';
  const newText = 'one three';
  const { edit } = applyEdit(oldText, newText);

  assert.equal(edit.start, 5);
  assert.equal(edit.end, 9);
  assert.equal(edit.text, '');
}

// An unchanged document produces an empty edit at offset 0.
{
  const { edit } = applyEdit('same', 'same');
  assert.deepEqual(edit, { start: 0, end: 0, text: '' });
}

// Surrogate pairs must not be split by the edit boundaries.
{
  const oldText = 'a😀';
  const newText = 'a😁';
  const { edit } = applyEdit(oldText, newText);

  assert.equal(edit.start, 1);
  assert.equal(edit.end, 3);
  assert.equal(edit.text, '😁');
}

{
  const oldText = 'x\uD83D\uDE00';
  const newText = 'y\uD83E\uDE00';
  const { edit } = applyEdit(oldText, newText);

  assert.equal(edit.start, 0);
  assert.equal(edit.end, 3);
  assert.equal(edit.text, newText);
}

console.log(`textEdit: ${roundTripCases.length + 4} checks passed`);
