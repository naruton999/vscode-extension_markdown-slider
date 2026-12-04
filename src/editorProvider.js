'use strict';

const crypto = require('crypto');
const path = require('path');
const vscode = require('vscode');
const { computeTextEdit } = require('./textEdit');

const VIEW_TYPE = 'markdownSlider.editor';

class MarkdownSliderEditorProvider {
  /**
   * @param {vscode.Uri} extensionUri
   */
  constructor(extensionUri) {
    this.extensionUri = extensionUri;
  }

  /**
   * @param {vscode.TextDocument} document
   * @param {vscode.WebviewPanel} panel
   */
  async resolveCustomTextEditor(document, panel) {
    const webview = panel.webview;
    const mediaRoot = vscode.Uri.joinPath(this.extensionUri, 'media');
    const resourceRoots = [mediaRoot];

    if (document.uri.scheme === 'file') {
      resourceRoots.push(vscode.Uri.file(path.dirname(document.uri.fsPath)));
    }

    const workspaceFolder = vscode.workspace.getWorkspaceFolder(document.uri);
    if (workspaceFolder) {
      resourceRoots.push(workspaceFolder.uri);
    }

    webview.options = {
      enableScripts: true,
      localResourceRoots: resourceRoots,
    };

    let disposed = false;
    let lastSyncedText = document.getText();
    let editsInFlight = 0;
    let editChain = Promise.resolve();

    /**
     * @param {unknown} message
     */
    const post = (message) => {
      if (!disposed) {
        Promise.resolve(webview.postMessage(message)).catch(() => {
          // The panel may have been closed between the check and delivery.
        });
      }
    };

    const sendInit = () => {
      const currentConfig = vscode.workspace.getConfiguration(
        'markdownSlider',
        document.uri
      );

      post({
        type: 'init',
        text: document.getText(),
        fileName:
          path.basename(document.uri.fsPath || document.uri.path) ||
          'Markdown',
        baseUri: getBaseUri(webview, document),
        mermaidUri: webview
          .asWebviewUri(
            vscode.Uri.joinPath(mediaRoot, 'vendor/mermaid.min.js')
          )
          .toString(),
        defaultSplit: clampNumber(currentConfig.get('defaultSplit', 50), 0, 100),
        syncScroll: currentConfig.get('syncScroll', true) !== false,
      });
    };

    const disposables = [
      webview.onDidReceiveMessage(async (message) => {
        if (!message || typeof message !== 'object') {
          return;
        }

        switch (message.type) {
          case 'ready':
            sendInit();
            break;

          case 'edit': {
            if (typeof message.text !== 'string') {
              return;
            }

            const text = message.text;
            lastSyncedText = text;
            editsInFlight++;

            editChain = editChain
              .then(() => applyText(document, text))
              .catch((error) => {
                console.error(
                  '[markdown-slider] Could not apply a webview edit.',
                  error
                );
              })
              .finally(() => {
                editsInFlight--;

                // One or more of our edits may have been superseded while they
                // were being applied. Once the queue is empty, reconcile the
                // webview with the document if anything diverged.
                if (editsInFlight === 0) {
                  const currentText = document.getText();
                  if (currentText !== lastSyncedText) {
                    lastSyncedText = currentText;
                    post({ type: 'update', text: currentText });
                  }
                }
              });
            break;
          }

          case 'save':
            await editChain;
            try {
              if (document.isDirty) {
                await document.save();
              }
            } catch (error) {
              vscode.window.showErrorMessage(
                `Markdown Slider: could not save the document. ${
                  error instanceof Error ? error.message : String(error)
                }`
              );
            }
            break;

          case 'openLink':
            if (typeof message.href === 'string') {
              await openLink(document, message.href);
            }
            break;
        }
      }),

      vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.document.uri.toString() !== document.uri.toString()) {
          return;
        }

        // Changes caused by our own webview edits are applied asynchronously.
        // While they are in flight the document may briefly contain an older
        // buffer; never echo that back or the editor would jump backwards.
        if (editsInFlight > 0) {
          return;
        }

        const text = event.document.getText();
        if (text === lastSyncedText) {
          return;
        }

        lastSyncedText = text;
        post({ type: 'update', text });
      }),

      vscode.workspace.onDidChangeConfiguration((event) => {
        if (
          !event.affectsConfiguration(
            'markdownSlider.syncScroll',
            document.uri
          )
        ) {
          return;
        }

        const currentConfig = vscode.workspace.getConfiguration(
          'markdownSlider',
          document.uri
        );
        post({
          type: 'config',
          syncScroll: currentConfig.get('syncScroll', true) !== false,
        });
      }),
    ];

    const disposeListener = panel.onDidDispose(() => {
      disposed = true;
      disposeListener.dispose();
      for (const disposable of disposables) {
        disposable.dispose();
      }
    });

    webview.html = getWebviewHtml(webview, mediaRoot, document);
  }
}

