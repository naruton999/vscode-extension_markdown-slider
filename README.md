# Markdown Slider

[English](README.en.md) | **日本語**

Markdown の同じ文書を 1 つの画面で表示し、画面を横切る 1 本のラインより上をプレビュー、下を Markdown ソースとして表示する VS Code 拡張です。

2 つのペインを並べるのではなく、同じ文書のプレビュー版とソース版を重ね、ラインでクリップしています。ラインを動かすと、文書のスクロール位置は変えずに、見えている範囲だけが切り替わります。

## デモ

![スライダーを上下に動かすデモ](./docs/images/demo.gif)

## 特徴

- 1 つの画面で、ラインの上はプレビュー、下はエディタ（Markdown ソース）として表示
- 中央のラインをドラッグして、プレビューとソースの境界を移動
  - 文書のスクロール位置は変わらず、クリップ範囲だけが変わります
- **Shift + スクロール**でラインを移動
- スクロールするとプレビューとソースが一緒に動く
  - 境界ライン上の行を基準に同期
  - 表・Mermaid・画像など高さが異なる要素でも、ライン上の位置を合わせる
  - 文書の先頭・末尾では、内容が見切れないよう端の表示を優先
  - ラインは画面に固定
- ラインの**ダブルクリックで上下の表示を入れ替え**
  - 上＝ソース／下＝プレビューにも切り替え可能
  - ラインの位置はそのまま
- 入力に追従するライブプレビュー
- **Mermaid 12.2.0** に対応
  - Mermaid ブロックがある場合だけ遅延読み込み
  - VS Code の dark / light テーマに追従
- **KaTeX** による数式表示
- **GFM** の表・タスクリスト・打ち消し線・自動リンク
- **脚注・GitHub Alerts・絵文字ショートコード**
- **highlight.js** によるコードのシンタックスハイライト
- **DOMPurify** でサニタイズした生 HTML に対応
  - `<details>`、`<summary>`、`<kbd>`、`<sub>`、`<sup>` など
- プレビューとエディタで同じフォント・文字サイズ・行の高さを使用
- 行番号ガターを考慮して、プレビューの文字開始位置をエディタに合わせる
- 見出しアンカー、相対パス画像、相対リンクに対応
- **見出しアウトライン**（左パネル）を表示し、クリックでその見出しへジャンプ
  - スクロール位置に合わせて現在の見出しをハイライト
  - ツールバーの `Outline` で開閉（状態はエディタごとに記憶）
- **文書内検索・置換**（`Ctrl+F` / `Ctrl+H`、macOS は `Cmd+F` / `Cmd+H`）
  - ソースとプレビューの両方で一致箇所をハイライト
  - 一致箇所の置換、すべて置換
  - `Aa`（大文字・小文字を区別）、`ab`（単語単位）、`.*`（正規表現）、`AB`（大文字・小文字を保持）
  - 正規表現の置換では `$1`、`$2`、`$&`、`$<name>`、`$$` を利用可能
  - `Enter` / `Shift+Enter`、`F3` / `Shift+F3`、矢印ボタンで次／前の一致へ移動
  - 編集中も検索結果を自動で更新
- ライン位置と上下の役割をエディタごとに記憶
- `50 / 50` ボタンでラインを中央にリセット
- ラインにフォーカスしてキーボード操作も可能

## 必要環境

- VS Code **1.104.0 以上**
- Mermaid 12 系が ES2024 を前提としているため、古い VS Code では動作しません
- Webview を利用するため、VS Code Desktop / Remote 環境で利用します

## 使い方

1. 拡張をインストールすると、`.md` / `.markdown` / `.mdown` / `.mkd` を既定でこのエディタが開きます。
2. 初期状態では、ラインの上がプレビュー、下がソースです。
3. 中央のラインをドラッグするか、**Shift を押しながらホイールを回す**と境界が上下します。
   - このとき文書自体はスクロールしません。
4. ラインを**ダブルクリック**すると、プレビューとソースの上下が入れ替わります。
5. ホイールで文書をスクロールすると、プレビューとソースがだいたい同じ位置を表示します。
6. ツールバーの **Outline** で左のアウトラインパネルを開閉できます。見出しをクリックすると、プレビューとソースがその見出しの位置へ移動します。
   - ソースのカーソルも見出し行の先頭へ移動します。
   - スクロールに合わせて、現在読んでいる見出しがハイライトされます。
