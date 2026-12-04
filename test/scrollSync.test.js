'use strict';

const assert = require('node:assert/strict');
const {
  buildIndex,
  topForLine,
  lineForY,
  blendFromEdge,
} = require('../media/scrollSync');

const EPSILON = 1e-6;

function assertClose(actual, expected, message) {
  assert.ok(
    Math.abs(actual - expected) <= EPSILON,
    `${message || 'value'}: expected ${expected}, got ${actual}`
  );
}

// Two plain blocks with a gap between them.
{
  const index = buildIndex([
    { line: 0, endLine: 5, top: 0, height: 100, depth: 1 },
    { line: 6, endLine: 10, top: 120, height: 80, depth: 1 },
  ]);

  assert.deepEqual(
    index.leaves.map((entry) => entry.line),
    [0, 6]
  );
  assertClose(topForLine(index, 0), 0);
  assertClose(topForLine(index, 2.5), 50);
  assertClose(topForLine(index, 5.5), 110);
  assertClose(topForLine(index, 8), 160);
  assertClose(topForLine(index, 20), 200);

  assertClose(lineForY(index, 0), 0);
  assertClose(lineForY(index, 50), 2.5);
  assertClose(lineForY(index, 110), 5.5);
  assertClose(lineForY(index, 160), 8);
  assertClose(lineForY(index, 1000), 10);
}

// Nested table: only rows (leaves) are used, not the table element.
{
  const index = buildIndex([
    { line: 0, endLine: 4, top: 0, height: 120, depth: 1 },
    { line: 0, endLine: 1, top: 0, height: 30, depth: 3 },
    { line: 2, endLine: 3, top: 30, height: 30, depth: 3 },
    { line: 3, endLine: 4, top: 60, height: 30, depth: 3 },
  ]);

  assert.deepEqual(
    index.leaves.map((entry) => entry.line),
    [0, 2, 3]
  );
  assertClose(topForLine(index, 0.5), 15);
  assertClose(topForLine(index, 1.5), 30);
  assertClose(topForLine(index, 2.5), 45);
  assertClose(topForLine(index, 3.5), 75);
  assertClose(lineForY(index, 15), 0.5);
  assertClose(lineForY(index, 30), 2);
  assertClose(lineForY(index, 45), 2.5);
}

// list_item and paragraph describe the same lines; the paragraph wins.
{
  const index = buildIndex([
    { line: 0, endLine: 3, top: 0, height: 80, depth: 1 },
    { line: 0, endLine: 3, top: 6, height: 70, depth: 2 },
  ]);

  assert.equal(index.leaves.length, 1);
  assertClose(topForLine(index, 1.5), 41);
  assertClose(lineForY(index, 41), 1.5);
}

// The mapping is monotonic across nested blocks and gaps.
{
  const index = buildIndex([
    { line: 0, endLine: 4, top: 0, height: 120, depth: 1 },
    { line: 0, endLine: 1, top: 0, height: 30, depth: 3 },
    { line: 2, endLine: 3, top: 30, height: 30, depth: 3 },
    { line: 3, endLine: 4, top: 60, height: 30, depth: 3 },
    { line: 5, endLine: 8, top: 150, height: 90, depth: 1 },
  ]);

  let previous = -Infinity;
  for (let line = 0; line <= 12; line += 0.1) {
    const top = topForLine(index, line);
    assert.ok(top >= previous - EPSILON, `top decreased at line ${line}`);
    previous = top;
  }
}

// Before the first element.
{
  const index = buildIndex([
    { line: 5, endLine: 6, top: 50, height: 20, depth: 1 },
  ]);

  assertClose(topForLine(index, 0), 0);
  assertClose(topForLine(index, 2.5), 25);
  assertClose(topForLine(index, 5), 50);
  assertClose(lineForY(index, 0), 0);
  assertClose(lineForY(index, 25), 2.5);
  assertClose(lineForY(index, 50), 5);
}

// Zero-height elements still get a usable anchor.
{
  const index = buildIndex([
    { line: 0, endLine: 2, top: 10, height: 0, depth: 1 },
    { line: 3, endLine: 4, top: 20, height: 10, depth: 1 },
  ]);

  assertClose(topForLine(index, 0), 10);
  assertClose(topForLine(index, 1), 10);
  assertClose(topForLine(index, 2.5), 15);
  assertClose(topForLine(index, 3), 20);
  assertClose(lineForY(index, 10), 0);
  assertClose(lineForY(index, 15), 2.5);
  assertClose(lineForY(index, 20), 3);
}

// Empty input falls back to the caller's proportional mapping.
{
  const index = buildIndex([]);
  assert.equal(topForLine(index, 3), null);
  assert.equal(lineForY(index, 30), null);
}

// Edge blending keeps the document start/end visible.
{
  assert.equal(blendFromEdge(500, 0, 1000, 200, 0, 1000), 0);
  assert.equal(blendFromEdge(500, 1000, 1000, 200, 0, 1000), 1000);
  assert.equal(blendFromEdge(500, 100, 1000, 200, 0, 1000), 250);
  assert.equal(blendFromEdge(500, 900, 1000, 200, 0, 1000), 750);
  assert.equal(blendFromEdge(500, 500, 1000, 200, 0, 1000), 500);
  assert.equal(blendFromEdge(500, -50, 0, 200, 0, 0), 0);
}

console.log('scrollSync tests passed');
