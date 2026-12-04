(function (root, factory) {
  'use strict';

  const api = factory();

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.MarkdownSliderScrollSync = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * @param {number} value
   * @param {number} minimum
   * @param {number} maximum
   * @returns {number}
   */
  function clamp(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value));
  }

  /**
   * @typedef {object} RawEntry
   * @property {number} line
   * @property {number} endLine
   * @property {number} top
   * @property {number} height
   * @property {number} [depth]
   */

  /**
   * @typedef {object} Entry
   * @property {number} line
   * @property {number} endLine
   * @property {number} top
   * @property {number} height
   * @property {number} bottom
   * @property {number} span
   * @property {number} depth
   * @property {Entry | null} parent
   * @property {boolean} hasChild
   */

  /**
   * @param {RawEntry[]} rawEntries
   * @returns {Entry[]}
   */
  function normalize(rawEntries) {
    /** @type {Entry[]} */
    const entries = [];

    for (const raw of rawEntries || []) {
      const line = Number(raw.line);
      const top = Number(raw.top);
      const rawHeight = Number(raw.height);
      const rawDepth = Number(raw.depth);

      if (!Number.isFinite(line) || !Number.isFinite(top)) {
        continue;
      }

      const height =
        Number.isFinite(rawHeight) && rawHeight > 0 ? rawHeight : 0;
      let endLine = Number(raw.endLine);

      if (!Number.isFinite(endLine) || endLine <= line) {
        endLine = line + 1;
      }

      entries.push({
        line,
        endLine,
        top,
        height,
        bottom: top + height,
        span: endLine - line,
        depth: Number.isFinite(rawDepth) ? rawDepth : 0,
        parent: null,
        hasChild: false,
      });
    }

    return entries;
  }

  /**
   * Build the line <-> preview-position index.
   *
   * Only leaf entries (entries without a nested data-line element) are used
   * for interpolation. This avoids the table/row and list-item/paragraph
   * conflicts where a parent and its child describe the same source lines.
   *
   * @param {RawEntry[]} rawEntries
   * @returns {{ leaves: Entry[], byTop: Entry[] }}
   */
  function buildIndex(rawEntries) {
    const entries = normalize(rawEntries);

    if (entries.length === 0) {
      return { leaves: [], byTop: [] };
    }

    // Outer ranges come first. For identical ranges, the shallower DOM node is
    // the parent, so the deeper node becomes the leaf.
    const ordered = entries.slice().sort((a, b) => {
      return (
        a.line - b.line ||
        b.span - a.span ||
        a.depth - b.depth ||
        a.top - b.top
      );
    });

    /** @type {Entry[]} */
    const stack = [];

    for (const entry of ordered) {
      while (stack.length > 0) {
        const parent = stack[stack.length - 1];
        if (parent.endLine <= entry.line) {
          stack.pop();
        } else {
          break;
        }
      }

      if (stack.length > 0) {
        const parent = stack[stack.length - 1];
        if (parent.endLine >= entry.endLine) {
          entry.parent = parent;
          parent.hasChild = true;
        }
      }

      stack.push(entry);
    }

    const leaves = entries.filter((entry) => !entry.hasChild);
    leaves.sort((a, b) => a.line - b.line || a.top - b.top);

    const byTop = leaves.slice().sort((a, b) => {
      return a.top - b.top || a.line - b.line;
    });

    return { leaves, byTop };
  }

  /**
   * @param {{ leaves: Entry[] }} index
   * @param {number} targetLine
   * @returns {number | null}
   */
  function topForLine(index, targetLine) {
    const leaves = index && index.leaves;

    if (!leaves || leaves.length === 0) {
      return null;
    }

    const target = Math.max(0, Number(targetLine) || 0);
    let low = 0;
    let high = leaves.length - 1;
    let position = -1;

    while (low <= high) {
      const middle = (low + high) >> 1;
      if (leaves[middle].line <= target) {
        position = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }

    if (position < 0) {
      const first = leaves[0];
      if (first.line <= 0) {
        return first.top;
      }
      return clamp(target / first.line, 0, 1) * first.top;
    }

    const entry = leaves[position];

    if (target < entry.endLine) {
      const span = Math.max(1e-6, entry.endLine - entry.line);
      const fraction =
        entry.height > 0 ? clamp((target - entry.line) / span, 0, 1) : 0;
      return entry.top + fraction * entry.height;
    }

    const next = leaves[position + 1];

    if (!next) {
      return entry.bottom;
    }

    if (next.line <= entry.endLine) {
      return Math.max(entry.bottom, next.top);
    }

    const gapStart = Math.min(entry.bottom, next.top);
    const gapEnd = next.top;
    if (gapEnd <= gapStart) {
      return gapStart;
    }

    const fraction = clamp(
      (target - entry.endLine) / (next.line - entry.endLine),
      0,
      1
    );
    return gapStart + fraction * (gapEnd - gapStart);
  }

  /**
   * @param {{ byTop: Entry[] }} index
   * @param {number} targetY
   * @returns {number | null}
   */
  function lineForY(index, targetY) {
    const entries = index && index.byTop;

    if (!entries || entries.length === 0) {
      return null;
    }

    const target = Math.max(0, Number(targetY) || 0);
    let low = 0;
    let high = entries.length - 1;
    let position = -1;

    while (low <= high) {
      const middle = (low + high) >> 1;
      if (entries[middle].top <= target) {
        position = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }

    if (position < 0) {
      const first = entries[0];
      if (first.top <= 0) {
        return first.line;
      }
      return clamp(target / first.top, 0, 1) * first.line;
    }

    const entry = entries[position];

    if (target <= entry.bottom) {
      const span = Math.max(1e-6, entry.endLine - entry.line);
      const fraction =
        entry.height > 0 ? clamp((target - entry.top) / entry.height, 0, 1) : 0;
      return entry.line + fraction * span;
    }

    const next = entries[position + 1];
    if (!next) {
      return entry.endLine;
    }

    if (next.top <= entry.bottom) {
      return next.line;
    }

    const gap = next.top - entry.bottom;
    const fraction = clamp((target - entry.bottom) / gap, 0, 1);
    return entry.endLine + fraction * (next.line - entry.endLine);
  }

  /**
   * Near the document edges, prefer showing the very beginning/end over exact
   * seam alignment. The correction fades in over one visible pane height.
   *
   * @param {number} value seam-aligned target scroll position
   * @param {number} scroll current scroll position of the driving pane
   * @param {number} maxScroll maximum scroll position of the driving pane
   * @param {number} range fade-in distance in pixels
   * @param {number} topValue scroll position that shows the document start
   * @param {number} bottomValue scroll position that shows the document end
   * @returns {number}
   */
  function blendFromEdge(
    value,
    scroll,
    maxScroll,
    range,
    topValue,
    bottomValue
  ) {
    const maximum = Math.max(0, Number(maxScroll) || 0);
    const position = clamp(Number(scroll) || 0, 0, maximum);
    const distance = Math.max(1, Number(range) || 0);
    let result = Number(value);

    if (!Number.isFinite(result)) {
      result = topValue;
    }

    if (position <= 0) {
      return topValue;
    }

    if (position >= maximum) {
      return bottomValue;
    }

    if (position < distance) {
      const factor = position / distance;
      result = topValue + (result - topValue) * factor;
    }

    const remaining = maximum - position;
    if (remaining < distance) {
      const factor = remaining / distance;
      result = bottomValue + (result - bottomValue) * factor;
    }

    return result;
  }

  return {
    buildIndex,
    topForLine,
    lineForY,
    blendFromEdge,
  };
});
