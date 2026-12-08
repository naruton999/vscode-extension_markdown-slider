# Changelog

## 0.2.1

- Added in-document search. Press `Ctrl+F` (or `Cmd+F` on macOS) to open the find bar.
- Matches are highlighted in both the source and the rendered preview, and the current match is emphasized.
- Added replace: press `Ctrl+H` (or use the chevron in the find bar) to show the replace row.
- Replace one and Replace All apply to the Markdown source and are synchronized back to the document.
- Find options match the standard VS Code find widget: match case, whole word, regular expressions, and preserve case.
- Regular-expression replacements support `$1`, `$2`, `$&`, `$<name>`, and `$$`.
- Use `Enter` / `Shift+Enter`, `F3` / `Shift+F3`, or the arrow buttons to move between matches; `Escape` closes the find bar.
- The search results stay up to date while the document is edited.
- Added English and Japanese documentation (`README.md` is Japanese, `README.en.md` is English).
- Localized the extension description, commands, settings, toolbar, find/replace bar, outline, and runtime messages.
- Japanese is the default UI language; other VS Code display languages use English.

## 0.2.0

- Added a heading outline panel on the left side of the editor.
- Outline entries are links; clicking one scrolls the preview and source to the heading and moves the source cursor to its line.
- The current heading is highlighted while scrolling.
- The outline can be toggled from the toolbar, and its visibility is remembered per editor.
- Scroll synchronization now aligns the source and preview at the divider line instead of each pane's hidden top edge, so tables, Mermaid diagrams and images stay aligned where the two views meet.
- Nested source anchors (table rows, list items) and non-uniform block heights are handled without the preview jumping backwards.
- The preview is re-anchored after images, fonts and Mermaid diagrams change the layout.
- The very start and end of the document stay visible when scrolling to either edge.
- Mermaid initialization now accepts both the direct API and module-namespace exports, so diagrams render when `window.mermaid` is not the API object itself.

## 0.1.0

- Initial release.
- Markdown source and live preview overlaid in a single custom editor.
- A horizontal preview/source line clips the two representations of the same document; moving the line does not scroll the document.
- Draggable line and Shift + Scroll line movement.
- Double-click the line swaps the preview and source sides without moving the line.
- Keyboard control for the line, `50 / 50` button to center it.
- Theme-aware CodeMirror editor and markdown-it preview.
- Content-aware scroll synchronization using source-line mapping, so the editor and preview stay roughly aligned even with headings, images and code blocks.
- Preview uses the editor font/size/line-height and is left-aligned with the editor text after the line-number gutter.
- GFM footnotes, GitHub alerts and emoji shortcodes.
- Mermaid 12.2.0 diagrams, loaded lazily only when a `mermaid` block exists.
- KaTeX math rendering.
- highlight.js syntax highlighting in the preview.
- Sanitized raw HTML support (DOMPurify).
- Minimum VS Code version raised to 1.104.
- Relative image and link resolution.
