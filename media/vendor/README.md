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

Source tarballs:

- https://registry.npmjs.org/codemirror/-/codemirror-5.65.16.tgz
- https://registry.npmjs.org/markdown-it/-/markdown-it-14.1.0.tgz

The full MIT license texts are in `LICENSE-CodeMirror` and
`LICENSE-markdown-it`.

To update CodeMirror, copy the same files from the new package version and keep
the script order in `src/editorProvider.js`:

1. `codemirror.js`
2. `xml.js`, `meta.js`, `javascript.js`, `css.js`
3. `markdown.js`
4. `overlay.js`, `gfm.js`
5. editor addons
6. `markdown-it.min.js`
7. `main.js`
