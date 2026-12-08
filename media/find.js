(function (root, factory) {
  'use strict';

  const api = factory();

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.MarkdownSliderFind = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * @typedef {object} FindOptions
   * @property {boolean} [caseSensitive] Match case.
   * @property {boolean} [wholeWord] Only match whole words.
   * @property {boolean} [regex] Treat the query as a regular expression.
   */

  /**
   * @param {boolean | FindOptions} [options]
   * @returns {Required<FindOptions>}
   */
  function normalizeOptions(options) {
    if (typeof options === 'boolean') {
      return {
        caseSensitive: options,
        wholeWord: false,
        regex: false,
      };
    }

    return {
      caseSensitive: !!(options && options.caseSensitive),
      wholeWord: !!(options && options.wholeWord),
      regex: !!(options && options.regex),
    };
  }

  /**
   * @param {string} value
   * @returns {string}
   */
  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * @param {string} query
   * @param {Required<FindOptions>} options
   * @returns {RegExp}
   */
  function buildRegExp(query, options) {
    const source = options.regex ? query : escapeRegExp(query);
    const flags = options.caseSensitive ? 'gm' : 'gim';
    return new RegExp(source, flags);
  }

  /**
   * @param {string} char
   * @returns {boolean}
   */
  function isWordChar(char) {
    return !!char && /[\p{L}\p{N}_]/u.test(char);
  }

  /**
   * Check the characters around a match. Only boundaries that touch a word
   * character in the query are enforced, so searching for punctuation still
   * works.
   *
   * @param {string} text
   * @param {number} index
   * @param {number} length
   * @returns {boolean}
   */
  function isWholeWordMatch(text, index, length) {
    const before = index > 0 ? text[index - 1] : '';
    const after = index + length < text.length ? text[index + length] : '';
    const first = text[index] || '';
    const last = text[index + length - 1] || '';

    if (isWordChar(first) && isWordChar(before)) {
      return false;
    }
    if (isWordChar(last) && isWordChar(after)) {
      return false;
    }

    return true;
  }

  /**
   * Find all non-overlapping occurrences of `query` within `text`.
   *
   * The returned indexes are UTF-16 offsets, so they can be used directly with
   * CodeMirror's line/ch positions and DOM text-node slices.
   *
   * @param {string} text
   * @param {string} query
   * @param {boolean | FindOptions} [options]
   * @returns {{ index: number, length: number }[]}
   */
  function findInText(text, query, options) {
    if (!query) {
      return [];
    }

    const settings = normalizeOptions(options);
    const pattern = buildRegExp(query, settings);
    const value = String(text);
    const results = [];
    let match;

    while ((match = pattern.exec(value)) !== null) {
      const matched = match[0];
      const length = matched.length;

      // Zero-length matches cannot be highlighted or replaced meaningfully.
      // Advance past them so the global regexp cannot loop forever.
      if (length === 0) {
        if (pattern.lastIndex === match.index) {
          pattern.lastIndex += 1;
        }
        continue;
      }

      if (settings.wholeWord && !isWholeWordMatch(value, match.index, length)) {
        continue;
      }

      results.push({ index: match.index, length: length });
    }

    return results;
  }

  /**
   * @param {number[]} lineStarts
   * @param {number} offset
   * @returns {{ line: number, ch: number }}
   */
  function positionAt(lineStarts, offset) {
    let low = 0;
    let high = lineStarts.length - 1;
    let line = 0;

    while (low <= high) {
      const middle = (low + high) >> 1;
      if (lineStarts[middle] <= offset) {
        line = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }

    return { line: line, ch: offset - lineStarts[line] };
  }

  /**
   * Find all occurrences across the document, reporting both UTF-16 offsets
   * and CodeMirror line/ch positions. Captures are included for regex queries
   * so `$1` style replacement strings can be expanded.
   *
   * @param {string} text
   * @param {string} query
   * @param {boolean | FindOptions} [options]
   * @returns {{
   *   line: number,
   *   ch: number,
   *   endLine: number,
   *   endCh: number,
   *   from: number,
   *   to: number,
   *   text: string,
   *   groups: string[],
   *   namedGroups: Record<string, string> | null,
   * }[]}
   */
  function findMatches(text, query, options) {
    if (!query) {
      return [];
    }

    const settings = normalizeOptions(options);
    const pattern = buildRegExp(query, settings);
    const source = String(text);
    const lineStarts = [0];

    for (let index = 0; index < source.length; index++) {
      if (source.charCodeAt(index) === 10) {
        lineStarts.push(index + 1);
      }
    }

    const matches = [];
    let match;

    while ((match = pattern.exec(source)) !== null) {
      const matched = match[0];
      const length = matched.length;

      if (length === 0) {
        if (pattern.lastIndex === match.index) {
          pattern.lastIndex += 1;
        }
        continue;
      }

      if (
        settings.wholeWord &&
        !isWholeWordMatch(source, match.index, length)
      ) {
        continue;
      }

      const start = positionAt(lineStarts, match.index);
      const end = positionAt(lineStarts, match.index + length);

      matches.push({
        line: start.line,
        ch: start.ch,
        endLine: end.line,
        endCh: end.ch,
        from: match.index,
        to: match.index + length,
        text: matched,
        groups: Array.from(match),
        namedGroups: match.groups ? Object.assign({}, match.groups) : null,
      });
    }

    return matches;
  }

  /**
   * Expand `$&`, `$1`, `$<name>` and `$$` in a replacement string.
   *
   * @param {string} replacement
   * @param {{ text: string, groups?: string[],
   *           namedGroups?: Record<string, string> | null }} match
   * @returns {string}
   */
  function expandReplacement(replacement, match) {
    const groups = (match && match.groups) || [];
    const named = (match && match.namedGroups) || {};

    return String(replacement).replace(
      /\$(\$|&|\d{1,2}|<([^>]*)>)/g,
      (token, key, name) => {
        if (key === '$') {
          return '$';
        }
        if (key === '&') {
          return groups[0] || '';
        }
        if (key.charAt(0) === '<') {
          const value = named[name];
          return value == null ? '' : value;
        }

        const index = Number.parseInt(key, 10);
        const value = groups[index];
        return value == null ? '' : value;
      }
    );
  }

  /**
   * Rewrite a replacement to follow the casing of the matched text.
   *
   * @param {string} original
   * @param {string} replacement
   * @returns {string}
   */
  function applyCase(original, replacement) {
    const source = String(original || '');
    const value = String(replacement || '');

    if (!source || !value) {
      return value;
    }

    if (source === source.toUpperCase() && source !== source.toLowerCase()) {
      return value.toUpperCase();
    }

    if (source === source.toLowerCase() && source !== source.toUpperCase()) {
      return value.toLowerCase();
    }

    if (
      /^\p{Lu}/u.test(source) &&
      source.slice(1) === source.slice(1).toLowerCase()
    ) {
      return value.replace(/^\p{L}/u, (char) => char.toUpperCase());
    }

    return value;
  }

  return {
    findInText,
    findMatches,
    expandReplacement,
    applyCase,
  };
});
