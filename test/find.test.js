'use strict';

const assert = require('node:assert/strict');
const {
  findInText,
  findMatches,
  expandReplacement,
  applyCase,
} = require('../media/find');

// Literal, case-insensitive matching by default.
assert.deepEqual(
  findInText('Hello hello HELLO', 'hello', false).map((hit) => hit.index),
  [0, 6, 12]
);
assert.deepEqual(
  findInText('Hello hello HELLO', 'hello', true).map((hit) => hit.index),
  [6]
);

// Matches do not overlap.
assert.deepEqual(findInText('aaaa', 'aa', true), [
  { index: 0, length: 2 },
  { index: 2, length: 2 },
]);

// An empty query produces no matches.
assert.deepEqual(findInText('anything', '', false), []);
assert.deepEqual(findMatches('anything', '', false), []);

// Matches across multiple lines report line/ch positions and absolute offsets.
{
  const text = 'first line\nsecond line\nfirst again';
  const matches = findMatches(text, 'first', false);

  assert.equal(matches.length, 2);
  assert.deepEqual(
    matches.map((match) => ({
      line: match.line,
      ch: match.ch,
      endLine: match.endLine,
      endCh: match.endCh,
      text: match.text,
    })),
    [
      { line: 0, ch: 0, endLine: 0, endCh: 5, text: 'first' },
      { line: 2, ch: 0, endLine: 2, endCh: 5, text: 'first' },
    ]
  );

  assert.equal(text.slice(matches[0].from, matches[0].to), 'first');
  assert.equal(text.slice(matches[1].from, matches[1].to), 'first');
}

// Case sensitivity and non-ASCII text.
{
  const matches = findMatches('Café CAFÉ café', 'café', false);
  assert.deepEqual(
    matches.map((match) => match.ch),
    [0, 5, 10]
  );
  assert.deepEqual(
    findMatches('Café CAFÉ café', 'café', true).map((match) => match.ch),
    [10]
  );
}

// Whole word matching ignores the flag when the query edge is punctuation.
{
  const text = 'foo foobar barfoo foo_bar foo';
  assert.deepEqual(
    findMatches(text, 'foo', { wholeWord: true }).map((match) => match.from),
    [0, 26]
  );
  assert.deepEqual(
    findInText('foo foobar foo', 'foo', { wholeWord: true }).map(
      (hit) => hit.index
    ),
    [0, 11]
  );
}

// Regular expressions, capture groups and line anchors.
{
  const matches = findMatches('a1 b2 c3', '([a-z])(\\d)', {
    regex: true,
  });
  assert.equal(matches.length, 3);
  assert.deepEqual(matches[0].groups, ['a1', 'a', '1']);
  assert.equal(matches[2].text, 'c3');

  const named = findMatches('a1', '(?<letter>[a-z])(?<digit>\\d)', {
    regex: true,
  })[0];
  assert.deepEqual(named.namedGroups, { letter: 'a', digit: '1' });

  assert.deepEqual(
    findMatches('foo\nbar\nfoo', '^foo', { regex: true }).map(
      (match) => match.line
    ),
    [0, 2]
  );

  assert.deepEqual(
    findInText('a1 b2', '[a-z]\\d', { regex: true }).map(
      (hit) => hit.index
    ),
    [0, 3]
  );
}

// Invalid regular expressions throw instead of hanging the find UI.
assert.throws(
  () => findMatches('text', '[', { regex: true }),
  SyntaxError
);

// Replacement expansion follows JavaScript-style groups.
{
  const match = {
    text: 'ab',
    groups: ['ab', 'a', 'b'],
    namedGroups: { first: 'a', second: 'b' },
  };

  assert.equal(expandReplacement('$1-$&-$2', match), 'a-ab-b');
  assert.equal(expandReplacement('$$1', match), '$1');
  assert.equal(expandReplacement('$9', match), '');
  assert.equal(
    expandReplacement('$<first>-$<second>', match),
    'a-b'
  );
}

// Preserve case adapts the replacement to the matched text.
assert.equal(applyCase('FOO', 'bar'), 'BAR');
assert.equal(applyCase('foo', 'BAR'), 'bar');
assert.equal(applyCase('Foo', 'bar'), 'Bar');
assert.equal(applyCase('fOo', 'Bar'), 'Bar');

// A query longer than the text returns nothing.
assert.deepEqual(findMatches('abc', 'abcdef', false), []);

console.log('find tests passed');
