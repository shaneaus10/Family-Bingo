# How the drawings were made

Kept for reference so new built-in drawings can match. The app doesn't use this folder.

- `custom.cjs`: original drawings as 100 x 100 SVG fragments. Black stays ink, greys become hatching, white knocks out.
- `borrowed.cjs`: which open-source silhouettes were used (needs `@iconify-json/game-icons` and `@iconify-json/fluent-emoji-high-contrast`).
- `engrave.py`: the pen-and-ink filter. Render an SVG at 640 x 640 with transparency, then use `draw()` for custom drawings or `engrave()` for flat silhouettes, and save as WebP into `public/icons/`.

To add a square, put the drawing in `public/icons/<id>.webp` and add a row to `src/data/items.ts`.
