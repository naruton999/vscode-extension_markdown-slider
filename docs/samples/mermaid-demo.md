# Markdown Slider 動作確認サンプル

スライダーでプレビューとソースを切り替えながら確認するためのサンプルです。

## 1. GFM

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

## 2. Mermaid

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

## 3. 数式

インライン数式: $E = mc^2$

ブロック数式:

$$
\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}
$$

## 4. 脚注

Markdown Slider は VS Code のカスタムエディタです[^1]。

[^1]: `CustomTextEditorProvider` を利用しています。

## 5. コードブロック

```python
def greet(name: str) -> str:
    return f"Hello, {name}!"
```

```javascript
const split = 50;
console.log(`split: ${split}%`);
```

## 6. 生 HTML

<details>
<summary>クリックで展開</summary>

- **太字**
- `インラインコード`
- <kbd>Ctrl</kbd> + <kbd>S</kbd> で保存

</details>

## 7. 絵文字

:smile: :rocket: :+1:

## 8. 引用とリスト

> 引用です。
> 複数行の引用も表示できます。

1. 一つ目
2. 二つ目
   - ネストしたリスト
3. 三つ目

## 9. リンク

- [VS Code](https://code.visualstudio.com/)
- [Mermaid の図へ](#2-mermaid)
