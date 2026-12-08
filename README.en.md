# Markdown Slider

**English** | [日本語](README.md)

A VS Code extension that shows the same Markdown document in a single view: the area above a horizontal line is the rendered preview, and the area below is the Markdown source.

Instead of placing two panes side by side, the preview and source versions of the document are overlaid and clipped by the line. Moving the line changes which representation is visible without changing the document's scroll position.

## Demo

![Demo of moving the slider up and down](./docs/images/demo.gif)

## Features

- One view where the area above the line is the preview and the area below is the editor (Markdown source)
- Drag the line to move the preview/source boundary
  - The document's scroll position stays the same; only the clipped range changes
- Move the line with **Shift + scroll**
- Scrolling keeps the preview and source moving together
  - Synchronized by the line at the boundary
  - Keeps the position at the line aligned even for elements with different heights, such as tables, Mermaid diagrams, and images
  - At the start and end of the document, prefers showing the edge content over strict line alignment
  - The line stays fixed on screen
- **Double-click the line to swap the top and bottom views**
  - Source on top / preview on the bottom is also supported
  - The line position is unchanged
- Live preview that follows your typing
- **Mermaid 12.2.0** support
  - Loaded lazily only when a Mermaid block exists
  - Follows VS Code dark / light themes
- Math rendering with **KaTeX**
- **GFM** tables, task lists, strikethrough, and autolinks
- **Footnotes, GitHub Alerts, and emoji shortcodes**
- Syntax highlighting with **highlight.js**
- Sanitized raw HTML support with **DOMPurify**
  - `<details>`, `<summary>`, `<kbd>`, `<sub>`, `<sup>`, and more
- The preview and editor use the same font, size, and line height
- The preview's text start position is aligned with the editor, accounting for the line-number gutter
- Heading anchors, relative-path images, and relative links
- **Heading outline** in the left panel; click a heading to jump to it
  - The current heading is highlighted as you scroll
  - Toggle with `Outline` in the toolbar (visibility is remembered per editor)
- **In-document find and replace** (`Ctrl+F` / `Ctrl+H`; `Cmd+F` / `Cmd+H` on macOS)
  - Highlights matches in both the source and the preview
  - Replace one or replace all
  - `Aa` (match case), `ab` (whole word), `.*` (regular expression), `AB` (preserve case)
  - Regex replacements support `$1`, `$2`, `$&`, `$<name>`, and `$$`
  - Move between matches with `Enter` / `Shift+Enter`, `F3` / `Shift+F3`, or the arrow buttons
  - Results update automatically while you edit
- Line position and top/bottom roles are remembered per editor
- `50 / 50` button to center the line
- Keyboard control when the line is focused

## Requirements

- VS Code **1.104.0 or later**
- Mermaid 12 requires ES2024, so older VS Code versions are not supported
- Uses Webviews, so it is intended for VS Code Desktop / Remote environments

## Usage

1. After installing the extension, `.md` / `.markdown` / `.mdown` / `.mkd` files open in this editor by default.
2. Initially, the area above the line is the preview and the area below is the source.
3. Drag the line, or **hold Shift and scroll the wheel**, to move the boundary up and down.
   - The document itself does not scroll during this operation.
4. **Double-click the line** to swap the preview and source.
5. Scroll the document with the wheel to keep the preview and source at roughly the same position.
6. Use **Outline** in the toolbar to show or hide the left outline panel. Clicking a heading moves the preview and source to that heading.
   - The source cursor also moves to the beginning of the heading line.
   - The heading you are currently reading is highlighted as you scroll.
7. Open in-document find with **`Ctrl+F`** (`Cmd+F` on macOS) or **Find** in the toolbar. Press `Ctrl+H` to show the replace row. Move to the next/previous match with `Enter` / `Shift+Enter`, and close with `Escape`.
8. To use the standard text editor instead, right-click → **Reopen With...** → **Text Editor**.

### Commands

- `Markdown Slider: Open with Markdown Slider`
- `Markdown Slider: Open with Markdown Slider to the Side`

### Line keyboard controls

When the line is focused with Tab:

| Key | Action |
| --- | --- |
| `↑` / `↓` (`←` / `→` also work) | Move by 2% |
| `Shift` + `↑` / `↓` | Move by 10% |
| `Home` / `End` | 0% / 100% |
| `Enter` / `Space` | Reset to 50 / 50 |

Swap the top and bottom views by double-clicking the line.

### Find and replace keyboard controls

| Key | Action |
| --- | --- |
| `Ctrl+F` / `Cmd+F` | Open the find bar |
| `Ctrl+H` / `Cmd+H` | Open the find bar with the replace row |
| `Enter` / `F3` | Next match |
| `Shift+Enter` / `Shift+F3` | Previous match |
| `Ctrl+G` / `Cmd+G` | Next match |
| `Ctrl+Shift+1` | Replace the current match |
| `Ctrl+Alt+Enter` | Replace all |
| `Alt+C` | Match case |
| `Alt+W` | Match whole word |
| `Alt+R` | Use regular expression |
| `Alt+P` | Preserve case |
| `Escape` | Close the find bar |

## Supported Markdown

| Feature | Supported | Notes |
|---|---|---|
| Headings, paragraphs, emphasis, lists, blockquotes | ✅ | CommonMark |
| Tables, task lists, strikethrough, autolinks | ✅ | GFM |
| Footnotes | ✅ | `[^1]` |
| GitHub Alerts | ✅ | `> [!NOTE]`, etc. |
| Emoji shortcodes | ✅ | `:smile:` |
| Math | ✅ | KaTeX. `$...$` / `$$...$$` |
| Mermaid | ✅ | `mermaid` fences |
| Code syntax highlighting | ✅ | highlight.js common (37 languages) |
| Raw HTML | ✅ | Sanitized with DOMPurify |
| Heading anchors and same-file links | ✅ | |
| Heading outline | ✅ | Left panel. Click to jump, current position highlighted |
| Relative-path images and relative links | ✅ | |
| GeoJSON / TopoJSON / STL | ⛔ | Not supported |
| GitHub issue/PR references and mentions | — | Only work on GitHub |

