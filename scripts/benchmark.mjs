import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'

const editor = process.env.READMEZOOM_BENCHMARK_URL ?? 'http://127.0.0.1:4174/'
const defaultSources = [
  'https://react.dev/',
  'https://vite.dev/',
  'https://docs.github.com/en/get-started',
  'https://playwright.dev/',
  'https://go.dev/',
  'https://www.rust-lang.org/',
  'https://developer.mozilla.org/en-US/',
  'https://nodejs.org/en',
  'https://www.python.org/',
  'https://www.typescriptlang.org/',
]
const requestedSources = process.argv.slice(2)
const sources = requestedSources.length ? requestedSources : defaultSources

async function downloadSize(app) {
  const pending = app.waitForEvent('download', { timeout: 20_000 })
  await app.getByRole('button', { name: 'Download', exact: true }).click()
  const download = await pending
  const stream = await download.createReadStream()
  let size = 0
  for await (const chunk of stream) size += chunk.length
  return size
}

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 740 }, deviceScaleFactor: 1 })
  const app = await browser.newPage({ acceptDownloads: true })
  const editorUrl = new URL(editor)
  editorUrl.searchParams.set('lang', 'en')
  await app.goto(editorUrl.href)
  await app.getByRole('button', { name: 'Export', exact: true }).waitFor()
  await app.getByRole('checkbox', { name: 'Keep focus points' }).check()
  const results = []

  for (const source of sources) {
    try {
      let input
      const fromPage = /^https?:\/\//i.test(source)
      if (fromPage) {
        const response = await page.goto(source, { waitUntil: 'domcontentloaded', timeout: 15_000 })
        if (!response?.ok()) throw new Error(`Screenshot page returned ${response?.status()}`)
        await page.locator('body').waitFor({ state: 'visible', timeout: 5000 })
        input = await page.screenshot({ type: 'png', animations: 'disabled', timeout: 7000 })
      } else input = await readFile(source)
      await app.locator('input[accept="image/png,image/jpeg,image/webp"]:not([multiple])').setInputFiles({
        name: 'benchmark.png', mimeType: 'image/png', buffer: input,
      })
      await app.getByTitle('benchmark.png').waitFor()
      await app.getByRole('button', { name: 'Export', exact: true }).click()
      const sizes = {}
      for (const format of ['SVG', 'GIF', 'PNG']) {
        await app.getByRole('button', { name: new RegExp(`^${format} `) }).click()
        sizes[format] = await downloadSize(app)
        if (format === 'SVG') {
          const quality = app.getByRole('combobox', { name: 'SVG image quality' })
          for (const preset of ['balanced', 'compact']) {
            await quality.selectOption(preset)
            sizes[`SVG_${preset}`] = await downloadSize(app)
          }
        }
      }
      await app.getByRole('button', { name: 'Close', exact: true }).click()
      const result = { ...(fromPage ? { url: source, title: await page.title() } : { file: source }), input: input.length, ...sizes }
      results.push(result)
      console.log(JSON.stringify(result))
    } catch (error) {
      console.error(`${source}: ${error.message}`)
      if (await app.getByRole('dialog').isVisible()) await app.keyboard.press('Escape')
    }
  }
  if (results.length !== sources.length) process.exitCode = 1
} finally {
  await browser.close()
}
