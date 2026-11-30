'use strict';

/**
 * Compute the smallest single replacement that turns `oldText` into `newText`.
 *
 * The webview sends the whole buffer on every change. Replacing only the
 * changed span keeps VS Code's undo stack, cursor positions and other views of
 * the document in a much better state than replacing the whole document.
 *
 * Offsets are UTF-16 code unit offsets, matching TextDocument#positionAt.
 *
 * @param {string} oldText
 * @param {string} newText
 * @returns {{ start: number, end: number, text: string }}
 */
function computeTextEdit(oldText, newText) {
  if (oldText === newText) {
    return { start: 0, end: 0, text: '' };
  }

  const oldLength = oldText.length;
  const newLength = newText.length;

  let start = 0;
  while (
    start < oldLength &&
    start < newLength &&
    oldText.charCodeAt(start) === newText.charCodeAt(start)
  ) {
    start++;
  }

  let oldEnd = oldLength;
  let newEnd = newLength;
  while (
    oldEnd > start &&
    newEnd > start &&
    oldText.charCodeAt(oldEnd - 1) === newText.charCodeAt(newEnd - 1)
  ) {
    oldEnd--;
    newEnd--;
  }

  // Never cut a surrogate pair in half. VS Code positions are UTF-16 based and
  // a range that starts/ends between a high and a low surrogate is invalid.
  if (
    start > 0 &&
    start < oldLength &&
    isHighSurrogate(oldText.charCodeAt(start - 1)) &&
    isLowSurrogate(oldText.charCodeAt(start))
  ) {
    start--;
  }

  if (
    oldEnd > start &&
    oldEnd < oldLength &&
    isHighSurrogate(oldText.charCodeAt(oldEnd - 1)) &&
    isLowSurrogate(oldText.charCodeAt(oldEnd))
  ) {
    oldEnd++;
    newEnd++;
  }

  return {
    start,
    end: oldEnd,
    text: newText.slice(start, newEnd),
  };
}

function isHighSurrogate(code) {
  return code >= 0xd800 && code <= 0xdbff;
}

function isLowSurrogate(code) {
  return code >= 0xdc00 && code <= 0xdfff;
}

module.exports = { computeTextEdit };
