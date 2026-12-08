(function (root, factory) {
  'use strict';

  const api = factory();

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.MarkdownSliderI18n = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const messages = {
    ja: {
      'toolbar.hint':
        'Shift + スクロールでライン移動 · ダブルクリックで入れ替え',
      'toolbar.outline': 'アウトライン',
      'toolbar.outlineTitle': 'アウトラインの表示／非表示',
      'toolbar.syncScroll': 'スクロール同期',
      'toolbar.syncScrollTitle':
        'エディタとプレビューのスクロールを同期します',
      'toolbar.find': '検索',
      'toolbar.findTitle': '文書内を検索 (Ctrl+F)',
      'toolbar.resetSplit': '50 / 50',
      'toolbar.resetSplitTitle': 'ラインを 50 / 50 に戻す',
      'find.ariaLabel': '文書内を検索・置換',
      'find.expandShow': '置換を表示 (Ctrl+H)',
      'find.expandHide': '置換を隠す (Ctrl+H)',
      'find.inputPlaceholder': '検索',
      'find.inputAria': '検索',
      'find.replacePlaceholder': '置換',
      'find.replaceAria': '置換',
      'find.caseTitle': '大文字・小文字を区別 (Alt+C)',
      'find.wholeWordTitle': '単語単位で検索 (Alt+W)',
      'find.wholeWordUnavailable':
        '正規表現では単語単位の検索は使用できません',
      'find.regexTitle': '正規表現を使用 (Alt+R)',
      'find.preserveCaseTitle': '大文字・小文字を保持 (Alt+P)',
      'find.prevTitle': '前の一致 (Shift+Enter)',
      'find.nextTitle': '次の一致 (Enter)',
      'find.closeTitle': '検索を閉じる (Escape)',
      'find.replaceOne': '置換',
      'find.replaceOneTitle': '現在の一致を置換 (Ctrl+Shift+1)',
      'find.replaceAll': 'すべて置換',
      'find.replaceAllTitle': 'すべて置換 (Ctrl+Alt+Enter)',
      'find.noResults': '一致なし',
      'find.invalidRegex': '正規表現が不正です',
      'outline.ariaLabel': 'アウトライン',
      'outline.headingAria': '文書の見出し',
      'outline.title': 'アウトライン',
      'outline.empty': '見出しがありません',
      'editor.ariaLabel': 'Markdown ソース',
      'preview.ariaLabel': 'Markdown プレビュー',
      'divider.ariaLabel': 'プレビューとソースの境界を移動',
      'divider.valueText': '上から {value}%',
      'divider.title':
        'ドラッグで境界を移動 · Shift + スクロール · ダブルクリックで入れ替え',
      'preview.renderError':
        'この Markdown を表示できませんでした:\n{message}',
      'task.completed': '完了したタスク',
      'task.incomplete': '未完了のタスク',
      'alert.note': 'メモ',
      'alert.tip': 'ヒント',
      'alert.important': '重要',
      'alert.warning': '警告',
      'alert.caution': '注意',
      'mermaid.error': 'Mermaid エラー: {message}',
      'mermaid.notConfigured': 'Mermaid の読み込み元が設定されていません。',
      'mermaid.loadFailed': 'Mermaid を読み込めませんでした。',
      'mermaid.apiUnavailable': 'Mermaid API を利用できません。',
      'mermaid.initFailed':
        'Mermaid を初期化できませんでした (window.mermaid: {shape})。',
      'host.openFirst':
        'Markdown Slider: 先に Markdown ファイルを開いてください。',
      'host.cannotOpen':
        'Markdown Slider: この文書はスライダーエディタで開けません。',
      'host.openFailed':
        'Markdown Slider: エディタを開けませんでした。{message}',
      'host.saveFailed':
        'Markdown Slider: 文書を保存できませんでした。{message}',
      'host.linkFailed':
        'Markdown Slider: 「{href}」を開けませんでした。',
      'host.editRejected':
        'VS Code がワークスペースの編集を拒否しました。',
    },
    en: {
      'toolbar.hint':
        'Shift + Scroll to move the line · Double-click to swap',
      'toolbar.outline': 'Outline',
      'toolbar.outlineTitle': 'Show or hide the outline',
      'toolbar.syncScroll': 'Sync scroll',
      'toolbar.syncScrollTitle':
        'Keep the editor and preview scrolled together',
      'toolbar.find': 'Find',
      'toolbar.findTitle': 'Find in the document (Ctrl+F)',
      'toolbar.resetSplit': '50 / 50',
      'toolbar.resetSplitTitle': 'Reset the slider to 50 / 50',
      'find.ariaLabel': 'Find and replace in document',
      'find.expandShow': 'Show Replace (Ctrl+H)',
      'find.expandHide': 'Hide Replace (Ctrl+H)',
      'find.inputPlaceholder': 'Find',
      'find.inputAria': 'Find',
      'find.replacePlaceholder': 'Replace',
      'find.replaceAria': 'Replace',
      'find.caseTitle': 'Match Case (Alt+C)',
      'find.wholeWordTitle': 'Match Whole Word (Alt+W)',
      'find.wholeWordUnavailable':
        'Match Whole Word is unavailable with regular expressions',
      'find.regexTitle': 'Use Regular Expression (Alt+R)',
      'find.preserveCaseTitle': 'Preserve Case (Alt+P)',
      'find.prevTitle': 'Previous match (Shift+Enter)',
      'find.nextTitle': 'Next match (Enter)',
      'find.closeTitle': 'Close find (Escape)',
      'find.replaceOne': 'Replace',
      'find.replaceOneTitle': 'Replace the current match (Ctrl+Shift+1)',
      'find.replaceAll': 'Replace All',
      'find.replaceAllTitle': 'Replace all matches (Ctrl+Alt+Enter)',
      'find.noResults': 'No results',
      'find.invalidRegex': 'Invalid regex',
      'outline.ariaLabel': 'Outline',
      'outline.headingAria': 'Document headings',
      'outline.title': 'Outline',
      'outline.empty': 'No headings',
      'editor.ariaLabel': 'Markdown source',
      'preview.ariaLabel': 'Markdown preview',
      'divider.ariaLabel': 'Move the preview and source boundary',
      'divider.valueText': '{value}% from top',
      'divider.title':
        'Drag to move the preview/source line · Shift + Scroll · Double-click to swap',
      'preview.renderError':
        'Could not render this Markdown:\n{message}',
      'task.completed': 'Completed task',
      'task.incomplete': 'Incomplete task',
      'alert.note': 'Note',
      'alert.tip': 'Tip',
      'alert.important': 'Important',
      'alert.warning': 'Warning',
      'alert.caution': 'Caution',
      'mermaid.error': 'Mermaid error: {message}',
      'mermaid.notConfigured': 'Mermaid source is not configured.',
      'mermaid.loadFailed': 'Could not load Mermaid.',
      'mermaid.apiUnavailable': 'Mermaid API is unavailable.',
      'mermaid.initFailed':
        'Mermaid did not initialize (window.mermaid: {shape}).',
      'host.openFirst': 'Markdown Slider: open a Markdown file first.',
      'host.cannotOpen':
        'Markdown Slider: this document cannot be opened in the slider editor.',
      'host.openFailed':
        'Markdown Slider: could not open the editor. {message}',
      'host.saveFailed':
        'Markdown Slider: could not save the document. {message}',
      'host.linkFailed':
        'Markdown Slider: could not open "{href}".',
      'host.editRejected': 'VS Code rejected the workspace edit.',
    },
  };

  /**
   * Japanese is the default. Every non-Japanese locale falls back to English.
   *
   * @param {string} [locale]
   * @returns {'ja' | 'en'}
   */
  function resolveLanguage(locale) {
    const value = String(locale || '')
      .trim()
      .toLowerCase();

    if (!value) {
      return 'ja';
    }

    return value === 'ja' || value.startsWith('ja-') || value.startsWith('ja_')
      ? 'ja'
      : 'en';
  }

  /**
   * @param {string} value
   * @param {Record<string, unknown>} [params]
   * @returns {string}
   */
  function format(value, params) {
    if (!params) {
      return value;
    }

    return value.replace(/\{(\w+)\}/g, (token, key) => {
      return params[key] == null ? token : String(params[key]);
    });
  }

  /**
   * @param {string} [locale]
   */
  function create(locale) {
    const language = resolveLanguage(locale);
    const dictionary = messages[language];

    return {
      language: language,
      /**
       * @param {string} key
       * @param {Record<string, unknown>} [params]
       * @returns {string}
       */
      t(key, params) {
        return format(dictionary[key] || key, params);
      },
    };
  }

  return {
    messages,
    resolveLanguage,
    create,
  };
});