7. **`Ctrl+F`**（macOS は `Cmd+F`）またはツールバーの **Find** で文書内検索を開きます。`Ctrl+H` で置換欄を表示します。`Enter` / `Shift+Enter` で次／前の一致へ移動し、`Escape` で閉じます。
8. 右クリック → **Reopen With...** から「Text Editor」を選べば、VS Code 標準のテキストエディタで開けます。

### コマンド

- `Markdown Slider: Markdown Slider で開く`
- `Markdown Slider: Markdown Slider で横に開く`

### ラインのキーボード操作

ラインに Tab でフォーカスした状態で:

| キー | 動作 |
| --- | --- |
| `↑` / `↓`（`←` / `→` も可） | 2% ずつ移動 |
| `Shift` + `↑` / `↓` | 10% ずつ移動 |
| `Home` / `End` | 0% / 100% |
| `Enter` / `Space` | 50 / 50 に戻す |

上下の入れ替えは、ラインのダブルクリックで行います。

### 文書内検索・置換のキーボード操作

| キー | 動作 |
| --- | --- |
| `Ctrl+F` / `Cmd+F` | 検索バーを開く |
| `Ctrl+H` / `Cmd+H` | 検索バーを開いて置換欄を表示 |
| `Enter` / `F3` | 次の一致へ |
| `Shift+Enter` / `Shift+F3` | 前の一致へ |
| `Ctrl+G` / `Cmd+G` | 次の一致へ |
| `Ctrl+Shift+1` | 現在の一致を置換 |
| `Ctrl+Alt+Enter` | すべて置換 |
| `Alt+C` | 大文字・小文字を区別 |
| `Alt+W` | 単語単位で検索 |
| `Alt+R` | 正規表現を使用 |
| `Alt+P` | 大文字・小文字を保持 |
| `Escape` | 検索バーを閉じる |

## 対応 Markdown

| 機能 | 対応 | 備考 |
|---|---|---|
| 見出し・段落・強調・リスト・引用 | ✅ | CommonMark |
| 表・タスクリスト・打ち消し線・自動リンク | ✅ | GFM |
| 脚注 | ✅ | `[^1]` |
| GitHub Alerts | ✅ | `> [!NOTE]` など |
| 絵文字ショートコード | ✅ | `:smile:` |
| 数式 | ✅ | KaTeX。`$...$` / `$$...$$` |
| Mermaid | ✅ | `mermaid` フェンス |
| コードのシンタックスハイライト | ✅ | highlight.js common（37言語） |
| 生 HTML | ✅ | DOMPurify でサニタイズ |
| 見出しアンカー・同一ファイル内リンク | ✅ | |
| 見出しアウトライン | ✅ | 左パネル。クリックでジャンプ、現在位置をハイライト |
| 相対パス画像・相対リンク | ✅ | |
| GeoJSON / TopoJSON / STL | ⛔ | 今回は対象外 |
| GitHub の Issue / PR 参照・メンション | — | GitHub 上でのみ有効 |

## 設定

| 設定 | 既定値 | 説明 |
|---|---|---|
| `markdownSlider.defaultSplit` | `50` | 初回オープン時の境界ラインの位置（画面上端から %）。`0`〜`100`。 |
| `markdownSlider.syncScroll` | `true` | プレビューとソースのスクロール位置を同期する。 |

ライン位置と上下の役割はエディタごとに保存され、次回このタブを復元したときに再利用されます。

プレビューのフォントは VS Code の `editor.fontFamily` / `editor.fontSize` / `editor.fontWeight` に追従します。

## 標準の Markdown エディタに戻す

この拡張は `*.md` の既定エディタになります。ワークスペース設定で戻せます:

```json
{
  "workbench.editorAssociations": {
    "*.md": "default"
  }
}
```

一時的に戻す場合は、エディタ右上の **Reopen With...** から「Text Editor」を選択してください。再度この拡張で開くときは、ファイルを右クリック → **Open with Markdown Slider** です。

## インストール / パッケージング

開発中に試す場合:

```bash
cd vscode_markdown
code --extensionDevelopmentPath="$PWD"
```

VSIX を作る場合:

```bash
npx @vscode/vsce package --out markdown-slider.vsix
code --install-extension markdown-slider.vsix
```

このリポジトリを VS Code で開いて `F5` を押しても Extension Development Host が起動します（`.vscode/launch.json` 済み）。

GitHub Actions の **Build VSIX** を手動実行すると、ビルドされた VSIX を artifact から取得できます。push / pull request では自動実行されません。

## 仕組み

