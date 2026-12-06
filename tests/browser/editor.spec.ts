import { test, expect, type Page } from '@playwright/test'
import { mkdir, readFile } from 'node:fs/promises'

async function openEditor(page: Page) {
  await page.goto('/')
  await expect(page.locator('.source-frame > img')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeEnabled()
}

async function download(page: Page, button: string) {
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: button, exact: true }).click()
  const result = await pending
  expect(await result.failure()).toBeNull()
  return { name: result.suggestedFilename(), bytes: await readFile((await result.path())!) }
}

test('edit, reorder, preview, and round-trip project settings', async ({ page }) => {
  await openEditor(page)
  const image = page.locator('.source-frame')
  await image.click({ position: { x: 90, y: 75 } })
  await page.getByLabel('Caption', { exact: true }).fill('A custom focal point')
  await page.getByRole('button', { name: 'Move up' }).click()
  await expect(page.locator('.point-list .point').nth(2)).toContainText('A custom focal point')
  await page.getByRole('button', { name: 'Spotlight', exact: true }).click()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  const result = await download(page, 'Save project settings')
  expect(result.name).toBe('readmezoom-project.json')
  expect(JSON.parse(result.bytes.toString()).theme).toBe('spotlight')
  await page.getByRole('button', { name: 'Explore examples' }).click()
  await page.getByRole('button', { name: /^Project dashboard Show/ }).click()
  await expect(page.locator('.point-list .point')).toHaveCount(3)
  await page.locator('input[accept=".json,application/json"]').setInputFiles({
    name: result.name, mimeType: 'application/json', buffer: result.bytes,
  })
  await expect(page.locator('.point-list .point')).toHaveCount(4)
  await expect(page.getByRole('button', { name: 'Spotlight', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('checkbox', { name: 'Keep focus points' })).toBeChecked()
  await page.locator('input[accept="image/png,image/jpeg,image/webp"]').setInputFiles({
    name: 'replacement.png', mimeType: 'image/png', buffer: await readFile('docs/assets/readme-demo.png'),
  })
  await expect(page.getByTitle('replacement.png')).toBeVisible()
  await expect(page.locator('.point-list .point')).toHaveCount(4)
  await expect(page.locator('.point-list .point').nth(2)).toContainText('A custom focal point')
})

test('open and share editable examples without adding a user image to the link', async ({ page }) => {
  await page.goto('/?example=terminal')
  await expect(page.getByTitle('trail-terminal.png')).toBeVisible()
  await expect(page.locator('.point-list .point')).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.setViewportSize({ width: 390, height: 820 })
  await page.getByRole('button', { name: 'Explore examples' }).click()
  const gallery = page.getByRole('dialog', { name: 'Explore examples' })
  await expect(gallery).toBeVisible()
  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, 'writeText', {
      value: () => Promise.reject(new Error('Clipboard denied')),
    })
  })
  await gallery.getByRole('button', { name: 'Copy example link · Mobile app' }).click()
  await expect(gallery.getByRole('textbox')).toHaveValue(/\/\?example=mobile&lang=en$/)
  await gallery.getByRole('button', { name: /^Mobile app Highlight/ }).click()
  await expect(page.getByTitle('fieldnotes-mobile.png')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Gradient', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(/\?example=mobile$/)
  await page.locator('input[accept="image/png,image/jpeg,image/webp"]').setInputFiles({
    name: 'my-local-image.png', mimeType: 'image/png', buffer: await readFile('docs/assets/readme-demo.png'),
  })
  await expect(page.getByTitle('my-local-image.png')).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.locator('.point-list .point')).toHaveCount(0)
})

test('shared links open in the requested language and load translated example captions', async ({ page }) => {
  await page.goto('/?example=terminal&lang=zh')
  await expect(page.getByRole('heading', { name: '让截图动起来' })).toBeVisible()
  await expect(page.locator('.point-list .point').first()).toContainText('运行检查')
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await page.getByRole('button', { name: 'English', exact: true }).click()
  await expect(page).toHaveURL(/\?example=terminal&lang=en$/)
  await page.reload()
  await expect(page.locator('.point-list .point').first()).toContainText('Run the check')
})

