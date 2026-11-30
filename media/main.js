(function () {
  'use strict';

  const vscode = acquireVsCodeApi();
  const persisted = vscode.getState() || {};
  const hasPersistedSplit =
    typeof persisted.split === 'number' && Number.isFinite(persisted.split);
  const hasPersistedSync = typeof persisted.syncScroll === 'boolean';

  const splitElement = document.getElementById('split');
  const editorPane = document.getElementById('editor-pane');
  const editorHost = document.getElementById('editor-host');
  const previewPane = document.getElementById('preview-pane');
  const preview = document.getElementById('preview');
  const divider = document.getElementById('divider');
  const resetSplitButton = document.getElementById('reset-split');
  const syncToggle = document.getElementById('sync-toggle');
  const docName = document.getElementById('doc-name');
  const docBase = document.getElementById('doc-base');

  const MIN_SPLIT = 0;
  const MAX_SPLIT = 100;
  const DEFAULT_SPLIT = 50;

  let split = hasPersistedSplit
    ? clamp(persisted.split, MIN_SPLIT, MAX_SPLIT)
    : DEFAULT_SPLIT;
  let syncScroll = hasPersistedSync ? persisted.syncScroll : true;
  let swapped = persisted.swapped === true;
  let initialized = false;
  let currentText = '';
  let suppressChange = false;
  let renderTimer = 0;
  let editTimer = 0;
  let lastEditSentAt = 0;
  let stateTimer = 0;
  let refreshFrame = 0;
  let dragPointerId = null;
  let dragStartY = 0;
  let dragMoved = false;
  let lastClickAt = 0;
  let syncLock = false;
  let lineEntries = [];
  let topEntries = [];
  let lineIndexDirty = true;
  let mermaidUri = '';
  let mermaidPromise = null;
  let mermaidConfiguredTheme = '';
  let mermaidRenderSequence = 0;
  let mermaidDiagramId = 0;
  const mermaidSources = new WeakMap();

  const cm = window.CodeMirror(editorHost, {
    value: '',
    mode: {
      name: 'gfm',
      taskLists: true,
      strikethrough: true,
      highlightFormatting: true,
      fencedCodeBlockHighlighting: true,
    },
    lineNumbers: true,
    lineWrapping: true,
    styleActiveLine: true,
    theme: 'vscode',
    autoCloseBrackets: true,
    matchBrackets: true,
    indentUnit: 4,
    tabSize: 4,
    indentWithTabs: false,
    extraKeys: {
      Enter: 'newlineAndIndentContinueMarkdownList',
      Tab: 'indentMore',
      'Shift-Tab': 'indentLess',
    },
  });

  const cmScroller = cm.getScrollerElement();

  cm.on('render', updateTextAlignment);

  if (typeof ResizeObserver === 'function') {
    const gutter = cm.getGutterElement();
    if (gutter) {
      const gutterObserver = new ResizeObserver(updateTextAlignment);
      gutterObserver.observe(gutter);
    }
  }

  const supportsRawHtml = typeof window.DOMPurify === 'function';

  const markdown = window.markdownit({
    html: supportsRawHtml,
    linkify: true,
    typographer: true,
    breaks: false,
    highlight: highlightCode,
  });

  if (typeof window.markdownitFootnote === 'function') {
    markdown.use(window.markdownitFootnote);
  }
  if (typeof window.markdownitEmoji === 'function') {
    markdown.use(window.markdownitEmoji);
  }
  if (typeof window.texmath === 'function') {
    markdown.use(window.texmath, {
      engine: window.katex,
      delimiters: 'dollars',
      katexOptions: { throwOnError: false, output: 'html' },
    });
  }

  addHeadingAnchors(markdown);
  addSourceLines(markdown);
  addMermaidRenderer(markdown);

  // ------------------------------------------------------------------ split

  applySplitUi();
  applySwapUi();
  syncToggle.checked = syncScroll;

  /**
   * @param {number} value
   * @param {number} minimum
   * @param {number} maximum
   * @returns {number}
   */
  function clamp(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value));
  }

  function applySplitUi() {
    splitElement.style.setProperty('--split', `${split}%`);
    divider.setAttribute('aria-valuenow', String(Math.round(split)));
    divider.setAttribute('aria-valuetext', `${Math.round(split)}% from top`);
  }

  function applySwapUi() {
    splitElement.classList.toggle('swapped', swapped);
  }

  function toggleSwap() {
    swapped = !swapped;
    applySwapUi();
    saveStateNow();
  }

  /**
   * Align the preview's left text edge with the editor text, accounting for
   * the line-number gutter and CodeMirror's 4px line padding.
   */
  function updateTextAlignment() {
    if (!initialized) {
      return;
    }

    const gutter = cm.getGutterElement();
    if (!gutter) {
      return;
    }

    const paneRect = editorPane.getBoundingClientRect();
    const gutterRect = gutter.getBoundingClientRect();
    const textLeft = Math.max(
      4,
      Math.round(gutterRect.right - paneRect.left + 4)
    );
    const value = `${textLeft}px`;

    if (preview.style.paddingLeft !== value) {
      preview.style.paddingLeft = value;
      markLineIndexDirty();
    }
  }

  /**
   * @param {number} next
   * @param {boolean} persist
   */
  function setSplit(next, persist) {
    const clamped = clamp(next, MIN_SPLIT, MAX_SPLIT);
    if (clamped === split) {
      return;
    }

    split = clamped;
    applySplitUi();

    if (persist) {
      saveStateSoon();
    }
  }

  function scheduleEditorRefresh() {
    if (refreshFrame) {
      return;
    }

    refreshFrame = window.requestAnimationFrame(() => {
      refreshFrame = 0;
      cm.refresh();
    });
  }

  function saveStateSoon() {
    if (stateTimer) {
      window.clearTimeout(stateTimer);
    }

    stateTimer = window.setTimeout(saveStateNow, 200);
  }

  function saveStateNow() {
    if (stateTimer) {
      window.clearTimeout(stateTimer);
      stateTimer = 0;
    }

    vscode.setState({
      split: split,
      syncScroll: syncScroll,
      swapped: swapped,
    });
  }

  // ----------------------------------------------------------- divider drag

  divider.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }

    dragPointerId = event.pointerId;
    dragStartY = event.clientY;
    dragMoved = false;
    document.body.classList.add('resizing');
    divider.focus({ preventScroll: true });

    try {
      divider.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is an enhancement; dragging still works without it.
    }

    event.preventDefault();
  });

  divider.addEventListener('pointermove', (event) => {
    if (dragPointerId !== event.pointerId) {
      return;
    }

    const rect = splitElement.getBoundingClientRect();
    if (rect.height <= 0) {
      return;
    }

    if (Math.abs(event.clientY - dragStartY) > 3) {
      dragMoved = true;
    }

    setSplit(((event.clientY - rect.top) / rect.height) * 100, false);
  });

  /**
   * @param {PointerEvent} event
   */
  function endDrag(event) {
    if (dragPointerId !== event.pointerId) {
      return;
    }

    const wasClick = !dragMoved;
    const now = Date.now();

    dragPointerId = null;
    dragMoved = false;
    document.body.classList.remove('resizing');

    try {
      if (divider.hasPointerCapture(event.pointerId)) {
        divider.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore: the pointer may already have been released.
    }

    // A double-click swaps the top and bottom panes. This is detected manually
    // because preventDefault() on pointerdown suppresses the native dblclick
    // event in some browsers.
    if (wasClick && now - lastClickAt <= 320) {
      lastClickAt = 0;
      toggleSwap();
    } else if (wasClick) {
      lastClickAt = now;
    } else {
      lastClickAt = 0;
    }

    saveStateNow();
  }

  divider.addEventListener('pointerup', endDrag);
  divider.addEventListener('pointercancel', endDrag);
  divider.addEventListener('lostpointercapture', (event) => {
    if (dragPointerId === event.pointerId) {
      dragPointerId = null;
      document.body.classList.remove('resizing');
      saveStateNow();
    }
  });

  resetSplitButton.addEventListener('click', () => {
    setSplit(DEFAULT_SPLIT, true);
    divider.focus({ preventScroll: true });
  });

  divider.addEventListener('keydown', (event) => {
    const step = event.shiftKey ? 10 : 2;
    let handled = true;

    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowLeft':
        setSplit(split - step, true);
        break;
      case 'ArrowDown':
      case 'ArrowRight':
        setSplit(split + step, true);
        break;
      case 'Home':
        setSplit(MIN_SPLIT, true);
        break;
      case 'End':
        setSplit(MAX_SPLIT, true);
        break;
      case 'Enter':
      case ' ':
        setSplit(DEFAULT_SPLIT, true);
        break;
      default:
        handled = false;
    }

    if (handled) {
      event.preventDefault();
      event.stopPropagation();
    }
  });

  // -------------------------------------------------------------- Shift+wheel

  window.addEventListener(
    'wheel',
    (event) => {
      if (!event.shiftKey || event.ctrlKey || event.metaKey) {
        return;
      }

      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const rawDelta = horizontal ? event.deltaX : event.deltaY;
      if (!rawDelta) {
        return;
      }

      // Take the wheel event before CodeMirror or the preview consumes it, so
      // Shift+Scroll always moves the slider instead of scrolling the content.
      event.preventDefault();
      event.stopPropagation();

      const unit =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? splitElement.clientHeight
            : 1;
      const height = Math.max(1, splitElement.clientHeight);
      const deltaPercent = ((rawDelta * unit) / height) * 100;

      setSplit(split + deltaPercent, false);
      saveStateSoon();
    },
    { passive: false, capture: true }
  );

  syncToggle.addEventListener('change', () => {
    syncScroll = syncToggle.checked;
    saveStateNow();

    if (syncScroll) {
      syncEditorToPreview();
    }
  });

  // ------------------------------------------------------------ scroll sync
  //
  // Proportional scrolling drifts because headings, images and code blocks
  // have very different heights in source and preview. Instead, the renderer
  // tags blocks with their source line and both directions map the top visible
  // line to the matching preview element.

  cm.on('scroll', syncEditorToPreview);
  previewPane.addEventListener('scroll', syncPreviewToEditor, {
    passive: true,
  });

  function syncEditorToPreview() {
    if (!initialized || !syncScroll || syncLock) {
      return;
    }
    if (previewPane.clientHeight === 0 || cmScroller.clientHeight === 0) {
      return;
    }

    const line = getEditorTopLine();
    let target = previewTopForLine(line);

    if (target == null) {
      target = proportionalTarget(cmScroller, previewPane);
    }
    if (target == null) {
      return;
    }

    const clamped = clamp(target, 0, maxScrollTop(previewPane));
    if (Math.abs(previewPane.scrollTop - clamped) < 1) {
      return;
    }

    syncLock = true;
    previewPane.scrollTop = clamped;
    releaseSyncLock();
  }

  function syncPreviewToEditor() {
    if (!initialized || !syncScroll || syncLock) {
      return;
    }
    if (previewPane.clientHeight === 0 || cmScroller.clientHeight === 0) {
      return;
    }

    const line = previewLineForY(previewPane.scrollTop);
    let target;

    if (line == null) {
      target = proportionalTarget(previewPane, cmScroller) || 0;
    } else {
      target = editorTopForLine(line);
    }

    const clamped = clamp(target, 0, maxScrollTop(cmScroller));
    if (Math.abs(cmScroller.scrollTop - clamped) < 1) {
      return;
    }

    syncLock = true;
    cm.scrollTo(null, clamped);
    releaseSyncLock();
  }

  function releaseSyncLock() {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        syncLock = false;
      });
    });
  }

  function maxScrollTop(element) {
    return Math.max(0, element.scrollHeight - element.clientHeight);
  }

  function proportionalTarget(source, target) {
    const sourceMax = source.scrollHeight - source.clientHeight;
    if (sourceMax <= 0) {
      return 0;
    }

    const ratio = clamp(source.scrollTop / sourceMax, 0, 1);
    return ratio * maxScrollTop(target);
  }

  function getEditorTopLine() {
    const scrollTop = cmScroller.scrollTop;
    const line = cm.lineAtHeight(scrollTop, 'local');
    const top = cm.heightAtLine(line, 'local');
    const nextTop = cm.heightAtLine(line + 1, 'local');
    const height = nextTop - top;
    const fraction =
      height > 0 ? clamp((scrollTop - top) / height, 0, 1) : 0;

    return line + fraction;
  }

  function editorTopForLine(line) {
    const maxLine = Math.max(0, cm.lineCount() - 1);
    const clamped = clamp(line, 0, maxLine);
    const lineNumber = Math.floor(clamped);
    const fraction = clamped - lineNumber;
    const top = cm.heightAtLine(lineNumber, 'local');

    if (fraction <= 0 || lineNumber >= maxLine) {
      return top;
    }

    const nextTop = cm.heightAtLine(lineNumber + 1, 'local');
    return top + fraction * Math.max(0, nextTop - top);
  }

  function markLineIndexDirty() {
    lineIndexDirty = true;
  }

  function ensureLineIndex() {
    if (!lineIndexDirty) {
      return;
    }

    const paneRect = previewPane.getBoundingClientRect();
    const scrollTop = previewPane.scrollTop;
    const entries = [];

    for (const node of preview.querySelectorAll('[data-line]')) {
      const lineAttribute = node.getAttribute('data-line');
      if (lineAttribute == null) {
        continue;
      }

      const line = Number.parseInt(lineAttribute, 10);
      if (!Number.isFinite(line)) {
        continue;
      }

      const endAttribute = node.getAttribute('data-end-line');
      const endLine = Number.parseInt(endAttribute || '', 10);
      const rect = node.getBoundingClientRect();

      entries.push({
        line: line,
        endLine: Number.isFinite(endLine) && endLine > line ? endLine : line + 1,
        top: rect.top - paneRect.top + scrollTop,
        height: rect.height,
      });
    }

    entries.sort((a, b) => a.line - b.line || a.top - b.top);
    lineEntries = entries;
    topEntries = entries
      .slice()
      .sort((a, b) => a.top - b.top || a.line - b.line);
    lineIndexDirty = false;
  }

  function previewTopForLine(targetLine) {
    ensureLineIndex();
    if (lineEntries.length === 0) {
      return null;
    }

    const target = Math.max(0, targetLine);
    let low = 0;
    let high = lineEntries.length - 1;
    let position = -1;

    while (low <= high) {
      const middle = (low + high) >> 1;
      if (lineEntries[middle].line <= target) {
        position = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }

    if (position < 0) {
      const first = lineEntries[0];
      if (first.line <= 0) {
        return first.top;
      }
      return clamp(target / first.line, 0, 1) * first.top;
    }

    const entry = lineEntries[position];
    const next = lineEntries[position + 1];
    const endLine = Math.max(entry.line + 1, entry.endLine);

    if (target < endLine) {
      const fraction = clamp(
        (target - entry.line) / (endLine - entry.line),
        0,
        1
      );
      return entry.top + fraction * entry.height;
    }

    const bottom = entry.top + entry.height;
    if (!next) {
      return bottom;
    }

    if (next.line > endLine) {
      const fraction = clamp((target - endLine) / (next.line - endLine), 0, 1);
      return bottom + fraction * Math.max(0, next.top - bottom);
    }

    return next.top;
  }

  function previewLineForY(y) {
    ensureLineIndex();
    if (topEntries.length === 0) {
      return null;
    }

    let low = 0;
    let high = topEntries.length - 1;
    let position = -1;

    while (low <= high) {
      const middle = (low + high) >> 1;
      if (topEntries[middle].top <= y + 1) {
        position = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }

    if (position < 0) {
      const first = topEntries[0];
      if (first.top <= 0) {
        return first.line;
      }
      return clamp(y / first.top, 0, 1) * first.line;
    }

    const entry = topEntries[position];
    const next = topEntries[position + 1];
    const endLine = Math.max(entry.line + 1, entry.endLine);
    const bottom = entry.top + entry.height;

    if (y <= bottom || entry.height <= 0) {
      const fraction =
        entry.height > 0 ? clamp((y - entry.top) / entry.height, 0, 1) : 0;
      return entry.line + fraction * (endLine - entry.line);
    }

    if (!next) {
      return endLine;
    }

    if (next.top > bottom) {
      const fraction = clamp((y - bottom) / (next.top - bottom), 0, 1);
      return endLine + fraction * Math.max(0, next.line - endLine);
    }

    return next.line;
  }

  // --------------------------------------------------------------- rendering

  function scheduleRender() {
    if (!initialized) {
      return;
    }

    if (renderTimer) {
      window.clearTimeout(renderTimer);
    }

    renderTimer = window.setTimeout(() => {
      renderTimer = 0;
      renderPreview();
    }, 60);
  }

  function renderPreview() {
    const oldMax = previewPane.scrollHeight - previewPane.clientHeight;
    const ratio = oldMax > 0 ? previewPane.scrollTop / oldMax : 0;
    const anchorLine = previewLineForY(previewPane.scrollTop);
    let html = '';

    try {
      html = sanitizeHtml(markdown.render(currentText));
    } catch (error) {
      html = '';
      preview.textContent = `Could not render this Markdown:\n${
        error instanceof Error ? error.message : String(error)
      }`;
    }

    if (html) {
      preview.innerHTML = html;
      enhanceTaskLists();
      applyGitHubAlerts();
      prepareMermaidBlocks();
    }

    markLineIndexDirty();
    ensureLineIndex();

    let target = anchorLine == null ? null : previewTopForLine(anchorLine);
    if (target == null && ratio > 0) {
      target = ratio * maxScrollTop(previewPane);
    }

    if (target != null) {
      syncLock = true;
      previewPane.scrollTop = clamp(target, 0, maxScrollTop(previewPane));
      releaseSyncLock();
    }

    void renderMermaidBlocks();
  }

  function enhanceTaskLists() {
    for (const item of preview.querySelectorAll('li')) {
      const holder =
        item.firstElementChild && item.firstElementChild.tagName === 'P'
          ? item.firstElementChild
          : item;
      const first = holder.firstChild;

      if (!first || first.nodeType !== Node.TEXT_NODE) {
        continue;
      }

      const match = /^\[([ xX])\]\s+/.exec(first.nodeValue || '');
      if (!match) {
        continue;
      }

      first.nodeValue = first.nodeValue.slice(match[0].length);

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.disabled = true;
      checkbox.checked = match[1].toLowerCase() === 'x';
      checkbox.className = 'task-checkbox';
      checkbox.setAttribute(
        'aria-label',
        checkbox.checked ? 'Completed task' : 'Incomplete task'
      );

      holder.insertBefore(checkbox, holder.firstChild);
      item.classList.add('task-list-item');
    }
  }

  preview.addEventListener('click', (event) => {
    const anchor =
      event.target instanceof Element ? event.target.closest('a') : null;

    if (!anchor || !preview.contains(anchor)) {
      return;
    }

    event.preventDefault();
    const href = anchor.getAttribute('href') || '';

    if (href.startsWith('#')) {
      let id = href.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {
        // Keep the raw fragment when it is not valid percent-encoding.
      }

      const target =
        window.CSS && typeof window.CSS.escape === 'function'
          ? preview.querySelector(`#${window.CSS.escape(id)}`)
          : Array.from(preview.querySelectorAll('[id]')).find(
              (element) => element.id === id
            );
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    vscode.postMessage({ type: 'openLink', href: href });
  });

  // ------------------------------------------------------------------- edits

  cm.on('change', () => {
    if (suppressChange) {
      return;
    }

    currentText = cm.getValue();
    scheduleRender();
    scheduleEdit();
  });

  function scheduleEdit() {
    if (!initialized) {
      return;
    }

    const now = Date.now();
    const elapsed = now - lastEditSentAt;

    if (elapsed >= 100) {
      flushEdit();
      return;
    }

    if (editTimer) {
      window.clearTimeout(editTimer);
    }

    editTimer = window.setTimeout(flushEdit, 100 - elapsed);
  }

  function flushEdit() {
    if (editTimer) {
      window.clearTimeout(editTimer);
      editTimer = 0;
    }

    if (!initialized) {
      return;
    }

    lastEditSentAt = Date.now();
    vscode.postMessage({ type: 'edit', text: cm.getValue() });
  }

  window.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented || event.isComposing) {
        return;
      }

      const isSave =
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === 's';

      if (!isSave) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      flushEdit();
      vscode.postMessage({ type: 'save' });
    },
    true
  );

  // ------------------------------------------------------------ host messages

  window.addEventListener('message', (event) => {
    const message = event.data;
    if (!message || typeof message !== 'object') {
      return;
    }

    switch (message.type) {
      case 'init':
        onInit(message);
        break;
      case 'update':
        onExternalUpdate(message.text);
        break;
      case 'config':
        onConfig(message);
        break;
    }
  });

  /**
   * @param {{ text?: unknown, fileName?: unknown, baseUri?: unknown,
   *           mermaidUri?: unknown, defaultSplit?: unknown,
   *           syncScroll?: unknown }} message
   */
  function onInit(message) {
    if (typeof message.fileName === 'string' && message.fileName) {
      docName.textContent = message.fileName;
    }

    if (typeof message.baseUri === 'string' && message.baseUri) {
      docBase.setAttribute('href', message.baseUri);
    }

    if (typeof message.mermaidUri === 'string') {
      mermaidUri = message.mermaidUri;
    }

    updateThemeStyles();

    if (
      !hasPersistedSplit &&
      typeof message.defaultSplit === 'number' &&
      Number.isFinite(message.defaultSplit)
    ) {
      split = clamp(message.defaultSplit, MIN_SPLIT, MAX_SPLIT);
    }

    if (!hasPersistedSync && typeof message.syncScroll === 'boolean') {
      syncScroll = message.syncScroll;
    }

    applySplitUi();
    applySwapUi();
    syncToggle.checked = syncScroll;

    currentText = typeof message.text === 'string' ? message.text : '';
    suppressChange = true;
    cm.setValue(currentText);
    suppressChange = false;
    cm.clearHistory();

    initialized = true;
    renderPreview();

    window.requestAnimationFrame(() => {
      cm.refresh();
      updateTextAlignment();
      cm.focus();
    });
  }

  /**
   * @param {unknown} text
   */
  function onExternalUpdate(text) {
    if (typeof text !== 'string' || text === cm.getValue()) {
      return;
    }

    if (renderTimer) {
      window.clearTimeout(renderTimer);
      renderTimer = 0;
    }

    if (editTimer) {
      window.clearTimeout(editTimer);
      editTimer = 0;
    }

    const cursor = cm.getCursor();
    const hadFocus = cm.hasFocus();
    const scrollInfo = cm.getScrollInfo();

    suppressChange = true;
    cm.setValue(text);
    suppressChange = false;

    currentText = text;

    try {
      cm.setCursor(cursor);
    } catch {
      // The old cursor may be outside the new document; ignore it.
    }

    cm.scrollTo(scrollInfo.left, scrollInfo.top);
    renderPreview();

    if (hadFocus) {
      cm.focus();
    }
  }

  /**
   * @param {{ syncScroll?: unknown }} message
   */
  function onConfig(message) {
    if (typeof message.syncScroll === 'boolean') {
      syncScroll = message.syncScroll;
      syncToggle.checked = syncScroll;
      saveStateSoon();

      if (syncScroll && initialized) {
        syncEditorToPreview();
      }
    }
  }

  // ------------------------------------------------------------------ helpers

  function highlightCode(code, language) {
    if (language && window.hljs) {
      const name = language.split(/\s+/)[0].toLowerCase();
      if (window.hljs.getLanguage(name)) {
        try {
          return window.hljs.highlight(code, {
            language: name,
            ignoreIllegals: true,
          }).value;
        } catch {
          // Fall through to escaped plain text.
        }
      }
    }

    return escapeHtml(code);
  }

  function addMermaidRenderer(md) {
    const defaultFence =
      md.renderer.rules.fence ||
      ((tokens, idx, options, env, self) =>
        self.renderToken(tokens, idx, options));

    md.renderer.rules.fence = (tokens, idx, options, env, self) => {
      const token = tokens[idx];
      const info = (token.info || '').trim().split(/\s+/)[0].toLowerCase();

      if (info !== 'mermaid') {
        return addHighlightClass(
          defaultFence(tokens, idx, options, env, self)
        );
      }

      const startLine = token.map ? token.map[0] : '';
      const endLine = token.map ? token.map[1] : '';
      return `<div class="mermaid" data-line="${startLine}" data-end-line="${endLine}">${escapeHtml(
        token.content
      )}</div>\n`;
    };
  }

  function addHighlightClass(html) {
    return html.replace(/<code\b([^>]*)>/, (match, attributes) => {
      if (/\bclass="/.test(attributes)) {
        return `<code${attributes.replace(/\bclass="/, 'class="hljs ')}>`;
      }
      return `<code class="hljs"${attributes}>`;
    });
  }

  function sanitizeHtml(html) {
    if (!window.DOMPurify) {
      return html;
    }

    return window.DOMPurify.sanitize(html, {
      ADD_ATTR: ['data-line', 'data-end-line', 'style'],
      ALLOW_DATA_ATTR: true,
      USE_PROFILES: { html: true, mathMl: true, svg: true },
      FORBID_TAGS: [
        'script',
        'style',
        'iframe',
        'object',
        'embed',
        'form',
        'input',
        'button',
        'textarea',
        'select',
        'base',
        'link',
        'meta',
      ],
    });
  }

  function applyGitHubAlerts() {
    const labels = {
      note: 'Note',
      tip: 'Tip',
      important: 'Important',
      warning: 'Warning',
      caution: 'Caution',
    };

    for (const quote of preview.querySelectorAll('blockquote')) {
      const first = quote.firstElementChild;
      if (!first || first.tagName !== 'P') {
        continue;
      }

      const walker = document.createTreeWalker(first, NodeFilter.SHOW_TEXT);
      const textNode = walker.nextNode();
      if (!textNode) {
        continue;
      }

      const match = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/.exec(
        textNode.nodeValue || ''
      );
      if (!match) {
        continue;
      }

      const type = match[1].toLowerCase();
      textNode.nodeValue = textNode.nodeValue.slice(match[0].length);

      const title = document.createElement('p');
      title.className = 'markdown-alert-title';
      title.textContent = labels[type];

      quote.classList.add('markdown-alert', `markdown-alert-${type}`);
      quote.setAttribute('role', 'note');
      quote.insertBefore(title, first);
    }
  }

  function prepareMermaidBlocks() {
    for (const node of preview.querySelectorAll('.mermaid')) {
      if (!mermaidSources.has(node)) {
        mermaidSources.set(node, node.textContent || '');
      }
      node.removeAttribute('data-mermaid-rendered');
      node.classList.remove('mermaid-rendered', 'mermaid-error');
    }
  }

  function isDarkTheme() {
    const classes = document.body.classList;
    return (
      classes.contains('vscode-dark') ||
      classes.contains('vscode-high-contrast')
    );
  }

  function updateThemeStyles() {
    const dark = isDarkTheme();
    const lightLink = document.getElementById('hljs-light');
    const darkLink = document.getElementById('hljs-dark');

    if (lightLink) {
      lightLink.disabled = dark;
    }
    if (darkLink) {
      darkLink.disabled = !dark;
    }
  }

  function loadMermaid() {
    if (window.mermaid) {
      return Promise.resolve(window.mermaid);
    }
    if (!mermaidUri) {
      return Promise.reject(new Error('Mermaid source is not configured.'));
    }

    if (!mermaidPromise) {
      mermaidPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = mermaidUri;
        script.async = true;
        script.onload = () => {
          if (window.mermaid) {
            resolve(window.mermaid);
          } else {
            reject(new Error('Mermaid did not initialize.'));
          }
        };
        script.onerror = () => reject(new Error('Could not load Mermaid.'));
        document.head.appendChild(script);
      });
    }

    return mermaidPromise;
  }

  function configureMermaid(mermaid) {
    const theme = isDarkTheme() ? 'dark' : 'default';
    if (theme === mermaidConfiguredTheme) {
      return;
    }

    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: theme,
      fontFamily: getComputedStyle(preview).fontFamily,
    });
    mermaidConfiguredTheme = theme;
  }

  function markMermaidError(node, error) {
    const source = mermaidSources.get(node) || node.textContent || '';
    node.classList.remove('mermaid-rendered');
    node.classList.add('mermaid-error');
    node.textContent = source;

    const message = document.createElement('div');
    message.className = 'mermaid-error-message';
    message.textContent = `Mermaid error: ${
      error instanceof Error ? error.message : String(error)
    }`;
    node.appendChild(message);
    node.setAttribute('data-mermaid-rendered', 'true');
  }

  async function renderMermaidBlocks() {
    const nodes = Array.from(
      preview.querySelectorAll('.mermaid:not([data-mermaid-rendered])')
    );
    if (nodes.length === 0) {
      return;
    }

    const sequence = ++mermaidRenderSequence;
    let mermaid;

    try {
      mermaid = await loadMermaid();
      if (sequence !== mermaidRenderSequence) {
        return;
      }
      configureMermaid(mermaid);
    } catch (error) {
      for (const node of nodes) {
        if (preview.contains(node)) {
          markMermaidError(node, error);
        }
      }
      markLineIndexDirty();
      return;
    }

    const anchorLine = previewLineForY(previewPane.scrollTop);

    for (const node of nodes) {
      if (sequence !== mermaidRenderSequence || !preview.contains(node)) {
        return;
      }

      const source = mermaidSources.get(node) || node.textContent || '';
      if (!source.trim()) {
        node.setAttribute('data-mermaid-rendered', 'true');
        continue;
      }

      try {
        const result = await mermaid.render(
          `mermaid-diagram-${++mermaidDiagramId}`,
          source
        );
        if (sequence !== mermaidRenderSequence || !preview.contains(node)) {
          return;
        }

        node.innerHTML = result.svg;
        node.classList.add('mermaid-rendered');
        node.setAttribute('data-mermaid-rendered', 'true');
      } catch (error) {
        if (preview.contains(node)) {
          markMermaidError(node, error);
        }
      }
    }

    markLineIndexDirty();
    ensureLineIndex();
    restorePreviewAnchor(anchorLine);
  }

  function restorePreviewAnchor(anchorLine) {
    if (anchorLine == null) {
      return;
    }

    const target = previewTopForLine(anchorLine);
    if (target == null) {
      return;
    }

    syncLock = true;
    previewPane.scrollTop = clamp(target, 0, maxScrollTop(previewPane));
    releaseSyncLock();
  }

  function addHeadingAnchors(md) {
    md.core.ruler.push('heading_anchors', (state) => {
      const used = new Map();

      for (let index = 0; index < state.tokens.length; index++) {
        const token = state.tokens[index];
        if (token.type !== 'heading_open') {
          continue;
        }

        const inline = state.tokens[index + 1];
        if (!inline || inline.type !== 'inline') {
          continue;
        }

        const base = slugify(inline.content);
        if (!base) {
          continue;
        }

        const count = used.get(base) || 0;
        used.set(base, count + 1);
        token.attrSet('id', count === 0 ? base : `${base}-${count}`);
      }
    });
  }

  function addSourceLines(md) {
    const blockTypes = new Set([
      'paragraph_open',
      'heading_open',
      'blockquote_open',
      'list_item_open',
      'table_open',
      'tr_open',
      'fence',
      'code_block',
      'hr',
    ]);

    md.core.ruler.push('source_lines', (state) => {
      for (const token of state.tokens) {
        if (!token.map || token.map.length < 2) {
          continue;
        }
        if (!blockTypes.has(token.type)) {
          continue;
        }

        token.attrSet('data-line', String(token.map[0]));
        token.attrSet('data-end-line', String(token.map[1]));
      }
    });
  }

  function slugify(text) {
    return text
      .trim()
      .toLowerCase()
      .replace(/[`*_~]/g, '')
      .replace(/<[^>]*>/g, '')
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  window.addEventListener('resize', () => {
    markLineIndexDirty();
    scheduleEditorRefresh();
    window.requestAnimationFrame(() => {
      updateTextAlignment();
      if (initialized && syncScroll) {
        syncEditorToPreview();
      }
    });
  });

  updateThemeStyles();

  if (typeof MutationObserver === 'function') {
    const themeObserver = new MutationObserver(() => {
      updateThemeStyles();

      if (!mermaidConfiguredTheme) {
        return;
      }

      const nextTheme = isDarkTheme() ? 'dark' : 'default';
      if (nextTheme === mermaidConfiguredTheme) {
        return;
      }

      mermaidConfiguredTheme = '';
      for (const node of preview.querySelectorAll('.mermaid')) {
        const source = mermaidSources.get(node);
        if (source != null) {
          node.textContent = source;
        }
        node.removeAttribute('data-mermaid-rendered');
        node.classList.remove('mermaid-rendered', 'mermaid-error');
      }

      void renderMermaidBlocks();
    });
    themeObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ['class'],
    });
  }

  preview.addEventListener(
    'load',
    (event) => {
      if (event.target instanceof HTMLImageElement) {
        markLineIndexDirty();
      }
    },
    true
  );

  preview.addEventListener(
    'toggle',
    () => {
      markLineIndexDirty();
    },
    true
  );

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(markLineIndexDirty).catch(() => {});
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      scheduleEditorRefresh();
    }
  });

  vscode.postMessage({ type: 'ready' });
})();
