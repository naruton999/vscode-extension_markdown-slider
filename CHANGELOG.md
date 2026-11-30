# Changelog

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
- Relative image and link resolution.
