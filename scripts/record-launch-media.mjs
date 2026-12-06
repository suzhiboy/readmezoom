import { spawnSync } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const editor = process.env.READMEZOOM_MEDIA_URL ?? 'http://127.0.0.1:4174/'
const temp = 'test-results/launch-media'
await mkdir(temp, { recursive: true })
await mkdir('public/launch', { recursive: true })

const copy = {
  en: {
    source: 'Paste a screenshot', focus: 'Click the parts you want to show',
    preview: 'Preview', previewCaption: 'Preview the camera movement',
    export: 'Export', download: 'Download', markdown: 'Copy Markdown', copied: 'Markdown copied',
    finish: 'Download the demo and copy the Markdown',
    caption: 'Caption', labels: ['Track your work', 'Plan what’s next', 'Jump to a project'],
  },
  zh: {
    source: '粘贴一张截图', focus: '点击想展示的三个位置',
    preview: '预览', previewCaption: '预览运镜',
    export: '导出', download: '下载', markdown: '复制 Markdown', copied: 'Markdown 已复制',
    finish: '下载动画并复制 Markdown',
    caption: '说明', labels: ['跟踪工作进度', '规划下一步', '跳转到项目'],
  },
}

const targets = [
  { x: 0.31, y: 0.36 },
  { x: 0.57, y: 0.68 },
  { x: 0.088, y: 0.59 },
]
const browser = await chromium.launch()
const viewport = { width: 1440, height: 810 }

async function openEditor(page, lang) {
  const url = new URL(editor)
  url.searchParams.set('lang', lang)
  await page.goto(url.href, { waitUntil: 'networkidle' })
  await page.locator('.source-frame img').waitFor()
  await page.addStyleTag({ content: `
    .workspace {padding-top:20px}
    .intro {margin-bottom:16px}
    .mat {--mat-height:clamp(310px, 44vh, 455px)}
  ` })
}

async function createShareCard() {
  const page = await browser.newPage({ viewport })
  try {
    await openEditor(page, 'en')
    const screenshot = await page.locator('.studio').screenshot()
    const mark = await readFile('public/mark.svg')
    await page.setViewportSize({ width: 1200, height: 630 })
    await page.setContent(`<!doctype html><html><meta charset="utf-8"><style>
      *{box-sizing:border-box}
      body{margin:0;width:1200px;height:630px;overflow:hidden;color:white;font-family:"Segoe UI",Arial,sans-serif;
        background:radial-gradient(ellipse at 92% 44%,#4056b0 0%,#272f62 50%,#171f3b 88%)}
      main{height:100%;display:grid;grid-template-columns:490px 1fr;align-items:center;padding:46px 0 46px 53px;gap:35px}
      .brand{display:flex;align-items:center;gap:12px;font-size:26px;font-weight:700;letter-spacing:-.7px}
      .brand img{width:42px;height:42px}
      h1{font-size:60px;letter-spacing:-3.5px;line-height:1.03;margin:34px 0 20px;max-width:470px}
      p{font-size:24px;line-height:1.35;color:#e1e7ff;margin:0;max-width:420px}
      .preview{display:block;width:580px;border-radius:13px;box-shadow:0 20px 55px #11172b77;outline:1px solid #becbfc55}
    </style><main><section>
      <div class="brand"><img alt="" src="data:image/svg+xml;base64,${mark.toString('base64')}">ReadmeZoom</div>
      <h1>Turn one screenshot into a README demo.</h1>
      <p>Pick the details, preview the zoom, and export.</p>
    </section><img class="preview" alt="ReadmeZoom editor displaying a project dashboard with three focus points" src="data:image/png;base64,${screenshot.toString('base64')}"></main></html>`)
    await page.screenshot({ path: 'public/share-card.png' })
  } finally { await page.close() }
}