/**
 * Apply the change using the smallest possible replacement.
 *
 * @param {vscode.TextDocument} document
 * @param {string} newText
 */
async function applyText(document, newText) {
  const oldText = document.getText();
  if (oldText === newText) {
    return;
  }

  const change = computeTextEdit(oldText, newText);
  const edit = new vscode.WorkspaceEdit();
  edit.replace(
    document.uri,
    new vscode.Range(
      document.positionAt(change.start),
      document.positionAt(change.end)
    ),
    change.text
  );

  const applied = await vscode.workspace.applyEdit(edit);
  if (!applied) {
    throw new Error('VS Code rejected the workspace edit.');
  }
}

/**
 * Open a link from the preview. Relative links are resolved against the
 * Markdown file, HTTP(S)/mailto links are handed to the operating system.
 *
 * @param {vscode.TextDocument} document
 * @param {string} rawHref
 */
async function openLink(document, rawHref) {
  const href = rawHref.trim();
  if (!href || href.startsWith('#')) {
    return;
  }

  // Do not use Uri.parse's strict mode here: relative Markdown links such as
  // "other.md" are valid targets but are not absolute URIs.
  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(href);
  const scheme = schemeMatch ? schemeMatch[1].toLowerCase() : '';

  if (scheme === 'http' || scheme === 'https' || scheme === 'mailto') {
    try {
      await vscode.env.openExternal(vscode.Uri.parse(href));
    } catch {
      vscode.window.showErrorMessage(
        `Markdown Slider: could not open "${href}".`
      );
    }
    return;
  }

  if (scheme === 'file') {
    try {
      await vscode.commands.executeCommand(
        'vscode.open',
        vscode.Uri.parse(href).with({ fragment: '' })
      );
    } catch {
      vscode.window.showErrorMessage(
        `Markdown Slider: could not open "${href}".`
      );
    }
    return;
  }

  const withoutHash = href.split('#')[0];
  const pathPart = withoutHash.split('?')[0];
  if (!pathPart) {
    return;
  }

  let decodedPath = pathPart;
  try {
    decodedPath = decodeURIComponent(pathPart);
  } catch {
    // Keep the original text when it contains malformed percent escapes.
  }

  let target;

  if (path.isAbsolute(decodedPath)) {
    target = vscode.Uri.file(decodedPath);
  } else {
    // A single-letter scheme on Windows is a drive letter, not a URL scheme.
    const looksLikeWindowsDrive = /^[a-zA-Z]:[\\/]/.test(decodedPath);
    if (scheme && !looksLikeWindowsDrive) {
      return;
    }

    if (document.uri.scheme !== 'file') {
      return;
    }

    target = vscode.Uri.file(
      path.resolve(path.dirname(document.uri.fsPath), decodedPath)
    );
  }

  try {
    await vscode.commands.executeCommand('vscode.open', target);
  } catch {
    vscode.window.showErrorMessage(
      `Markdown Slider: could not open "${href}".`
    );
  }
}

/**
 * Base URL used to resolve relative image and link targets in the preview.
 *
 * @param {vscode.Webview} webview
 * @param {vscode.TextDocument} document
 * @returns {string}
 */
function getBaseUri(webview, document) {
  try {
    if (document.uri.scheme === 'file') {
      const directory = vscode.Uri.file(path.dirname(document.uri.fsPath));
      return withTrailingSlash(webview.asWebviewUri(directory).toString());
    }

    const workspaceFolder = vscode.workspace.getWorkspaceFolder(document.uri);
    if (workspaceFolder) {
      return withTrailingSlash(
        webview.asWebviewUri(workspaceFolder.uri).toString()
      );
    }
  } catch {
    // Fall through to an empty base; absolute URLs still work.
  }

  return '';
}

/**
 * @param {vscode.Webview} webview
 * @param {vscode.Uri} mediaRoot
 * @param {vscode.TextDocument} document
 * @returns {string}
 */
