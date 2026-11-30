# Bundled webview libraries

These files are vendored so the extension can run without a bundler or any
`node_modules` at runtime. Do not edit them by hand; replace them as a group
when updating.

| File | Package | Version |
| --- | --- | --- |
| `codemirror.js`, `codemirror.css` | `codemirror` | 5.65.16 |
| `markdown.js`, `gfm.js`, `meta.js`, `xml.js`, `javascript.js`, `css.js` | `codemirror` | 5.65.16 |
| `overlay.js`, `continuelist.js`, `closebrackets.js`, `matchbrackets.js`, `active-line.js` | `codemirror` | 5.65.16 |
| `markdown-it.min.js` | `markdown-it` | 14.1.0 |
| `mermaid.min.js` | `mermaid` | 12.2.0 |
| `katex.min.js`, `katex.min.css`, `fonts/*.woff2` | `katex` | 0.19.1 |
| `highlightjs/highlight.min.js` | `@highlightjs/cdn-assets` | 11.12.0 |
| `highlightjs/styles/github*.min.css` | `@highlightjs/cdn-assets` | 11.12.0 |
| `markdown-it-footnote.min.js` | `markdown-it-footnote` | 4.0.0 |
| `markdown-it-emoji.min.js` | `markdown-it-emoji` | 3.1.0 |
| `markdown-it-texmath.js` | `markdown-it-texmath` | 1.0.0 |
| `purify.min.js` | `dompurify` | 3.5.0 |

Source tarballs:

- https://registry.npmjs.org/codemirror/-/codemirror-5.65.16.tgz
- https://registry.npmjs.org/markdown-it/-/markdown-it-14.1.0.tgz

The full license texts are in the `LICENSE-*` files and subdirectories.

Mermaid is loaded lazily by `media/main.js` only when a `mermaid` fenced block exists.
The single-file Mermaid build bundles ELK; see `LICENSE-elkjs` (EPL-2.0).

To update CodeMirror, copy the same files from the new package version and keep
the script order in `src/editorProvider.js`:

1. `codemirror.js`
2. `xml.js`, `meta.js`, `javascript.js`, `css.js`
3. `markdown.js`
4. `overlay.js`, `gfm.js`
5. editor addons
6. `markdown-it.min.js`
7. `main.js`