## Settings

| Setting | Default | Description |
|---|---|---|
| `markdownSlider.defaultSplit` | `50` | Initial boundary-line position as a percentage from the top of the editor. `0`–`100`. |
| `markdownSlider.syncScroll` | `true` | Synchronize the preview and source scroll positions. |

Line position and top/bottom roles are saved per editor and reused when the tab is restored.

The preview follows VS Code's `editor.fontFamily` / `editor.fontSize` / `editor.fontWeight`.

## Returning to the standard Markdown editor

This extension becomes the default editor for `*.md`. You can switch back in workspace settings:

```json
{
  "workbench.editorAssociations": {
    "*.md": "default"
  }
}
```

To switch back temporarily, choose **Text Editor** from **Reopen With...** in the editor title. To reopen with this extension, right-click the file → **Open with Markdown Slider**.

## Install / packaging

To try during development:

```bash
cd vscode_markdown
code --extensionDevelopmentPath="$PWD"
```

To create a VSIX:

```bash
npx @vscode/vsce package --out markdown-slider.vsix
code --install-extension markdown-slider.vsix
```

Opening this repository in VS Code and pressing `F5` also starts the Extension Development Host (`.vscode/launch.json` is included).

Running the **Build VSIX** GitHub Actions workflow manually produces a VSIX artifact. It does not run automatically on push or pull request.

## How it works

- Markdown files are opened as Webviews through `CustomTextEditorProvider`.
- The Webview edits with CodeMirror 5 (GFM mode) and renders the preview with markdown-it.
- The Webview sends the full edited text, and the extension host converts it into the **smallest `WorkspaceEdit` after removing the common prefix and suffix**, then applies it to the `TextDocument`.
- The preview and source are overlaid at the same size and clipped above/below the line with CSS `clip-path: inset(...)`.
  - `--split` is used both for the line position and the clip range, without changing the layout height.
  - Therefore moving the line does not change the scroll position.
- Line dragging uses Pointer Events, and Shift + scroll is handled by a capture-phase `wheel` event.
- Swapping the top and bottom views simply flips the clip direction with the `#split.swapped` class.
- Scroll synchronization adds `data-line` (the original file line number) to each Markdown block and maps **the line at the boundary** to the corresponding preview element.
  - For nested elements such as table rows and list items, the innermost element is preferred.
  - When images, web fonts, or Mermaid rendering change heights, it re-synchronizes while preserving the current line.
  - At the start and end of the document, showing the edge takes priority over line-based alignment.
- Mermaid lazily loads `mermaid.min.js` only when a `mermaid` fence exists.
- Math uses KaTeX, code uses highlight.js, and raw HTML uses DOMPurify.
- The preview's left padding is calculated from the line-number gutter width and CodeMirror's line padding.

## Project structure

```text
src/
  extension.js         Command registration and custom editor registration
  editorProvider.js    Webview creation, document synchronization, link handling
  textEdit.js          Minimal diff calculation
media/
  main.js              Slider, preview, outline, find, Mermaid, math, synchronization
  find.js              Find match position calculation
  i18n.js              UI string translations
  style.css            Theme-aware UI / Markdown preview
  vendor/              CodeMirror / markdown-it / Mermaid / KaTeX, etc.
docs/
  images/demo.gif      Demo
  samples/             Sample files for manual testing
test/
  textEdit.test.js     Unit tests for the minimal diff
  find.test.js         Unit tests for find match positions
  i18n.test.js         Unit tests for translations
package.nls.ja.json    Japanese manifest strings
package.nls.json       English manifest strings (fallback for non-Japanese)
README.md              Japanese documentation (default)
README.en.md           English documentation
```

## Development

```bash
npm test
```

There are no dependencies (tests use only Node.js standard modules). Webview vendor libraries are bundled at fixed versions in `media/vendor/`, so `npm install` is not required.

A sample file for manual testing is available at `docs/samples/demo.md`.

## Limitations

- Scroll synchronization is an approximation based on the boundary line. For elements whose height differs greatly from a single source line, such as images, movement through that line can be large.
- The outline only covers Markdown headings (`#`). Raw HTML `<h1>` elements, etc. are not shown.
- Heading sizes, paragraph margins, and line wrapping differ between the source and preview, so text positions do not match exactly.
- Because the line clips the document at a screen position, blocks can be cut mid-way.
- The initial Mermaid render can take time. Many complex diagrams may make rendering slow.
- Raw HTML is sanitized with DOMPurify, so some tags, attributes, and styles are removed.
- Mermaid 12 requires VS Code 1.104 or later.
- GeoJSON / TopoJSON / STL diagrams are not supported.
- Marketplace README images reference GitHub raw URLs. If the repository name or default branch changes, the URLs must be updated.

## Third party

See `THIRD_PARTY_NOTICES.md` and `media/vendor/LICENSE-*` for bundled libraries and licenses.

- CodeMirror 5.65.16 — MIT
- markdown-it 14.1.0 — MIT
- Mermaid 12.2.0 — MIT (bundles ELK; ELK is EPL-2.0)
- KaTeX 0.19.1 — MIT
- highlight.js 11.12.0 — BSD-3-Clause
- markdown-it-footnote 4.0.0 — MIT
- markdown-it-emoji 3.1.0 — MIT
- markdown-it-texmath 1.0.0 — MIT
- DOMPurify 3.5.0 — Apache-2.0
