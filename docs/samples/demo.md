# Markdown Slider 動作確認サンプル

アウトライン、スクロール同期、GFM、Mermaid、数式などの動作を確認するためのサンプルです。

## アウトライン

### レベル 3 の見出し

#### レベル 4 の見出し

##### レベル 5 の見出し

###### レベル 6 の見出し

### **強調** と `code` と :smile: を含む見出し

### [リンク](./demo.md) を含む見出し

### 画像の alt を含む見出し ![サンプル画像](./../images/demo.gif)

### この見出しはとても長いので、アウトラインパネルの幅を超えたときに折り返さず省略記号で終わることを確認するための見出しです

### 重複

### 重複

### 重複

#### ジャンプの確認

1. アウトラインの「レベル 6 の見出し」をクリックします。
2. プレビューとソースがその見出しの位置へ移動することを確認します。
3. ソースのカーソルが見出し行の先頭にあることを確認します。
4. そのままスクロールし、現在の見出しがアウトライン上でハイライトされることを確認します。

ここはジャンプ位置を確認するための本文です。

Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.

## スクロール同期

このセクションは、表・Mermaid・コード・数式・画像・長い折り返し行を混在させて、境界ライン上の位置が合うかを確認するためのものです。

### 長い段落

Markdown Slider は、同じ文書のプレビューとソースを1画面に重ね、中央のラインでクリップして表示します。ラインを動かしても文書のスクロール位置は変わりません。スクロール同期は、このライン上の行を基準に、プレビューとソースが同じ位置を示すように調整されます。

表や Mermaid のように、ソースの行数とプレビューの高さが大きく異なる要素では、単純な比率同期だとライン上の内容がずれます。v0.2.0 では、境界ライン上の行を基準にし、表の行やリスト項目など入れ子になった要素は最も内側のアンカーを使うようにしました。

画像や Web フォント、Mermaid の SVG は、読み込みが終わった時点で高さが変わります。高さが変わった後も、現在の行を保つように再同期します。文書の先頭と末尾では、ライン基準よりも「端の内容が見切れないこと」を優先します。

### 表

| 項目 | 説明 | 高さの変化 |
| --- | --- | --- |
| 段落 | 通常のテキストブロック | 小さい |
| 表 | 行ごとにアンカーする | 中程度 |
| Mermaid | SVG に置き換わる | 大きい |
| 画像 | 読み込み後に高さが確定する | 大きい |
| コード | 行数に比例する | 中程度 |
| 数式 | KaTeX で描画する | 小さい |

| 行 | 内容 | メモ |
| --- | --- | --- |
| 1 | 1行目のセル | 表の行ごとに同期する |
| 2 | 2行目のセル | 行の高さが変わっても追従する |
| 3 | 3行目のセル | 区切り行は行の境界として扱う |
| 4 | 4行目のセル | 入れ子の table/tr で逆行しない |
| 5 | 5行目のセル | 長いセルは折り返される |
| 6 | 6行目のセル | 折り返しで高さが変わっても再計測する |
| 7 | 7行目のセル | 7行目 |
| 8 | 8行目のセル | 8行目 |
| 9 | 9行目のセル | 9行目 |
| 10 | 10行目のセル | 10行目 |

### 図の同期確認

```mermaid
graph TD
  A[Markdown source] --> B[markdown-it]
  B --> C[HTML preview]
  B --> D[data-line anchors]
  D --> E[scroll sync]
  C --> E
  E --> F[divider line]
  F --> G[preview above]
  F --> H[source below]
```

上の図のソースをスクロールして、ライン上で図の位置と `graph TD` 以下の行が対応することを確認します。

### コード

```js
function synchronize(editor, preview) {
  const line = lineAtDivider(editor);
  const target = previewTopForLine(line) - dividerHeight();
  preview.scrollTop = clamp(target, 0, previewMax());
}

function lineAtDivider(editor) {
  const y = editor.scrollTop + dividerHeight();
  return editor.lineAtHeight(y);
}
```