- `CustomTextEditorProvider` で Markdown ファイルを Webview として開きます。
- Webview 側は CodeMirror 5（GFM モード）で編集し、markdown-it でプレビューを描画します。
- Webview からは編集後の全文を送り、拡張ホスト側で **共通接頭辞・接尾辞を除いた最小の `WorkspaceEdit`** に変換して `TextDocument` に適用します。
- プレビューとソースは同じサイズで重ねて表示し、CSS `clip-path: inset(...)` でラインより上／下だけを表示しています。
  - `--split` は「ラインの位置」と「クリップ範囲」の両方に使われ、レイアウトの高さは変えません。
  - そのためラインを動かしてもスクロール位置は固定です。
- ラインのドラッグは Pointer Events、Shift + スクロールはキャプチャフェーズの `wheel` イベントで処理します。
- 上下の入れ替えは `#split.swapped` クラスでクリップの向きを反転させるだけです。
- スクロール同期は、Markdown の各ブロックに `data-line`（元ファイルの行番号）を付け、**境界ライン上の行**と対応するプレビュー要素を対応付ける方式です。
  - 表の行やリスト項目など入れ子になった要素は、最も内側の要素を優先します。
  - 画像・Web フォント・Mermaid の描画で高さが変わったときは、現在の行を保って再同期します。
  - 文書の先頭・末尾では、ライン基準より端の表示を優先します。
- Mermaid は `mermaid` フェンスがある場合だけ `mermaid.min.js` を遅延読み込みします。
- 数式は KaTeX、コードは highlight.js、生 HTML は DOMPurify を使用します。
- プレビューの左パディングは、行番号ガターの幅と CodeMirror の行パディングから計算します。

## ファイル構成

```text
src/
  extension.js         コマンド登録・カスタムエディタ登録
  editorProvider.js    Webview の生成、Document との同期、リンク処理
  textEdit.js          最小差分の計算
media/
  main.js              スライダー、プレビュー、アウトライン、検索、Mermaid、数式、同期
  find.js              文書内検索の一致位置計算
  i18n.js              UI 文言の翻訳
  style.css            テーマ追従の UI / Markdown プレビュー
  vendor/              CodeMirror / markdown-it / Mermaid / KaTeX など
docs/
  images/demo.gif      デモ
  samples/             動作確認用サンプル
test/
  textEdit.test.js     最小差分の単体テスト
  find.test.js         検索一致位置の単体テスト
  i18n.test.js         翻訳の単体テスト
package.nls.ja.json    日本語のマニフェスト文字列
package.nls.json       英語のマニフェスト文字列（日本語以外のフォールバック）
README.md              日本語のドキュメント（既定）
README.en.md           英語のドキュメント
```

## 開発

```bash
npm test
```

依存パッケージはありません（テストは Node.js の標準モジュールのみ使用）。Webview のベンダーライブラリは `media/vendor/` に固定バージョンを同梱しているため、`npm install` は不要です。

動作確認用のサンプルは `docs/samples/demo.md` にあります。

## 制限事項

- スクロール同期は境界ライン基準の近似です。画像のようにソース1行に対して高さが大きく異なる要素では、その行を通過する間の移動量が大きくなります。
- アウトラインは Markdown の見出し（`#`）のみを対象にします。生 HTML の `<h1>` などは表示されません。
- 見出しの大きさや段落の余白、行の折り返し位置はソースとプレビューで異なるため、文字位置は完全には一致しません。
- ラインは画面位置で文書をクリップするため、ブロックの途中で切れることがあります。
- Mermaid の初回描画には時間がかかることがあります。複雑な図が多い場合は描画が重くなる可能性があります。
- 生 HTML は DOMPurify でサニタイズされるため、一部のタグ・属性・スタイルは削除されます。
- Mermaid 12 系のため、VS Code 1.104 未満では動作しません。
- GeoJSON / TopoJSON / STL の図には対応していません。
- Marketplace の README 画像は GitHub の raw URL を参照しています。リポジトリ名や既定ブランチを変更した場合は URL の更新が必要です。

## サードパーティ

同梱ライブラリとライセンスは `THIRD_PARTY_NOTICES.md` および `media/vendor/LICENSE-*` を参照してください。

- CodeMirror 5.65.16 — MIT
- markdown-it 14.1.0 — MIT
- Mermaid 12.2.0 — MIT（ELK を同梱。ELK は EPL-2.0）
- KaTeX 0.19.1 — MIT
- highlight.js 11.12.0 — BSD-3-Clause
- markdown-it-footnote 4.0.0 — MIT
- markdown-it-emoji 3.1.0 — MIT
- markdown-it-texmath 1.0.0 — MIT
- DOMPurify 3.5.0 — Apache-2.0
