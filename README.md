# Markdown Slider

Markdown の同じ文書を 1 つの画面で表示し、画面を横切る 1 本のラインより上をプレビュー、下を Markdown ソースとして表示する VS Code 拡張です。

2 つのペインを並べるのではなく、同じ文書のプレビュー版とソース版を重ね、ラインでクリップしています。ラインを動かすと、文書のスクロール位置は変えずに、見えている範囲だけが切り替わります。

## デモ

![スライダーを上下に動かすデモ](https://raw.githubusercontent.com/naruton999/vscode-extension_markdown-slider/main/docs/images/demo.gif)

## 特徴

- 1 つの画面で、ラインの上はプレビュー、下はエディタ（Markdown ソース）として表示
- 中央のラインをドラッグして、プレビューとソースの境界を移動
  - 文書のスクロール位置は変わらず、クリップ範囲だけが変わります
- **Shift + スクロール**でラインを移動
- スクロールするとプレビューとソースが一緒に動く
  - ソース行とプレビュー要素の対応による近似同期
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
6. 右クリック → **Reopen With...** から「Text Editor」を選べば、VS Code 標準のテキストエディタで開けます。

### コマンド

- `Markdown Slider: Open with Markdown Slider`
- `Markdown Slider: Open with Markdown Slider to the Side`

### ラインのキーボード操作

ラインに Tab でフォーカスした状態で:

| キー | 動作 |
| --- | --- |
| `↑` / `↓`（`←` / `→` も可） | 2% ずつ移動 |
| `Shift` + `↑` / `↓` | 10% ずつ移動 |
| `Home` / `End` | 0% / 100% |
| `Enter` / `Space` | 50 / 50 に戻す |

上下の入れ替えは、ラインのダブルクリックで行います。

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
npx @vscode/vsce package
code --install-extension markdown-slider-0.1.0.vsix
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
- スクロール同期は、Markdown の各ブロックに `data-line`（元ファイルの行番号）を付け、上端に見えている行と対応するプレビュー要素を対応付ける方式です。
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
  main.js              スライダー、プレビュー、Mermaid、数式、同期
  style.css            テーマ追従の UI / Markdown プレビュー
  vendor/              CodeMirror / markdown-it / Mermaid / KaTeX など
docs/
  images/demo.gif      デモ
  samples/             動作確認用サンプル
test/
  textEdit.test.js     最小差分の単体テスト
```

## 開発

```bash
npm test
```

依存パッケージはありません（テストは Node.js の標準モジュールのみ使用）。Webview のベンダーライブラリは `media/vendor/` に固定バージョンを同梱しているため、`npm install` は不要です。

動作確認用のサンプルは `docs/samples/mermaid-demo.md` にあります。

## 制限事項

- スクロール同期はブロック単位の近似です。行内の折り返しや画像の読み込み状況によっては完全には一致しません。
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
