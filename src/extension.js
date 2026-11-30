'use strict';

const vscode = require('vscode');
const {
  MarkdownSliderEditorProvider,
  VIEW_TYPE,
} = require('./editorProvider');

/**
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
  const provider = new MarkdownSliderEditorProvider(context.extensionUri);

  context.subscriptions.push(
    vscode.window.registerCustomEditorProvider(VIEW_TYPE, provider, {
      webviewOptions: {
        retainContextWhenHidden: true,
      },
      supportsMultipleEditorsPerDocument: true,
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('markdownSlider.open', (uri) =>
      openWith(uri, false)
    ),
    vscode.commands.registerCommand('markdownSlider.openToSide', (uri) =>
      openWith(uri, true)
    )
  );
}

/**
 * @param {unknown} uri
 * @param {boolean} toSide
 */
async function openWith(uri, toSide) {
  const target = uri instanceof vscode.Uri ? uri : findActiveUri();

  if (!target) {
    vscode.window.showWarningMessage(
      'Markdown Slider: open a Markdown file first.'
    );
    return;
  }

  if (target.scheme !== 'file' && target.scheme !== 'untitled') {
    vscode.window.showWarningMessage(
      'Markdown Slider: this document cannot be opened in the slider editor.'
    );
    return;
  }

  try {
    if (toSide) {
      await vscode.commands.executeCommand(
        'vscode.openWith',
        target,
        VIEW_TYPE,
        vscode.ViewColumn.Beside
      );
    } else {
      await vscode.commands.executeCommand(
        'vscode.openWith',
        target,
        VIEW_TYPE
      );
    }
  } catch (error) {
    vscode.window.showErrorMessage(
      `Markdown Slider: could not open the editor. ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

/**
 * Resolve the document behind the active tab, whether it is a regular text
 * editor or this custom editor.
 *
 * @returns {vscode.Uri | undefined}
 */
function findActiveUri() {
  const tab = vscode.window.tabGroups.activeTabGroup.activeTab;
  const input = tab && tab.input;

  if (input instanceof vscode.TabInputCustom) {
    return input.uri;
  }
  if (input instanceof vscode.TabInputText) {
    return input.uri;
  }

  return vscode.window.activeTextEditor
    ? vscode.window.activeTextEditor.document.uri
    : undefined;
}

function deactivate() {}

module.exports = { activate, deactivate };