test('SVG animates as a document image, reduced motion is static, PNG and GIF decode', async ({ page }, testInfo) => {
  test.setTimeout(60_000)
  await openEditor(page)
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByLabel('Filename', { exact: true }).fill('my tour.svg')
  await page.getByLabel('Alt text', { exact: true }).fill('Tour [example]')
  await expect(page.getByLabel('Markdown for your README')).toHaveValue('![Tour \\[example\\]](./my-tour.svg)')
  const svg = await download(page, 'Download')
  expect(svg.name).toBe('my-tour.svg')
  await page.getByRole('checkbox', { name: /prefer reduced motion/ }).check()
  await expect(page.getByLabel('Markdown for your README')).toHaveValue(/<source media="\(prefers-reduced-motion: reduce\)" srcset="\.\/my-tour.png">/)
  const png = await download(page, 'Download PNG')
  await page.getByRole('button', { name: /GIF Animation/ }).click()
  const gif = await download(page, 'Download')
  expect(gif.bytes.toString('ascii', 0, 6)).toBe('GIF89a')
  await page.getByRole('button', { name: /PNG Static/ }).click()
  expect((await download(page, 'Download')).bytes.equals(png.bytes)).toBe(true)
  expect([...png.bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
  const dataUrl = (mime: string, bytes: Buffer) => `data:${mime};base64,${bytes.toString('base64')}`
  await page.setContent(`<picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="${dataUrl('image/png', png.bytes)}">
    <img width="380" alt="SVG tour" src="${dataUrl('image/svg+xml', svg.bytes)}">
    </picture>
    <img width="380" alt="GIF tour" src="${dataUrl('image/gif', gif.bytes)}"><img width="380" alt="PNG tour" src="${dataUrl('image/png', png.bytes)}">`)
  await expect.poll(() => page.locator('img').evaluateAll(images => images.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true)
  const tour = page.getByAltText('SVG tour')
  const first = await tour.screenshot({ animations: 'allow' })
  await expect.poll(async () => (await tour.screenshot({ animations: 'allow' })).equals(first)).toBe(false)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(() => tour.evaluate(image => (image as HTMLImageElement).currentSrc.startsWith('data:image/png'))).toBe(true)
  await page.setContent(svg.bytes.toString())
  await expect.poll(() => page.locator('#camera').evaluate(element => getComputedStyle(element).animationName)).toBe('none')
  if (testInfo.project.name === 'chromium' && process.env.READMEZOOM_SAVE_DEMO === '1') {
    const { writeFile } = await import('node:fs/promises')
    await mkdir('docs/assets', { recursive: true })
    await writeFile('docs/assets/readme-demo.svg', svg.bytes)
    await writeFile('docs/assets/readme-demo.gif', gif.bytes)
    await writeFile('docs/assets/readme-demo.png', png.bytes)
  }
})

test('paste a screenshot, reject malformed input, and operate with a keyboard on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 840 })
  await openEditor(page)
  const bytes = await page.locator('.source-frame img').getAttribute('src')
  await page.evaluate(async dataUrl => {
    const data = new DataTransfer()
    const image = await (await fetch(dataUrl!)).blob()
    data.items.add(new File([image], 'pasted.png', { type: 'image/png' }))
    const event = new ClipboardEvent('paste', { cancelable: true })
    // Firefox empties a DataTransfer supplied to the synthetic ClipboardEvent constructor.
    Object.defineProperty(event, 'clipboardData', { value: data })
    window.dispatchEvent(event)
  }, bytes)
  await expect(page.getByTitle('pasted.png')).toBeVisible()
  await expect(page.locator('.point-list .point')).toHaveCount(0)
  await page.getByRole('button', { name: 'Add focus point on image' }).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(page.locator('.point-list .point')).toHaveCount(1)
  await page.locator('input[accept="image/png,image/jpeg,image/webp"]').setInputFiles({
    name: 'incorrect.png', mimeType: 'image/png', buffer: Buffer.from('not an image'),
  })
  await expect(page.getByRole('status').filter({ hasText: 'Choose a valid PNG' })).toBeVisible()
  await expect(page.getByTitle('pasted.png')).toBeVisible()
  await page.getByRole('button', { name: '中文', exact: true }).click()
  await expect(page.getByRole('heading', { name: '让截图动起来' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
