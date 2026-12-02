# Pattern textures

Add the decorative curtain textures here using the file names configured in
`src/data/patterns.js` (for example `dotted-sage.jpg`, `ombre-blue-denim.jpg`).

- A file that exists here is used automatically; the page reloads in dev.
- A pattern whose file is missing uses its generated temporary texture.
- Recommended: square, seamlessly tileable, 1024-2048 px, JPG or WebP.
  Ombre and Block patterns are full-panel images (not tiled): use the
  curtain's aspect ratio, about 1024 x 1100 px.
- Repeat, rotation and offset are set per pattern in `src/data/patterns.js`.
