# ReadmeZoom

Turn up to four screenshots into an animated tour for your GitHub README. Mark the details you want to show, then export the tour and copy the Markdown.

[Try this demo in the editor](https://suzhiboy.github.io/readmezoom/?example=almanac&lang=en) · [Watch the walkthrough](https://suzhiboy.github.io/readmezoom/launch/walkthrough-en.mp4) · [简体中文](docs/README.zh-CN.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./docs/assets/readme-demo.png">
  <img src="./docs/assets/readme-demo.svg" alt="A tour of the Almanac example interface, highlighting the project overview, project cards, and sidebar.">
</picture>

The editor opens with this example ready to edit. Press **Play** to preview it, or click **Replace image** to start with your screenshot. It runs in your browser without an account, uploads, tracking, or a mandatory watermark.

## Try an example

- [Project dashboard](https://suzhiboy.github.io/readmezoom/) shows a tour of a wide web app.
- [Terminal command](https://suzhiboy.github.io/readmezoom/?example=terminal) takes readers through a command, its results, and the saved report.
- [Mobile app](https://suzhiboy.github.io/readmezoom/?example=mobile) shows how to highlight details in a portrait screenshot.
- [Two-screen walkthrough](https://suzhiboy.github.io/readmezoom/?example=walkthrough) starts on the dashboard and fades into a project. [View the exported SVG](https://suzhiboy.github.io/readmezoom/launch/two-screenshot-tour.svg).

Each opens in the editor with editable focus points. Use **Explore examples** to open or share any of them.

In the two-screen example, choose **New tour** to start with your own screenshot and a fresh set of focus points.

## Make your own

1. Paste, drop, or choose a PNG, JPEG, or WebP screenshot.
2. Click the parts you want to show. Set the caption, zoom, and hold time for each focus point. Press Play to check the result.
3. Download the export and paste the generated Markdown into your README. If the export goes in an `assets` folder beside `README.md`, enter `assets` in **Asset folder** to generate a link such as `![Project walkthrough](./assets/readme-demo.svg)`. Commit the README and exported file together.

To show several screens in the same tour, choose **Add screenshots** and add up to four screenshots in total. Select a thumbnail to edit its focus points. Use the arrows to set the order. The first screenshot sets the shape of the export frame, including the themed border. The other screenshots fit within that frame, and the tour fades between them. SVG, GIF, and MP4 contain the full tour. PNG shows the first screenshot as a static cover.

Use SVG for a self-contained animation, GIF to share where SVG is unsupported, or PNG for a static overview. For a video attachment, choose MP4. It makes a silent 24 fps clip on devices where the browser can encode H.264. The MP4 Markdown snippet links to the file. For an inline README animation, use SVG or GIF.

Enable the PNG fallback with SVG or GIF if you want a static image for readers who prefer reduced motion. Download both files when using this option. You can also [try an example exported as MP4](https://suzhiboy.github.io/readmezoom/launch/tour-example.mp4).

On ten public website screenshots, the default SVG export was 68% smaller than GIF at the median. [See the measurements and format settings](docs/benchmark.md).

Use **Save tour with images** to download an editable JSON file with every screenshot, its focus points, and the tour style. Open it with the folder button to pick up where you left off. Only share this file if you intend to share every image it contains. Use **Save project settings** to reuse the selected screenshot's focus points and tour style on another image.

## Run locally

Requires Node.js 22.16 or newer.

```sh
npm ci
npm run dev
```

Run `npm test` for the camera, timeline, settings, and SVG checks. Run `npm run build`, `npx playwright install chromium`, and `npm run test:e2e` to verify the production editor. Set `READMEZOOM_BROWSERS=chromium,firefox,webkit` and install those engines for wider coverage.

The static build is in `dist/`. The included GitHub Actions workflow deploys it after the repository's Pages source is set to **GitHub Actions**. Set `VITE_REPOSITORY_URL` and `VITE_PUBLIC_EDITOR_URL` when building for your own domain to enable the repository link and optional credit.

## Share a tour or report an issue

Share a public README using ReadmeZoom in a [showcase issue](https://github.com/suzhiboy/readmezoom/issues/new?template=showcase.yml). If you got stuck or timed your first tour, send [first-use feedback](https://github.com/suzhiboy/readmezoom/issues/new?template=first-use.yml). Only attach screenshots you are comfortable sharing.

[MIT license](LICENSE) · [Bundled dependency notices](public/third-party-notices.txt)