function getWebviewHtml(webview, mediaRoot, document) {
  const nonce = crypto.randomBytes(16).toString('base64');
  const asset = (file) =>
    webview.asWebviewUri(vscode.Uri.joinPath(mediaRoot, file)).toString();
  const title = escapeHtml(
    path.basename(document.uri.fsPath || document.uri.path) || 'Markdown'
  );

  const csp = [
    "default-src 'none'",
    `img-src ${webview.cspSource} https: data: blob:`,
    `media-src ${webview.cspSource} https: data: blob:`,
    `font-src ${webview.cspSource} data:`,
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `script-src 'nonce-${nonce}' ${webview.cspSource}`,
    `connect-src ${webview.cspSource} https:`,
  ].join('; ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <base id="doc-base" href="">
  <title>${title}</title>
  <link rel="stylesheet" href="${asset('vendor/codemirror.css')}">
  <link rel="stylesheet" href="${asset('vendor/katex/katex.min.css')}">
  <link id="hljs-light" rel="stylesheet" href="${asset('vendor/highlightjs/styles/github.min.css')}">
  <link id="hljs-dark" rel="stylesheet" href="${asset('vendor/highlightjs/styles/github-dark.min.css')}" disabled>
  <link rel="stylesheet" href="${asset('style.css')}">
</head>
<body>
  <div id="app">
    <header id="toolbar">
      <div class="toolbar-title">
        <span class="toolbar-mark" aria-hidden="true"></span>
        <span id="doc-name">Markdown</span>
      </div>
      <div class="toolbar-actions">
        <span class="hint">Shift + Scroll to move the line · Double-click to swap</span>
        <button id="toggle-outline"
                class="toolbar-button is-active"
                type="button"
                aria-controls="outline-pane"
                aria-expanded="true"
                title="Show or hide the outline">
          Outline
        </button>
        <label class="toggle" title="Keep the editor and preview scrolled together">
          <input id="sync-toggle" type="checkbox" checked>
          <span>Sync scroll</span>
        </label>
        <button id="reset-split" class="toolbar-button" type="button" title="Reset the slider to 50 / 50">
          50 / 50
        </button>
      </div>
    </header>

    <main id="workspace">
      <aside id="outline-pane" aria-label="Outline">
        <div class="outline-header">Outline</div>
        <nav id="outline-list" class="outline-list" aria-label="Document headings"></nav>
      </aside>

      <div id="split" style="--split: 50%">
        <section id="editor-pane" class="pane" aria-label="Markdown source">
          <div id="editor-host"></div>
        </section>

        <div id="divider"
             role="separator"
             aria-orientation="horizontal"
             aria-label="Move the preview and source boundary"
             aria-valuemin="0"
             aria-valuemax="100"
             aria-valuenow="50"
             aria-valuetext="50% from top"
             tabindex="0"
             title="Drag to move the preview/source line · Shift + Scroll · Double-click to swap">
          <div class="divider-grip" aria-hidden="true">
            <span></span><span></span><span></span>
          </div>
        </div>

        <section id="preview-pane" class="pane" aria-label="Markdown preview">
          <article id="preview" class="markdown-body"></article>
        </section>
      </div>
    </main>
  </div>

  <script nonce="${nonce}" src="${asset('vendor/codemirror.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/xml.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/meta.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/javascript.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/css.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/markdown.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/overlay.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/gfm.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/continuelist.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/closebrackets.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/matchbrackets.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/active-line.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/markdown-it.min.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/katex/katex.min.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/markdown-it-footnote.min.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/markdown-it-emoji.min.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/markdown-it-texmath.js')}"></script>
  <script nonce="${nonce}">
    if (typeof texmath === 'function') {
      window.texmath = texmath;
    }
  </script>
  <script nonce="${nonce}" src="${asset('vendor/purify.min.js')}"></script>
  <script nonce="${nonce}" src="${asset('vendor/highlightjs/highlight.min.js')}"></script>
  <script nonce="${nonce}" src="${asset('scrollSync.js')}"></script>
  <script nonce="${nonce}" src="${asset('main.js')}"></script>
</body>
</html>`;
}

/**
 * @param {string} value
 * @returns {string}
 */
function withTrailingSlash(value) {
  return value.endsWith('/') ? value : `${value}/`;
}

/**
 * @param {number} value
 * @param {number} minimum
 * @param {number} maximum
 * @returns {number}
 */
function clampNumber(value, minimum, maximum) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return minimum;
  }
  return Math.min(maximum, Math.max(minimum, value));
}

/**
 * @param {string} value
 * @returns {string}
 */
function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = {
  MarkdownSliderEditorProvider,
  VIEW_TYPE,
};
