# ReadmeZoom launch materials

## Assets and links

- English [editor](https://suzhiboy.github.io/readmezoom/?lang=en) and [screen recording](https://suzhiboy.github.io/readmezoom/launch/walkthrough-en.mp4)
- 中文[编辑器](https://suzhiboy.github.io/readmezoom/?lang=zh)和[实操视频](https://suzhiboy.github.io/readmezoom/launch/walkthrough-zh.mp4)
- [Share image](https://suzhiboy.github.io/readmezoom/share-card.png), [repository](https://github.com/suzhiboy/readmezoom), and [export measurements](benchmark.md)
- [Terminal example](https://suzhiboy.github.io/readmezoom/?example=terminal&lang=en) and [竖屏示例](https://suzhiboy.github.io/readmezoom/?example=mobile&lang=zh)
- [MP4 tour exported by the editor](https://suzhiboy.github.io/readmezoom/launch/tour-example.mp4)
- Editable two-screen walkthrough and its exports. [Open the editor](https://suzhiboy.github.io/readmezoom/?example=walkthrough&lang=en) · [SVG](https://suzhiboy.github.io/readmezoom/launch/two-screenshot-tour.svg) · [GIF](https://suzhiboy.github.io/readmezoom/launch/two-screenshot-tour.gif) · [Static PNG](https://suzhiboy.github.io/readmezoom/launch/two-screenshot-tour.png)

Both videos show the actual editor from screenshot paste through download and Markdown copy. The videos include short on-screen directions and have no audio. To regenerate them, start a production preview on port 4174, then run `node scripts/record-launch-media.mjs` with Chromium installed for Playwright and FFmpeg and FFprobe on PATH.

To regenerate the GIF, open the English two-screen walkthrough, choose GIF in Export, and enter `two-screenshot-tour` as the filename.

## For the person posting

1. Try the editor with a screenshot of your own project. Record what you were trying to show and which step, if any, took longer than expected.
2. Write the post yourself from that experience. Include the live editor and an example readers can open immediately.
3. Ask for concrete usage feedback, such as where a reader got stuck or whether the output fit their README.

Show HN asks that people post work they personally contributed to and can discuss. Hacker News asks people to write and submit their own posts and prohibits automated posting. V2EX asks people to keep AI-generated content off the site. Share your own observations at [Show HN](https://news.ycombinator.com/showhn.html) or [V2EX 的分享创造](https://www.v2ex.com/go/create) where applicable. [HN guidelines](https://news.ycombinator.com/newsguidelines.html) · [V2EX rules](https://www.v2ex.com/about)

## Verified facts

- The editor accepts PNG, JPEG, and WebP. Users can open it without an account, and screenshot processing stays on their device.
- Users can export SVG, GIF, or PNG, copy README markup, and optionally select a static PNG fallback for reduced motion. Browsers with H.264 encoding can also export a silent MP4 for sharing.
- A tour can contain up to four screenshots, each with independent focus points. Animated exports include the transitions. PNG shows the first screenshot.
- The default SVG was 68.1% smaller than the app's default GIF at the median across ten screenshots. The two formats use different resolutions and encoding. [Benchmark method and measurements](benchmark.md)
- The recorded workflow is a scripted product demonstration. A first-time user's completion time still needs to be measured.

## First-use check

Ask 3–5 maintainers who have never used ReadmeZoom to bring a screenshot from a project they maintain. Share the editor and feedback links. Give them the task below and let them explore before offering help. The export dialog links to the first-use form after a download or an export error. Share the direct form link up front so people can report earlier problems.

> Use a screenshot from your project to make a tour that highlights three details. With the screenshot ready, start the timer when you open the editor and stop it when your first export downloads. Try adding the export to your GitHub README and check that it displays. Tell us what took the most effort, even if you stopped before downloading. If you published the tour publicly, you can include the README link.

[English editor](https://suzhiboy.github.io/readmezoom/?lang=en) · [First-use feedback](https://github.com/suzhiboy/readmezoom/issues/new?template=first-use.yml)

> 用自己项目的一张截图做个导览，标出三个想展示的细节。准备好截图后，从打开编辑器开始计时，到第一次下载导出文件为止。试着把导览放进 GitHub README，看看能不能正常显示。告诉我们哪一步最费力，即使没能完成下载也欢迎反馈。如果已经公开发布导览，可以附上 README 链接。

[中文编辑器](https://suzhiboy.github.io/readmezoom/?lang=zh) · [首次试用反馈](https://github.com/suzhiboy/readmezoom/issues/new?template=first-use-zh.yml)

Record the furthest step reached, elapsed time to first download if known, and the first place each maintainer hesitated. Leave the outcome unknown when the maintainer did not report it. Verify any shared public README by opening it and checking that it displays the tour before counting it. People who want their tour featured can use the [public showcase form](https://github.com/suzhiboy/readmezoom/issues/new?template=showcase.yml).

## What to record

- Save the date, URL, and audience of each published post. GitHub traffic and referrers have a rolling 14-day window, so retain weekly snapshots. [GitHub Traffic documentation](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/viewing-traffic-to-a-repository)
- Count distinct third-party public READMEs only when the published README includes a ReadmeZoom tour. Keep contributor examples separate from these adoption numbers.
- Review the 200-Star and 20 adopted-README targets after 30 days. Review cumulative milestones of 400, 650, and 1,000 Stars at days 45, 60, and 90.

To capture the GitHub snapshot, run `node scripts/record-launch-metrics.mjs` with `GH_TOKEN` or `GITHUB_TOKEN` set to a token that can read repository traffic. The command saves stars, forks, daily views and clones, and top referrers in a timestamped `.launch-metrics/` file that Git ignores. Overlapping 14-day snapshots describe the same visits on overlapping dates. Review daily counts for trends and keep verified README adoptions in a separate record. [GitHub Traffic API](https://docs.github.com/en/rest/metrics/traffic)

## Baseline

On December 7, 2026 (Asia/Shanghai), GitHub reported 0 stars, 0 forks, 0 unique repository visitors, and 0 unique cloners. ReadmeZoom v1.3.0 was available. No third-party README adoption had been verified. GitHub's traffic figures cover repository activity and exclude editor visits.

## Published posts

- December 7, 2026 at 15:27 (Asia/Shanghai). First English launch post for open-source maintainers in DEV Community's `#showdev` feed. The post links to the editable walkthrough, its GIF and SVG exports, and the first-use feedback form. [DEV launch post](https://dev.to/suzhiboy/readmezoom-turns-screenshots-into-animated-github-readme-tours-4gg4)

## Directory submissions

- December 7, 2026 (Asia/Shanghai). Proposed one ReadmeZoom entry in Awesome README Tools for developers looking for README utilities. The pull request includes the source repository and a live example for reviewers. [Submission #60](https://github.com/dhyeythumar/awesome-readme-tools/pull/60)
