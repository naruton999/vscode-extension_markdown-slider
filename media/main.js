(function () {
  'use strict';

  const vscode = acquireVsCodeApi();
  const scrollSync = window.MarkdownSliderScrollSync || null;
  const findApi = window.MarkdownSliderFind || null;
  const i18nApi = window.MarkdownSliderI18n || null;
  let i18n = i18nApi
    ? i18nApi.create('ja')
    : { language: 'ja', t: (key) => key };

  /**
   * @param {string} key
   * @param {Record<string, unknown>} [params]
   * @returns {string}
   */
  function t(key, params) {
    return i18n.t(key, params);
  }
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
  const outlinePane = document.getElementById('outline-pane');
  const outlineList = document.getElementById('outline-list');
  const toggleOutlineButton = document.getElementById('toggle-outline');
  const openFindButton = document.getElementById('open-find');
  const findWidget = document.getElementById('find-widget');
  const findInput = document.getElementById('find-input');
  const findCount = document.getElementById('find-count');
  const findCase = document.getElementById('find-case');
  const findWhole = document.getElementById('find-whole');
  const findRegex = document.getElementById('find-regex');
  const findPreserve = document.getElementById('find-preserve');
  const findExpandButton = document.getElementById('find-expand');
  const findReplaceRow = document.getElementById('find-replace-row');
  const findReplaceInput = document.getElementById('find-replace-input');
  const replaceOneButton = document.getElementById('replace-one');
  const replaceAllButton = document.getElementById('replace-all');
  const findPrevButton = document.getElementById('find-prev');
  const findNextButton = document.getElementById('find-next');
  const findCloseButton = document.getElementById('find-close');

  const MIN_SPLIT = 0;
  const MAX_SPLIT = 100;
  const DEFAULT_SPLIT = 50;
  const OUTLINE_INDENT_STEP = 7;
  const MAX_FIND_HIGHLIGHTS = 2000;

  let split = hasPersistedSplit
    ? clamp(persisted.split, MIN_SPLIT, MAX_SPLIT)
    : DEFAULT_SPLIT;
  let syncScroll = hasPersistedSync ? persisted.syncScroll : true;
  let outlineVisible =
    typeof persisted.outlineVisible === 'boolean'
      ? persisted.outlineVisible
      : true;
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
  let scrollIndex = null;
  let lineIndexDirty = true;
  let scrollSequence = 0;
  let lastPreviewSeamLine = null;
  let layoutResyncFrame = 0;
  let outlineHeadings = [];
  let activeOutlineId = '';
  let outlineFrame = 0;
  let activeScrollSource = 'preview';
  let mermaidUri = '';
  let mermaidPromise = null;
  let mermaidConfiguredTheme = '';
  let mermaidRenderSequence = 0;
  let mermaidDiagramId = 0;
  const mermaidSources = new WeakMap();
  let findVisible = false;
  let findReplaceVisible = false;
  let findMatches = [];
  let findIndex = -1;
  let findMarks = [];
  let findCurrentMark = null;
  let previewFindMarks = [];
  let currentPreviewFindMark = null;
  let findRefreshTimer = 0;
  let findError = '';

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

    const previewObserver = new ResizeObserver(() => {
      if (initialized) {
        scheduleLayoutResync();
      }
    });
    previewObserver.observe(preview);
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
  applyOutlineUi(false);
  updateFindOptionUi();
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
    divider.setAttribute(
      'aria-valuetext',
      t('divider.valueText', { value: Math.round(split) })
    );
  }

  function applySwapUi() {
    splitElement.classList.toggle('swapped', swapped);
  }

  /**
   * @param {boolean} persist
   */
  function applyOutlineUi(persist) {
    outlinePane.hidden = !outlineVisible;
    toggleOutlineButton.classList.toggle('is-active', outlineVisible);
    toggleOutlineButton.setAttribute(
      'aria-expanded',
      outlineVisible ? 'true' : 'false'
    );

    if (persist) {
      saveStateSoon();
    }
  }

  function toggleSwap() {
    swapped = !swapped;
    applySwapUi();
    saveStateNow();
    scheduleOutlineActive();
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
      outlineVisible: outlineVisible,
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

  toggleOutlineButton.addEventListener('click', toggleOutline);

  // ------------------------------------------------------------------- find

  openFindButton.addEventListener('click', () => openFind());
  findCloseButton.addEventListener('click', closeFind);
  findExpandButton.addEventListener('click', () =>
    setReplaceVisible(!findReplaceVisible)
  );
  findPrevButton.addEventListener('click', () => stepFind(-1));
  findNextButton.addEventListener('click', () => stepFind(1));
  findInput.addEventListener('input', () => updateFindResults({ reveal: true }));
  findCase.addEventListener('change', () =>
    updateFindResults({ reveal: true })
  );
  findWhole.addEventListener('change', () =>
    updateFindResults({ reveal: true })
  );
  findRegex.addEventListener('change', () => {
    updateFindOptionUi();
    updateFindResults({ reveal: true });
  });
  findPreserve.addEventListener('change', () =>
    updateFindResults({ preserve: true, reveal: false })
  );
  replaceOneButton.addEventListener('click', replaceCurrentMatch);
  replaceAllButton.addEventListener('click', replaceAllMatches);
  findInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) {
      return;
    }

    event.preventDefault();
    stepFind(event.shiftKey ? -1 : 1);
  });

  window.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented || event.isComposing) {
        return;
      }

      const modifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (modifier && !event.altKey && !event.shiftKey && key === 'f') {
        event.preventDefault();
        event.stopPropagation();
        openFind();
        return;
      }

      if (modifier && !event.altKey && !event.shiftKey && key === 'h') {
        event.preventDefault();
        event.stopPropagation();
        openFind({ replace: true });
        return;
      }

      if (!findVisible) {
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeFind();
        return;
      }

      if (
        modifier &&
        event.altKey &&
        !event.shiftKey &&
        event.key === 'Enter'
      ) {
        event.preventDefault();
        event.stopPropagation();
        replaceAllMatches();
        return;
      }

      if (modifier && event.shiftKey && event.code === 'Digit1') {
        event.preventDefault();
        event.stopPropagation();
        replaceCurrentMatch();
        return;
      }

      if (modifier && !event.altKey && !event.shiftKey && key === 'g') {
        event.preventDefault();
        event.stopPropagation();
        stepFind(1);
        return;
      }

      if (event.key === 'F3') {
        event.preventDefault();
        event.stopPropagation();
        stepFind(event.shiftKey ? -1 : 1);
        return;
      }

      if (event.altKey && !modifier) {
        if (key === 'c') {
          event.preventDefault();
          findCase.checked = !findCase.checked;
          updateFindResults({ reveal: true });
        } else if (key === 'w') {
          event.preventDefault();
          if (!findWhole.disabled) {
            findWhole.checked = !findWhole.checked;
            updateFindResults({ reveal: true });
          }
        } else if (key === 'r') {
          event.preventDefault();
          findRegex.checked = !findRegex.checked;
          updateFindOptionUi();
          updateFindResults({ reveal: true });
        } else if (key === 'p') {
          event.preventDefault();
          findPreserve.checked = !findPreserve.checked;
          updateFindResults({ preserve: true, reveal: false });
        }
      }
    },
    true
  );

  /**
   * @param {{ replace?: boolean }} [options]
   */
  function openFind(options) {
    const settings = options || {};

    if (!findVisible) {
      findVisible = true;
      findWidget.hidden = false;
      seedFindQueryFromSelection();
    }

    if (settings.replace === true) {
      setReplaceVisible(true);
    }

    findInput.focus();
    findInput.select();
    updateFindResults({ reveal: true });
  }

  function closeFind() {
    if (!findVisible) {
      return;
    }

    findVisible = false;
    findWidget.hidden = true;
    clearSourceFindMarks();
    clearPreviewFindMarks();
    findMatches = [];
    findIndex = -1;
    findError = '';
    updateFindCount();

    if (initialized) {
      cm.focus();
    }
  }

  function seedFindQueryFromSelection() {
    const selection = cm.getSelection();

    if (
      !selection ||
      selection.length > 200 ||
      /[\r\n]/.test(selection)
    ) {
      return;
    }

    findInput.value = selection;
  }

  /**
   * @param {boolean} visible
   */
  function setReplaceVisible(visible) {
    findReplaceVisible = visible;
    findReplaceRow.hidden = !visible;
    findExpandButton.classList.toggle('is-open', visible);
    findExpandButton.setAttribute(
      'aria-expanded',
      visible ? 'true' : 'false'
    );
    findExpandButton.title = visible
      ? t('find.expandHide')
      : t('find.expandShow');
    findExpandButton.setAttribute(
      'aria-label',
      visible ? t('find.expandHide') : t('find.expandShow')
    );
  }

  function updateFindOptionUi() {
    findWhole.disabled = findRegex.checked;

    if (findWhole.disabled) {
      findWhole.closest('.find-flag').title = t(
        'find.wholeWordUnavailable'
      );
    } else {
      findWhole.closest('.find-flag').title = t('find.wholeWordTitle');
    }
  }

  /**
   * @returns {{
   *   caseSensitive: boolean,
   *   wholeWord: boolean,
   *   regex: boolean,
   *   preserveCase: boolean,
   * }}
   */
  function getFindOptions() {
    return {
      caseSensitive: findCase.checked,
      wholeWord: findWhole.checked && !findRegex.checked,
      regex: findRegex.checked,
      preserveCase: findPreserve.checked,
    };
  }

  /**
   * Recompute matches for the current query and refresh both panes.
   *
   * @param {{ reveal?: boolean, preserve?: boolean, startAt?: number }} [options]
   */
  function updateFindResults(options) {
    const settings = options || {};
    const query = findInput.value;
    const optionsValue = getFindOptions();
    const previous = findMatches[findIndex] || null;

    clearSourceFindMarks();
    clearPreviewFindMarks();

    findError = '';

    try {
      findMatches =
        findApi && query
          ? findApi.findMatches(cm.getValue(), query, optionsValue)
          : [];
    } catch (error) {
      findMatches = [];
      findError =
        error instanceof Error ? error.message : String(error);
    }

    findIndex = findMatches.length > 0 ? 0 : -1;

    if (settings.preserve && previous && findMatches.length > 0) {
      const same = findMatches.findIndex(
        (match) =>
          match.line === previous.line &&
          match.ch === previous.ch &&
          match.text === previous.text
      );

      if (same >= 0) {
        findIndex = same;
      } else {
        const next = findMatches.findIndex(
          (match) => match.from >= previous.from
        );
        findIndex = next >= 0 ? next : 0;
      }
    } else if (
      typeof settings.startAt === 'number' &&
      findMatches.length > 0
    ) {
      const next = findMatches.findIndex(
        (match) => match.from >= settings.startAt
      );
      findIndex = next >= 0 ? next : 0;
    }

    renderSourceFindMarks();
    renderPreviewFindMarks(query, optionsValue);
    updateFindCount();

    if (findIndex >= 0) {
      applyCurrentFindMarks(findMatches[findIndex]);

      if (settings.reveal !== false) {
        revealFindMatch(findMatches[findIndex]);
      }
    }
  }

  function updateFindCount() {
    if (findError) {
      findCount.textContent = t('find.invalidRegex');
      findCount.classList.remove('is-empty');
      findCount.classList.add('is-invalid');
      return;
    }

    if (!findInput.value) {
      findCount.textContent = '';
      findCount.classList.remove('is-empty', 'is-invalid');
      return;
    }

    if (findMatches.length === 0) {
      findCount.textContent = t('find.noResults');
      findCount.classList.add('is-empty');
      findCount.classList.remove('is-invalid');
      return;
    }

    findCount.textContent = `${findIndex + 1} / ${findMatches.length}`;
    findCount.classList.remove('is-empty', 'is-invalid');
  }

  /**
   * Expand capture groups and preserve case according to the active options.
   *
   * @param {{ text: string, groups?: string[],
   *           namedGroups?: Record<string, string> | null }} match
   * @returns {string}
   */
  function computeReplacement(match) {
    const optionsValue = getFindOptions();
    let replacement = findReplaceInput.value;

    if (optionsValue.regex && findApi) {
      replacement = findApi.expandReplacement(replacement, match);
    }

    if (optionsValue.preserveCase && findApi) {
      replacement = findApi.applyCase(match.text, replacement);
    }

    return replacement;
  }

  function replaceCurrentMatch() {
    if (!findVisible || findIndex < 0) {
      return;
    }

    const match = findMatches[findIndex];
    if (!match || !isValidFindMatch(match)) {
      updateFindResults({ preserve: true, reveal: false });
      return;
    }

    const replacement = computeReplacement(match);
    const start = match.from;

    cm.operation(() => {
      cm.replaceRange(
        replacement,
        { line: match.line, ch: match.ch },
        { line: match.endLine, ch: match.endCh },
        '+replace'
      );
    });

    updateFindResults({
      reveal: true,
      startAt: start + replacement.length,
    });
  }

  function replaceAllMatches() {
    if (!findVisible || findMatches.length === 0) {
      return;
    }

    const matches = findMatches.filter((match) => isValidFindMatch(match));
    if (matches.length === 0) {
      return;
    }

    const replacements = matches.map((match) => computeReplacement(match));
    const start = matches[0].from;

    cm.operation(() => {
      for (let index = matches.length - 1; index >= 0; index--) {
        const match = matches[index];
        cm.replaceRange(
          replacements[index],
          { line: match.line, ch: match.ch },
          { line: match.endLine, ch: match.endCh },
          '+replaceAll'
        );
      }
    });

    updateFindResults({ reveal: true, startAt: start });
  }

  /**
   * @param {number} delta
   */
  function stepFind(delta) {
    if (findMatches.length === 0) {
      updateFindResults({ reveal: false });
      return;
    }

    findIndex =
      (findIndex + delta + findMatches.length) % findMatches.length;
    revealFindMatch(findMatches[findIndex]);
    updateFindCount();

    findInput.focus();
  }

  /**
   * @param {{
   *   line: number,
   *   ch: number,
   *   endLine: number,
   *   endCh: number,
   * }} match
   */
  function revealFindMatch(match) {
    if (!match || !isValidFindMatch(match)) {
      return;
    }

    applyCurrentFindMarks(match);
    scrollToSourceLine(match.line);
    cm.setSelection(
      { line: match.line, ch: match.ch },
      { line: match.endLine, ch: match.endCh },
      { scroll: false }
    );
  }

  function clearSourceFindMarks() {
    if (findCurrentMark) {
      findCurrentMark.clear();
      findCurrentMark = null;
    }

    for (const mark of findMarks) {
      mark.clear();
    }
    findMarks = [];
  }

  function renderSourceFindMarks() {
    const limit = Math.min(findMatches.length, MAX_FIND_HIGHLIGHTS);

    for (let index = 0; index < limit; index++) {
      const match = findMatches[index];
      findMarks.push(
        cm.markText(
          { line: match.line, ch: match.ch },
          { line: match.endLine, ch: match.endCh },
          { className: 'cm-search-match' }
        )
      );
    }
  }

  /**
   * @param {{ line: number, ch: number, endLine: number, endCh: number,
   *           text: string }} match
   */
  function applyCurrentFindMarks(match) {
    if (findCurrentMark) {
      findCurrentMark.clear();
      findCurrentMark = null;
    }

    if (!isValidFindMatch(match)) {
      return;
    }

    findCurrentMark = cm.markText(
      { line: match.line, ch: match.ch },
      { line: match.endLine, ch: match.endCh },
      { className: 'cm-search-match-current' }
    );
    setCurrentPreviewFindMark(match);
  }

  /**
   * The document may have changed since the matches were computed, before the
   * debounced refresh has run. Never mark a position outside the document.
   *
   * @param {{ line: number, ch: number, endLine: number, endCh: number }} match
   * @returns {boolean}
   */
  function isValidFindMatch(match) {
    if (!match || match.line < 0 || match.endLine >= cm.lineCount()) {
      return false;
    }

    const lineText = cm.getLine(match.line) || '';
    const endText = cm.getLine(match.endLine) || '';
    return (
      match.ch >= 0 &&
      match.ch <= lineText.length &&
      match.endCh >= 0 &&
      match.endCh <= endText.length
    );
  }

  function clearPreviewFindMarks() {
    for (const entry of previewFindMarks) {
      const parent = entry.element.parentNode;
      if (parent) {
        parent.replaceChild(
          document.createTextNode(entry.element.textContent || ''),
          entry.element
        );
      }
    }

    previewFindMarks = [];
    currentPreviewFindMark = null;

    try {
      preview.normalize();
    } catch {
      // Ignore a detached preview during teardown.
    }
  }

  /**
   * Wrap matching text in the rendered preview with <mark> elements.
   *
   * @param {string} query
   * @param {{ caseSensitive: boolean, wholeWord: boolean, regex: boolean }} options
   */
  function renderPreviewFindMarks(query, options) {
    if (!findApi || !query || findError) {
      return;
    }

    const nodes = [];
    const walker = document.createTreeWalker(
      preview,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          if (!node.nodeValue || !node.nodeValue.trim()) {
            return NodeFilter.FILTER_REJECT;
          }

          const parent = node.parentElement;
          if (!parent || parent.closest('svg')) {
            return NodeFilter.FILTER_REJECT;
          }

          return NodeFilter.FILTER_ACCEPT;
        },
      }
    );

    while (walker.nextNode()) {
      nodes.push(walker.currentNode);
    }

    let highlighted = 0;

    for (const node of nodes) {
      if (highlighted >= MAX_FIND_HIGHLIGHTS) {
        break;
      }

      const text = node.nodeValue || '';
      const ranges = findApi.findInText(text, query, options);
      if (ranges.length === 0) {
        continue;
      }

      const block =
        node.parentElement && node.parentElement.closest('[data-line]');
      const parsedLine = block
        ? Number.parseInt(block.getAttribute('data-line') || '', 10)
        : 0;
      const line = Number.isFinite(parsedLine) ? parsedLine : 0;
      const fragment = document.createDocumentFragment();
      let position = 0;

      for (const range of ranges) {
        if (highlighted >= MAX_FIND_HIGHLIGHTS) {
          break;
        }

        if (range.index > position) {
          fragment.appendChild(
            document.createTextNode(text.slice(position, range.index))
          );
        }

        const mark = document.createElement('mark');
        mark.className = 'search-match';
        mark.textContent = text.slice(
          range.index,
          range.index + range.length
        );
        fragment.appendChild(mark);
        previewFindMarks.push({
          element: mark,
          text: mark.textContent,
          line: line,
        });

        position = range.index + range.length;
        highlighted++;
      }

      if (position < text.length) {
        fragment.appendChild(
          document.createTextNode(text.slice(position))
        );
      }

      if (node.parentNode) {
        node.parentNode.replaceChild(fragment, node);
      }
    }
  }

  /**
   * Mark the preview occurrence that corresponds to the active source match.
   *
   * @param {{ line: number, text: string }} match
   */
  function setCurrentPreviewFindMark(match) {
    if (currentPreviewFindMark) {
      currentPreviewFindMark.element.classList.remove(
        'search-match-current'
      );
      currentPreviewFindMark = null;
    }

    let best = null;
    let bestScore = Infinity;

    for (const entry of previewFindMarks) {
      if (entry.text !== match.text) {
        continue;
      }

      const behind = entry.line <= match.line ? 0 : 1000000;
      const score = behind + Math.abs(entry.line - match.line);

      if (score < bestScore) {
        bestScore = score;
        best = entry;
      }
    }

    if (best) {
      best.element.classList.add('search-match-current');
      currentPreviewFindMark = best;
    }
  }

  /**
   * Put the source line at the top of each pane's visible region.
   *
   * @param {number} line
   */
  function scrollToSourceLine(line) {
    if (!initialized) {
      return;
    }

    const previewTop = previewTopForLine(line);
    const previewTarget =
      previewTop == null ? null : previewTop - previewVisibleTop();
    const editorTarget = editorTopForLine(line) - editorVisibleTop();

    syncLock = true;

    if (previewTarget != null) {
      previewPane.scrollTop = clamp(
        previewTarget,
        0,
        maxScrollTop(previewPane)
      );
    }

    cm.scrollTo(null, clamp(editorTarget, 0, maxScrollTop(cmScroller)));
    releaseSyncLock();

    activeScrollSource = 'editor';
    const seam = previewLineForY(previewPane.scrollTop + splitPixels());
    if (seam != null) {
      lastPreviewSeamLine = seam;
    }

    scheduleOutlineActive();
  }

  function scheduleFindRefresh() {
    if (!findVisible) {
      return;
    }

    if (findRefreshTimer) {
      window.clearTimeout(findRefreshTimer);
    }

    findRefreshTimer = window.setTimeout(() => {
      findRefreshTimer = 0;

      if (findVisible) {
        updateFindResults({ preserve: true, reveal: false });
      }
    }, 80);
  }

  outlineList.addEventListener('click', (event) => {
    const link =
      event.target instanceof Element
        ? event.target.closest('a[data-outline-id]')
        : null;

    if (!link || !outlineList.contains(link)) {
      return;
    }

    event.preventDefault();
    const id = link.getAttribute('data-outline-id') || '';
    const line = Number.parseInt(
      link.getAttribute('data-outline-line') || '',
      10
    );
    jumpToOutline(id, Number.isFinite(line) ? line : 0);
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
  // The preview and source are stacked and clipped at the divider, so both
  // panes share the same visible boundary. Synchronize the line at that
  // boundary rather than the (hidden) top edge of each pane.

  cm.on('scroll', () => {
    if (!syncLock) {
      activeScrollSource = 'editor';
      scrollSequence += 1;
    }
    syncEditorToPreview();
    scheduleOutlineActive();
  });

  previewPane.addEventListener(
    'scroll',
    () => {
      if (!syncLock) {
        activeScrollSource = 'preview';
        scrollSequence += 1;
      }
      syncPreviewToEditor();
      scheduleOutlineActive();
    },
    { passive: true }
  );

  function splitPixels() {
    const height = splitElement.clientHeight;
    if (height <= 0) {
      return 0;
    }
    return clamp(divider.offsetTop, 0, height);
  }

  function previewVisibleTop() {
    return swapped ? splitPixels() : 0;
  }

  function editorVisibleTop() {
    return swapped ? 0 : splitPixels();
  }

  function previewVisibleHeight() {
    const height = splitElement.clientHeight;
    return swapped
      ? Math.max(0, height - splitPixels())
      : Math.max(0, splitPixels());
  }

  function editorVisibleHeight() {
    const height = splitElement.clientHeight;
    return swapped
      ? Math.max(0, splitPixels())
      : Math.max(0, height - splitPixels());
  }

  function previewScrollForSeamLine(line) {
    const target = previewTopForLine(line);
    return target == null ? null : target - splitPixels();
  }

  function editorScrollForSeamLine(line) {
    return editorTopForLine(line) - splitPixels();
  }

  function previewScrollTargetForSeam(line, useEdgeBlend) {
    const target = previewScrollForSeamLine(line);
    if (target == null) {
      return null;
    }

    const maximum = maxScrollTop(previewPane);
    const shouldBlend =
      useEdgeBlend !== false && syncScroll && scrollSync;
    const value = shouldBlend
      ? scrollSync.blendFromEdge(
          target,
          cmScroller.scrollTop,
          maxScrollTop(cmScroller),
          previewVisibleHeight(),
          0,
          maximum
        )
      : target;

    return clamp(value, 0, maximum);
  }

  function restorePreviewSeam(line, useEdgeBlend) {
    const target = previewScrollTargetForSeam(line, useEdgeBlend);
    if (target == null) {
      return;
    }

    syncLock = true;
    previewPane.scrollTop = target;
    lastPreviewSeamLine = previewLineForY(target + splitPixels());
    releaseSyncLock();
  }

  function restoreSeam(line) {
    if (line == null) {
      return;
    }

    const editorMax = maxScrollTop(cmScroller);
    let editorTarget = editorScrollForSeamLine(line);

    if (syncScroll && scrollSync) {
      editorTarget = scrollSync.blendFromEdge(
        editorTarget,
        cmScroller.scrollTop,
        editorMax,
        editorVisibleHeight(),
        0,
        editorMax
      );
    }

    syncLock = true;
    cm.scrollTo(null, clamp(editorTarget, 0, editorMax));

    const previewTarget = previewScrollTargetForSeam(line);
    if (previewTarget != null) {
      previewPane.scrollTop = previewTarget;
      lastPreviewSeamLine = previewLineForY(
        previewTarget + splitPixels()
      );
    }

    releaseSyncLock();
  }

  function scheduleLayoutResync() {
    if (!initialized || layoutResyncFrame) {
      return;
    }

    layoutResyncFrame = window.requestAnimationFrame(() => {
      layoutResyncFrame = 0;

      if (!initialized) {
        return;
      }

      markLineIndexDirty();

      if (!syncScroll) {
        return;
      }

      if (activeScrollSource === 'preview') {
        const line =
          lastPreviewSeamLine ??
          previewLineForY(previewPane.scrollTop + splitPixels());
        restorePreviewSeam(line, false);
      } else {
        restorePreviewSeam(
          editorLineAtY(cmScroller.scrollTop + splitPixels())
        );
      }

      scheduleOutlineActive();
    });
  }

  function syncEditorToPreview() {
    if (!initialized || !syncScroll || syncLock) {
      return;
    }
    if (previewPane.clientHeight === 0 || cmScroller.clientHeight === 0) {
      return;
    }

    const line = editorLineAtY(cmScroller.scrollTop + splitPixels());
    let target = previewScrollForSeamLine(line);

    if (target == null) {
      target = proportionalTarget(cmScroller, previewPane);
    }
    if (target == null) {
      return;
    }

    const maximum = maxScrollTop(previewPane);
    const value =
      scrollSync && target != null
        ? scrollSync.blendFromEdge(
            target,
            cmScroller.scrollTop,
            maxScrollTop(cmScroller),
            previewVisibleHeight(),
            0,
            maximum
          )
        : target;

    const clamped = clamp(value, 0, maximum);
    if (Math.abs(previewPane.scrollTop - clamped) >= 1) {
      syncLock = true;
      previewPane.scrollTop = clamped;
      releaseSyncLock();
    }

    const seam = previewLineForY(previewPane.scrollTop + splitPixels());
    if (seam != null) {
      lastPreviewSeamLine = seam;
    }
  }

  function syncPreviewToEditor() {
    if (!initialized || !syncScroll || syncLock) {
      return;
    }
    if (previewPane.clientHeight === 0 || cmScroller.clientHeight === 0) {
      return;
    }

    const line = previewLineForY(previewPane.scrollTop + splitPixels());
    let target;

    if (line != null) {
      lastPreviewSeamLine = line;
    }

    if (line == null) {
      target = proportionalTarget(previewPane, cmScroller) || 0;
    } else {
      target = editorScrollForSeamLine(line);
    }

    const maximum = maxScrollTop(cmScroller);
    const value = scrollSync
      ? scrollSync.blendFromEdge(
          target,
          previewPane.scrollTop,
          maxScrollTop(previewPane),
          editorVisibleHeight(),
          0,
          maximum
        )
      : target;

    const clamped = clamp(value, 0, maximum);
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

  /**
   * @param {number} y
   * @returns {number}
   */
  function editorLineAtY(y) {
    const scrollInfo = cm.getScrollInfo();
    const maximum = Math.max(0, scrollInfo.height - 1);
    const position = clamp(y, 0, maximum);
    const line = cm.lineAtHeight(position, 'local');
    const top = cm.heightAtLine(line, 'local');
    const nextTop = cm.heightAtLine(line + 1, 'local');
    const height = nextTop - top;
    const fraction = height > 0 ? clamp((position - top) / height, 0, 1) : 0;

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

  function elementDepth(node) {
    let depth = 0;
    let current = node;

    while (current && current !== preview) {
      depth += 1;
      current = current.parentElement;
    }

    return depth;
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
        depth: elementDepth(node),
      });
    }

    scrollIndex = scrollSync ? scrollSync.buildIndex(entries) : null;
    lineIndexDirty = false;
  }

  function previewTopForLine(targetLine) {
    ensureLineIndex();

    if (!scrollIndex || !scrollSync) {
      return null;
    }

    return scrollSync.topForLine(scrollIndex, targetLine);
  }

  function previewLineForY(y) {
    ensureLineIndex();

    if (!scrollIndex || !scrollSync) {
      return null;
    }

    return scrollSync.lineForY(scrollIndex, y);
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
    const previewAnchor = previewLineForY(
      previewPane.scrollTop + splitPixels()
    );
    let html = '';

    try {
      html = sanitizeHtml(markdown.render(currentText));
    } catch (error) {
      html = '';
      outlineHeadings = [];
      preview.textContent = t('preview.renderError', {
        message:
          error instanceof Error ? error.message : String(error),
      });
    }

    if (html) {
      preview.innerHTML = html;
      enhanceTaskLists();
      applyGitHubAlerts();
      prepareMermaidBlocks();
    }

    renderOutline();

    markLineIndexDirty();
    ensureLineIndex();

    const editorAnchor = initialized
      ? editorLineAtY(cmScroller.scrollTop + splitPixels())
      : null;
    const usePreviewAnchor =
      !syncScroll ||
      (initialized &&
        activeScrollSource === 'preview' &&
        previewAnchor != null);
    const anchorLine = usePreviewAnchor ? previewAnchor : editorAnchor;

    if (anchorLine != null) {
      restorePreviewSeam(anchorLine, !usePreviewAnchor);
    } else if (ratio > 0) {
      syncLock = true;
      previewPane.scrollTop = ratio * maxScrollTop(previewPane);
      releaseSyncLock();
    }

    scheduleOutlineActive();
    void renderMermaidBlocks();

    if (findVisible) {
      scheduleFindRefresh();
    }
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
        checkbox.checked ? t('task.completed') : t('task.incomplete')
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

      const target = findPreviewById(id);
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
   * @param {unknown} locale
   */
  function applyLocale(locale) {
    if (i18nApi) {
      i18n = i18nApi.create(typeof locale === 'string' ? locale : 'ja');
    }

    document.documentElement.lang = i18n.language;
    applyStaticTranslations();
    updateFindOptionUi();
    setReplaceVisible(findReplaceVisible);
    applySplitUi();
  }

  function applyStaticTranslations() {
    for (const node of document.querySelectorAll('[data-i18n]')) {
      const key = node.getAttribute('data-i18n');
      if (key) {
        node.textContent = t(key);
      }
    }

    for (const node of document.querySelectorAll('[data-i18n-title]')) {
      const key = node.getAttribute('data-i18n-title');
      if (key) {
        node.title = t(key);
      }
    }

    for (const node of document.querySelectorAll('[data-i18n-placeholder]')) {
      const key = node.getAttribute('data-i18n-placeholder');
      if (key) {
        node.placeholder = t(key);
      }
    }

    for (const node of document.querySelectorAll('[data-i18n-aria-label]')) {
      const key = node.getAttribute('data-i18n-aria-label');
      if (key) {
        node.setAttribute('aria-label', t(key));
      }
    }
  }

  /**
   * @param {{ text?: unknown, fileName?: unknown, baseUri?: unknown,
   *           mermaidUri?: unknown, defaultSplit?: unknown,
   *           syncScroll?: unknown, locale?: unknown }} message
   */
  function onInit(message) {
    applyLocale(message.locale);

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
    applyOutlineUi(false);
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
      scheduleOutlineActive();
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
      note: t('alert.note'),
      tip: t('alert.tip'),
      important: t('alert.important'),
      warning: t('alert.warning'),
      caution: t('alert.caution'),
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

  /**
   * Mermaid's UMD build normally exposes the API directly as `window.mermaid`.
   * Some environments expose the ES module namespace (`{ default: api }`) or
   * `mermaidAPI` instead, so resolve all known shapes before calling it.
   *
   * @param {unknown} candidate
   * @returns {{ initialize: Function, render: Function } | null}
   */
  function resolveMermaidApi(candidate) {
    if (!candidate) {
      return null;
    }

    const value = /** @type {any} */ (candidate);

    if (
      typeof value.initialize === 'function' &&
      typeof value.render === 'function'
    ) {
      return value;
    }

    if (
      value.default &&
      typeof value.default.initialize === 'function' &&
      typeof value.default.render === 'function'
    ) {
      return value.default;
    }

    if (
      value.mermaidAPI &&
      typeof value.mermaidAPI.initialize === 'function' &&
      typeof value.mermaidAPI.render === 'function'
    ) {
      return value.mermaidAPI;
    }

    if (
      value.mermaid &&
      typeof value.mermaid.initialize === 'function' &&
      typeof value.mermaid.render === 'function'
    ) {
      return value.mermaid;
    }

    return null;
  }

  function loadMermaid() {
    const existing = resolveMermaidApi(window.mermaid);
    if (existing) {
      return Promise.resolve(existing);
    }

    if (!mermaidUri) {
      return Promise.reject(new Error(t('mermaid.notConfigured')));
    }

    if (!mermaidPromise) {
      mermaidPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.type = 'text/javascript';
        script.src = mermaidUri;
        script.async = true;

        const nonceHost = document.querySelector('script[nonce]');
        const nonce =
          nonceHost && (nonceHost.nonce || nonceHost.getAttribute('nonce'));
        if (nonce) {
          script.nonce = nonce;
        }

        script.onload = () => {
          const api = resolveMermaidApi(window.mermaid);
          if (api) {
            resolve(api);
          } else {
            const candidate = window.mermaid;
            const shape = candidate
              ? `${typeof candidate} (${Object.keys(candidate)
                  .slice(0, 8)
                  .join(', ')}${Object.keys(candidate).length > 8 ? ', ...' : ''})`
              : 'undefined';
            reject(
              new Error(
                t('mermaid.initFailed', { shape: shape })
              )
            );
          }
        };
        script.onerror = () =>
          reject(new Error(t('mermaid.loadFailed')));
        document.head.appendChild(script);
      });
    }

    return mermaidPromise;
  }

  function configureMermaid(mermaid) {
    const api = resolveMermaidApi(mermaid);
    if (!api) {
      throw new Error(t('mermaid.apiUnavailable'));
    }

    const theme = isDarkTheme() ? 'dark' : 'default';
    if (theme === mermaidConfiguredTheme) {
      return;
    }

    api.initialize({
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
    message.textContent = t('mermaid.error', {
      message: error instanceof Error ? error.message : String(error),
    });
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
    const anchorSequence = scrollSequence;
    const anchorLine =
      initialized && syncScroll
        ? currentSeamAnchor()
        : previewLineForY(previewPane.scrollTop + splitPixels());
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
      ensureLineIndex();
      restorePreviewSeam(
        mermaidAnchor(anchorSequence, anchorLine),
        activeScrollSource !== 'preview'
      );
      return;
    }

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
    restorePreviewSeam(
      mermaidAnchor(anchorSequence, anchorLine),
      activeScrollSource !== 'preview'
    );
    scheduleOutlineActive();
  }

  function mermaidAnchor(sequenceAtStart, fallback) {
    if (scrollSequence === sequenceAtStart) {
      return fallback;
    }

    if (initialized && syncScroll) {
      return currentSeamAnchor();
    }

    return previewLineForY(previewPane.scrollTop + splitPixels());
  }

  function currentSeamAnchor() {
    if (activeScrollSource === 'preview') {
      const line = previewLineForY(
        previewPane.scrollTop + splitPixels()
      );
      if (line != null) {
        return line;
      }
    }

    return editorLineAtY(cmScroller.scrollTop + splitPixels());
  }

  function addHeadingAnchors(md) {
    md.core.ruler.push('heading_anchors', (state) => {
      const used = new Map();
      const headings = [];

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

        const id = count === 0 ? base : `${base}-${count}`;
        token.attrSet('id', id);

        const level = Number.parseInt(token.tag.slice(1), 10);
        headings.push({
          id: id,
          level: Number.isFinite(level) ? level : 1,
          text: inlineText(inline) || base,
          line:
            token.map && Number.isFinite(token.map[0]) ? token.map[0] : 0,
        });
      }

      outlineHeadings = headings;
    });
  }

  /**
   * Plain text of an inline token, used for the outline label.
   *
   * @param {import('markdown-it/lib/token')} inline
   * @returns {string}
   */
  function inlineText(inline) {
    let result = '';

    const visit = (tokens) => {
      for (const token of tokens || []) {
        switch (token.type) {
          case 'text':
          case 'code_inline':
          case 'emoji':
          case 'image':
            result += token.content || '';
            break;
          case 'softbreak':
          case 'hardbreak':
            result += ' ';
            break;
          case 'html_inline':
            result += String(token.content || '').replace(/<[^>]*>/g, '');
            break;
          default:
            if (token.children) {
              visit(token.children);
            }
        }
      }
    };

    visit(inline.children);

    const text = result.replace(/\s+/g, ' ').trim();
    return text || String(inline.content || '').replace(/[`*_~]/g, '').trim();
  }

  // ------------------------------------------------------------------ outline

  function renderOutline() {
    if (
      activeOutlineId &&
      !outlineHeadings.some((heading) => heading.id === activeOutlineId)
    ) {
      activeOutlineId = '';
    }

    const scrollTop = outlineList.scrollTop;
    const fragment = document.createDocumentFragment();

    for (const heading of outlineHeadings) {
      const link = document.createElement('a');
      link.className = 'outline-link';
      link.href = `#${heading.id}`;
      link.setAttribute('data-outline-id', heading.id);
      link.setAttribute('data-outline-line', String(heading.line));
      link.style.setProperty(
        '--outline-indent',
        `${Math.max(0, heading.level - 1) * OUTLINE_INDENT_STEP}px`
      );
      link.textContent = heading.text;
      link.title = heading.text;

      if (heading.id === activeOutlineId) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'location');
      }

      fragment.appendChild(link);
    }

    outlineList.replaceChildren(fragment);

    if (outlineHeadings.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'outline-empty';
      empty.textContent = t('outline.empty');
      outlineList.appendChild(empty);
    }

    outlineList.scrollTop = scrollTop;
  }

  function toggleOutline() {
    const seamLine = initialized
      ? editorLineAtY(cmScroller.scrollTop + splitPixels())
      : null;
    const visibleLine = initialized
      ? editorLineAtY(cmScroller.scrollTop + editorVisibleTop())
      : null;

    outlineVisible = !outlineVisible;
    applyOutlineUi(true);

    window.requestAnimationFrame(() => {
      cm.refresh();
      updateTextAlignment();
      markLineIndexDirty();
      ensureLineIndex();

      if (syncScroll && seamLine != null) {
        restoreSeam(seamLine);
      } else if (visibleLine != null) {
        cm.scrollTo(
          null,
          clamp(
            editorTopForLine(visibleLine) - editorVisibleTop(),
            0,
            maxScrollTop(cmScroller)
          )
        );
      }

      if (activeOutlineId) {
        setActiveOutline(activeOutlineId, true);
      }

      scheduleOutlineActive();
    });
  }

  /**
   * @param {string} id
   * @param {number} line
   */
  function jumpToOutline(id, line) {
    if (!initialized) {
      return;
    }

    const target = findPreviewById(id);
    let previewTop = null;

    if (target) {
      const paneRect = previewPane.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      previewTop = previewPane.scrollTop + (rect.top - paneRect.top);
    } else {
      ensureLineIndex();
      previewTop = previewTopForLine(line);
    }

    const previewTarget =
      previewTop == null ? null : previewTop - previewVisibleTop();
    const editorTarget = editorTopForLine(line) - editorVisibleTop();

    syncLock = true;

    if (previewTarget != null) {
      previewPane.scrollTop = clamp(
        previewTarget,
        0,
        maxScrollTop(previewPane)
      );
    }

    cm.scrollTo(null, clamp(editorTarget, 0, maxScrollTop(cmScroller)));
    releaseSyncLock();

    activeScrollSource = 'editor';
    const seam = previewLineForY(previewPane.scrollTop + splitPixels());
    if (seam != null) {
      lastPreviewSeamLine = seam;
    }

    try {
      cm.setCursor({ line: line, ch: 0 });
    } catch {
      // The document may have changed between the click and this call.
    }

    if (target) {
      flashHeading(target);
    }

    setActiveOutline(id, true);
  }

  /**
   * @param {HTMLElement} element
   */
  function flashHeading(element) {
    element.classList.remove('outline-flash');
    // Restart the animation when the same heading is clicked twice.
    void element.offsetWidth;
    element.classList.add('outline-flash');

    window.setTimeout(() => {
      element.classList.remove('outline-flash');
    }, 900);
  }

  /**
   * @param {string} id
   * @returns {Element | null}
   */
  function findPreviewById(id) {
    if (!id) {
      return null;
    }

    if (window.CSS && typeof window.CSS.escape === 'function') {
      return preview.querySelector(`#${window.CSS.escape(id)}`);
    }

    return (
      Array.from(preview.querySelectorAll('[id]')).find(
        (element) => element.id === id
      ) || null
    );
  }

  function currentOutlineLine() {
    if (!initialized) {
      return null;
    }

    if (activeScrollSource === 'editor') {
      return editorLineAtY(cmScroller.scrollTop + editorVisibleTop());
    }

    if (previewPane.clientHeight > 0) {
      const line = previewLineForY(
        previewPane.scrollTop + previewVisibleTop()
      );
      if (line != null) {
        return line;
      }
    }

    return editorLineAtY(cmScroller.scrollTop + editorVisibleTop());
  }

  function updateActiveOutline() {
    if (!initialized || !outlineVisible || outlineHeadings.length === 0) {
      return;
    }

    const line = currentOutlineLine();
    if (line == null) {
      return;
    }

    let active = '';
    for (const heading of outlineHeadings) {
      if (heading.line <= line + 0.5) {
        active = heading.id;
      } else {
        break;
      }
    }

    // Keep the active entry visible, but only scroll the panel when the
    // active heading actually changes and the entry is outside its viewport.
    setActiveOutline(active, active !== activeOutlineId);
  }

  /**
   * @param {string} id
   * @param {boolean} reveal
   */
  function setActiveOutline(id, reveal) {
    if (id === activeOutlineId && !reveal) {
      return;
    }

    activeOutlineId = id;
    let activeLink = null;

    for (const link of outlineList.querySelectorAll('.outline-link')) {
      const isActive = link.getAttribute('data-outline-id') === id;
      link.classList.toggle('active', isActive);

      if (isActive) {
        link.setAttribute('aria-current', 'location');
        activeLink = link;
      } else {
        link.removeAttribute('aria-current');
      }
    }

    if (activeLink && reveal) {
      const listRect = outlineList.getBoundingClientRect();
      const linkRect = activeLink.getBoundingClientRect();

      if (linkRect.top < listRect.top) {
        outlineList.scrollTop -= listRect.top - linkRect.top + 4;
      } else if (linkRect.bottom > listRect.bottom) {
        outlineList.scrollTop += linkRect.bottom - listRect.bottom + 4;
      }
    }
  }

  function scheduleOutlineActive() {
    if (outlineFrame) {
      return;
    }

    outlineFrame = window.requestAnimationFrame(() => {
      outlineFrame = 0;
      updateActiveOutline();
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
    const anchorLine = initialized
      ? editorLineAtY(cmScroller.scrollTop + splitPixels())
      : null;

    markLineIndexDirty();
    scheduleEditorRefresh();

    window.requestAnimationFrame(() => {
      updateTextAlignment();
      markLineIndexDirty();

      if (initialized && syncScroll) {
        if (anchorLine != null) {
          restoreSeam(anchorLine);
        } else {
          syncEditorToPreview();
        }
      }

      scheduleOutlineActive();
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
        scheduleLayoutResync();
      }
    },
    true
  );

  preview.addEventListener(
    'toggle',
    () => {
      scheduleLayoutResync();
    },
    true
  );

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleLayoutResync).catch(() => {});
  }

  if (document.fonts && typeof document.fonts.addEventListener === 'function') {
    document.fonts.addEventListener('loadingdone', scheduleLayoutResync);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      scheduleEditorRefresh();
      scheduleOutlineActive();
    }
  });

  vscode.postMessage({ type: 'ready' });
})();