```text
1行目
2行目
3行目
4行目
5行目
6行目
7行目
8行目
9行目
10行目
11行目
12行目
13行目
14行目
15行目
16行目
17行目
18行目
19行目
20行目
```

### 数式

インラインの数式 $E = mc^2$ と、ディスプレイ数式を確認します。

$$
\begin{aligned}
P(\text{line}) &= \text{previewTopForLine}(\text{line}) \\
\text{scrollTop} &= P(\text{line}) - \text{divider}
\end{aligned}
$$

### 画像

画像の読み込み前後で、ライン上の位置が極端にずれないことを確認します。

![デモ画像](./../images/demo.gif)

画像の後ろにも段落を置きます。画像の高さが確定した後、次の段落がライン上で正しい位置に来ることを確認してください。

### 長い折り返し行

この行は、CodeMirror の行折り返しとプレビューの折り返しで高さが変わることを確認するための長い行です。Markdown Slider のスクロール同期は、論理行だけでなく折り返し後の高さも考慮して、境界ライン上の行を対応付けます。この文章が右端で折り返されても、下の段落との間でライン上の位置が大きくずれないことを確認してください。

折り返し後の2段落目です。上の長い行とこの段落の間でスクロールし、プレビューとソースの境界ができるだけ一致していることを確認します。

### リスト

- 項目1
- 項目2
  - 入れ子の項目2-1
  - 入れ子の項目2-2
- 項目3
  - 入れ子の項目3-1
    - さらに深い項目3-1-1
    - さらに深い項目3-1-2
  - 入れ子の項目3-2
- 項目4

## GFM

| 機能 | 状態 | 備考 |
|---|---|---|
| 表 | ✅ | GFM テーブル |
| タスクリスト | ✅ | チェックボックス表示 |
| 打ち消し線 | ✅ | ~~取り消し線~~ |
| 自動リンク | ✅ | https://code.visualstudio.com/ |

- [x] 完了したタスク
- [ ] 未完了のタスク

> [!NOTE]
> GitHub Alerts の Note です。

> [!TIP]
> ヒントを表示します。

> [!WARNING]
> 警告を表示します。

## Mermaid

### フローチャート

```mermaid
flowchart TD
  A[Markdown] --> B{表示位置}
  B -->|上| C[プレビュー]
  B -->|下| D[ソース]
  C --> E[スクロール同期]
  D --> E
  E --> F[編集を継続]
```

### シーケンス図

```mermaid
sequenceDiagram
  participant U as ユーザー
  participant S as スライダー
  participant V as VS Code
  U->>S: ラインをドラッグ
  S->>V: クリップ位置を更新
  V-->>U: プレビューとソースを切り替え
```

### 状態遷移

```mermaid
stateDiagram-v2
  [*] --> Preview
  Preview --> Source: ラインを上へ
  Source --> Preview: ラインを下へ
  Preview --> Preview: ダブルクリックで入れ替え
```

## 数式

インライン数式: $E = mc^2$

ブロック数式:

$$
\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}
$$

## 脚注

Markdown Slider は VS Code のカスタムエディタです[^1]。

[^1]: `CustomTextEditorProvider` を利用しています。

## コード

```python
def greet(name: str) -> str:
    return f"Hello, {name}!"
```

```javascript
const split = 50;
console.log(`split: ${split}%`);
```

## 生 HTML

<details>
<summary>クリックで展開</summary>

- **太字**
- `インラインコード`
- <kbd>Ctrl</kbd> + <kbd>S</kbd> で保存

</details>

## 絵文字

:smile: :rocket: :+1:

## 引用とリスト

> 引用です。
> 複数行の引用も表示できます。

1. 一つ目
2. 二つ目
   - ネストしたリスト
3. 三つ目

## リンク

- [VS Code](https://code.visualstudio.com/)
- [Mermaid の図へ](#mermaid)

## 最後の見出し

ここまでスクロールすると、アウトラインの「最後の見出し」がハイライトされます。文書の末尾では、最後の行がラインや画面の下端で見切れないことも確認してください。

最終行。