async function recordWalkthrough(lang) {
  const words = copy[lang]
  const context = await browser.newContext({
    viewport, permissions: ['clipboard-read', 'clipboard-write'],
    recordVideo: { dir: temp, size: viewport },
  })
  const page = await context.newPage()
  let start
  let seconds
  try {
    await openEditor(page, lang)
    const image = await page.locator('.source-frame img').getAttribute('src')
    await page.evaluate(() => {
      const style = document.createElement('style')
      style.textContent = `
        #record-label{position:fixed;bottom:15px;left:50%;transform:translateX(-50%);z-index:999;
          background:#181f38;color:white;border:1px solid #7586b5;border-radius:10px;
          padding:9px 20px;font:650 20px "Segoe UI",sans-serif;pointer-events:none}
        #record-pointer{position:fixed;z-index:1000;width:26px;height:26px;pointer-events:none;
          border:2px solid #fff;border-radius:50%;background:#2854eb;
          transform:translate(-50%,-50%);box-shadow:0 0 0 2px #14286144;
          transition:left .26s ease,top .26s ease,scale .15s ease;display:none}
      `
      document.head.append(style)
      for (const id of ['record-label', 'record-pointer']) {
        const el = document.createElement('div')
        el.id = id
        document.body.append(el)
      }
    })
    const caption = text => page.locator('#record-label').evaluate((el, value) => { el.textContent = value }, text)
    const click = async (locator, point) => {
      const area = await locator.boundingBox()
      if (!area) throw new Error('Could not locate a walkthrough target')
      const x = area.x + area.width * (point?.x ?? 0.5)
      const y = area.y + area.height * (point?.y ?? 0.5)
      await page.locator('#record-pointer').evaluate((element, position) => {
        const cursor = element
        cursor.style.display = 'block'
        cursor.style.left = position.x + 'px'
        cursor.style.top = position.y + 'px'
      }, { x, y })
      await page.waitForTimeout(290)
      await page.mouse.click(x, y)
    }
    start = performance.now()
    await caption(words.source)
    await page.waitForTimeout(1300)
    await page.evaluate(async data => {
      const blob = await (await fetch(data)).blob()
      const transfer = new DataTransfer()
      transfer.items.add(new File([blob], 'almanac.png', { type: 'image/png' }))
      window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transfer, cancelable: true }))
    }, image)
    await page.getByTitle('almanac.png').waitFor()
    await page.waitForTimeout(650)
    await caption(words.focus)
    for (const [index, target] of targets.entries()) {
      await click(page.locator('.source-frame'), target)
      await page.getByLabel(words.caption, { exact: true }).fill(words.labels[index])
      await page.waitForTimeout(480)
    }
    await caption(words.previewCaption)
    await click(page.getByRole('button', { name: words.preview, exact: true }))
    await page.waitForTimeout(6460)
    await caption(words.finish)
    await click(page.getByRole('button', { name: words.export, exact: true }))
    await page.locator('#record-pointer').evaluate(element => { element.style.display = 'none' })
    await page.waitForTimeout(940)
    const pending = page.waitForEvent('download')
    await page.getByRole('button', { name: words.download, exact: true }).click()
    const download = await pending
    if (await download.failure()) throw new Error('Demo export failed')
    await page.getByRole('button', { name: words.markdown, exact: true }).click()
    await page.getByText(words.copied, { exact: true }).waitFor()
    await page.waitForTimeout(1700)
    seconds = (performance.now() - start) / 1000
  } finally {
    await context.close()
  }
  const video = page.video()
  const raw = await video.path()
  const { stdout, status } = spawnSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', raw,
  ], { encoding: 'utf8' })
  const duration = Number(stdout)
  if (status !== 0 || !Number.isFinite(duration)) throw new Error('Cannot read recording duration')
  const trimmed = Math.max(0, duration - seconds)
  const result = spawnSync('ffmpeg', [
    '-v', 'error', '-y', '-ss', trimmed.toFixed(3), '-i', raw, '-an',
    '-vf', 'scale=1280:720', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21',
    '-movflags', '+faststart', `public/launch/walkthrough-${lang}.mp4`,
  ], { stdio: 'inherit' })
  if (result.status !== 0) throw new Error('MP4 conversion failed')
  console.log(`Recorded ${lang} walkthrough`)
}

try {
  await createShareCard()
  await recordWalkthrough('en')
  await recordWalkthrough('zh')
} finally {
  await browser.close()
}
