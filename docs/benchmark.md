# Export size benchmark

ReadmeZoom exported the same three-focus tour from ten 1200 × 740 screenshots on December 7, 2026 (Asia/Shanghai). SVG was smaller than GIF for all ten samples. The median reduction was **68.1%**, with a range of **5.0% to 79.8%**.

The test used Chromium on Windows with the default Minimal style and the same 8.05-second timeline. It measured output bytes before HTTP compression. SVG embeds the screenshot at input resolution in this test and animates it with CSS. GIF renders each motion segment at about 12 fps with a 540-pixel image width and an indexed palette. PNG contains the static overview at 1040 pixels wide. These settings reflect the app's default exports. Resolution, color fidelity, and playback compatibility differ across formats.

## Measured bytes

Each line lists the original PNG capture, exported SVG, exported GIF, and static PNG.

- [React](https://react.dev/) — 83,707 / 250,534 / 484,784 / 114,796
- [Vite](https://vite.dev/) — 50,152 / 106,358 / 497,929 / 91,092
- [GitHub Docs](https://docs.github.com/en/get-started) — 198,954 / 375,246 / 891,758 / 284,643
- [Playwright](https://playwright.dev/) — 299,032 / 838,582 / 882,340 / 363,380
- [Go](https://go.dev/) — 74,484 / 158,210 / 781,298 / 170,207
- [Rust](https://www.rust-lang.org/) — 80,548 / 169,258 / 656,551 / 189,940
- [MDN](https://developer.mozilla.org/en-US/) — 93,521 / 190,286 / 666,511 / 178,001
- [Node.js](https://nodejs.org/en) — 224,241 / 511,718 / 1,195,758 / 343,027
- [Python](https://www.python.org/) — 83,882 / 193,674 / 549,049 / 176,878
- [TypeScript](https://www.typescriptlang.org/) — 74,918 / 157,158 / 767,925 / 160,333

## Reproduce

```sh
npm ci
npx playwright install chromium
npm run build
npm run preview -- --host 127.0.0.1 --port 4174 --strictPort
```

In another terminal, run `node scripts/benchmark.mjs`. The script visits the public sites for fresh screenshots and loads them into the local editor. Live content, rendering, and file sizes may vary.
