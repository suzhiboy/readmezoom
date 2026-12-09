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

test('suggest and apply focus points with the bundled OCR model', async ({ page }) => {
  test.setTimeout(60_000)
  const externalRequests: string[] = []
  page.on('request', request => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).hostname !== '127.0.0.1') {
      externalRequests.push(request.url())
    }
  })
  await openEditor(page)
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1000
    canvas.height = 680
    const context = canvas.getContext('2d')!
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#111'
    context.font = 'bold 44px Arial'
    context.fillText('Install dependencies', 60, 140)
    context.fillText('Run the preview', 60, 340)
    context.fillText('Open the README', 60, 540)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await page.locator('input[accept="image/png,image/jpeg,image/webp"]:not([multiple])').setInputFiles({
    name: 'ocr-workflow.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64'),
  })
  await expect(page.getByTitle('ocr-workflow.png')).toBeVisible()
  await page.getByRole('button', { name: 'Suggest focus points', exact: true }).click({ timeout: 5000 })
  const first = page.getByRole('checkbox', { name: 'Install dependencies' })
  await expect(first).toBeChecked({ timeout: 40_000 })
  await expect(page.getByRole('checkbox', { name: 'Run the preview' })).toBeChecked()
  await expect(page.locator('.pin')).toHaveCount(0)
  await page.getByRole('checkbox', { name: 'Open the README' }).uncheck()
  await page.getByRole('button', { name: 'Add selected focus points' }).click()
  await expect(page.locator('.pin')).toHaveCount(2)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(page.locator('.pin')).toHaveCount(0)
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await expect(page.locator('.pin')).toHaveCount(2)
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue('Install dependencies')
  await page.getByLabel('Caption', { exact: true }).fill('Install the project')
  const saved = await download(page, 'Save project settings')
  const { points } = JSON.parse(saved.bytes.toString())
  expect(points[0].label).toBe('Install the project')
  expect(points[0].x).toBeGreaterThan(0.15)
  expect(points[0].x).toBeLessThan(0.40)
  expect(points[0].y).toBeLessThan(points[1].y)
  expect(externalRequests).toEqual([])
})

test('keep manual editing available when the OCR model fails to load', async ({ page, context }) => {
  await context.route('**/ocr/eng.traineddata.gz', route => route.abort('internetdisconnected'))
  await page.goto('/?example=ai&lang=en')
  await expect(page.getByTitle('trail-terminal.png')).toBeVisible()
  await page.getByRole('button', { name: 'Suggest focus points', exact: true }).click()
  await expect(page.getByText('Text recognition could not run.', { exact: false })).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('.pin')).toHaveCount(0)
  await page.locator('.source-frame').click({ position: { x: 100, y: 100 } })
  await expect(page.locator('.pin')).toHaveCount(1)
})

test('cancel a slow model load and retry on the same screenshot', async ({ page, context }) => {
  let releaseModel!: () => void
  const waitForModel = new Promise<void>(resolve => { releaseModel = resolve })
  await context.route('**/ocr/eng.traineddata.gz', async route => {
    await waitForModel
    await route.continue().catch(() => {})
  })
  try {
    await page.goto('/?example=ai&lang=en')
    const suggest = page.getByRole('button', { name: 'Suggest focus points', exact: true })
    await suggest.click()
    await expect(page.getByText('Loading OCR model…', { exact: true })).toBeVisible({ timeout: 2500 })
    await page.getByRole('button', { name: 'Cancel recognition' }).click()
    await expect(suggest).toBeEnabled()
    await expect(page.locator('.pin')).toHaveCount(0)
    releaseModel()
    await suggest.click()
    await expect(page.getByRole('button', { name: 'Add selected focus points' })).toBeVisible({ timeout: 12_000 })
  } finally {
    releaseModel()
  }
})

test('time out a stalled model request and allow manual editing', async ({ page, context }) => {
  await page.clock.install()
  let releaseModel!: () => void
  const waitForModel = new Promise<void>(resolve => { releaseModel = resolve })
  await context.route('**/ocr/eng.traineddata.gz', async route => {
    await waitForModel
    await route.abort('failed').catch(() => {})
  })
  try {
    await page.goto('/?example=ai&lang=en')
    await page.getByRole('button', { name: 'Suggest focus points', exact: true }).click()
    await expect(page.getByText('Loading OCR model…', { exact: true })).toBeVisible({ timeout: 2500 })
    await page.clock.fastForward(31_000)
    await expect(page.getByText('Recognition timed out.', { exact: false })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Retry recognition' })).toBeEnabled()
    await page.locator('.source-frame').click({ position: { x: 100, y: 100 } })
    await expect(page.locator('.pin')).toHaveCount(1)
  } finally {
    releaseModel()
  }
})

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
  await page.locator('input[accept="image/png,image/jpeg,image/webp"]:not([multiple])').setInputFiles({
    name: 'replacement.png', mimeType: 'image/png', buffer: await readFile('docs/assets/readme-demo.png'),
  })
  await expect(page.getByTitle('replacement.png')).toBeVisible()
  await expect(page.locator('.point-list .point')).toHaveCount(4)
  await expect(page.locator('.point-list .point').nth(2)).toContainText('A custom focal point')
})

test('drag a focus point in place and undo the whole gesture in one step', async ({ page }) => {
  await openEditor(page)
  const pin = page.locator('.pin').nth(1)
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  const redo = page.getByRole('button', { name: 'Redo', exact: true })
  const pinX = async () => (await pin.boundingBox())!.x
  const original = (await pin.boundingBox())!
  const start = { x: original.x + original.width / 2 - 3, y: original.y + original.height / 2 }
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 44, start.y - 25, { steps: 5 })
  await expect.poll(pinX).toBeCloseTo(original.x + 44, 0)
  await page.mouse.up()
  await expect(page.locator('.pin')).toHaveCount(3)
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
  expect((await pin.boundingBox())!.y).toBeCloseTo(original.y - 25, 0)

  await page.keyboard.press('ControlOrMeta+z')
  await expect(undo).toBeDisabled()
  await expect.poll(pinX).toBeCloseTo(original.x, 0)
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(redo).toBeDisabled()
  await expect.poll(pinX).toBeCloseTo(original.x + 44, 0)

  await pin.click()
  await undo.click()
  await expect(undo).toBeDisabled()
  await expect.poll(pinX).toBeCloseTo(original.x, 0)

  await pin.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(pinX).toBeGreaterThan(original.x)
  await expect(redo).toBeDisabled()
  await page.keyboard.press('ControlOrMeta+z')
  await expect.poll(pinX).toBeCloseTo(original.x, 0)
  await page.keyboard.press('ControlOrMeta+y')
  await expect.poll(pinX).toBeGreaterThan(original.x)
})

test('restore a deleted point across screenshots and discard redo after a new edit', async ({ page }) => {
  await page.goto('/?example=walkthrough&lang=en')
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  const redo = page.getByRole('button', { name: 'Redo', exact: true })
  const caption = page.getByLabel('Caption', { exact: true })
  await expect(caption).toHaveValue('Choose a project')
  await page.getByRole('button', { name: 'Remove focus point' }).click()
  await expect(page.locator('.pin')).toHaveCount(0)
  await page.locator('.scene-thumb').nth(1).click()
  await undo.click()
  await expect(caption).toHaveValue('Choose a project')
  await expect(page.locator('.pin')).toHaveCount(1)
  await redo.click()
  await expect(page.locator('.pin')).toHaveCount(0)
  await undo.click()
  await page.getByRole('button', { name: 'Dark', exact: true }).click()
  await expect(redo).toBeDisabled()
  await undo.click()
  await expect(page.getByRole('button', { name: 'Minimal', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('keep a focus point inside the screenshot when released outside the canvas', async ({ page }) => {
  await openEditor(page)
  const canvas = (await page.locator('.source-frame').boundingBox())!
  const pin = (await page.locator('.pin').first().boundingBox())!
  await page.mouse.move(pin.x + pin.width / 2, pin.y + pin.height / 2)
  await page.mouse.down()
  await page.mouse.move(canvas.x + canvas.width + 45, canvas.y - 25, { steps: 8 })
  await page.mouse.up()
  await expect(page.locator('.pin')).toHaveCount(3)
  const saved = await download(page, 'Save project settings')
  expect(JSON.parse(saved.bytes.toString()).points[0]).toMatchObject({ x: 1, y: 0 })
})

test('undo a caption edit and screenshot import without losing the original tour', async ({ page }) => {
  await page.goto('/?example=walkthrough&lang=en')
  const caption = page.getByLabel('Caption', { exact: true })
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  await expect(caption).toHaveValue('Choose a project')
  await caption.fill('')
  await caption.pressSequentially('A longer caption')
  await undo.click()
  await expect(caption).toHaveValue('Choose a project')
  await expect(undo).toBeDisabled()

  await page.locator('input[accept="image/png,image/jpeg,image/webp"]:not([multiple])').setInputFiles({
    name: 'replacement.png', mimeType: 'image/png', buffer: await readFile('docs/assets/readme-demo.png'),
  })
  await expect(page.getByTitle('replacement.png')).toBeVisible()
  await undo.click()
  await expect(caption).toHaveValue('Choose a project')
  await expect(page.locator('.scene-thumb')).toHaveCount(2)
  await expect(page).toHaveURL(url => url.searchParams.get('example') === 'walkthrough' && url.searchParams.get('lang') === 'en')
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
  await page.locator('input[accept="image/png,image/jpeg,image/webp"]:not([multiple])').setInputFiles({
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

test('save and reopen a single screenshot with its caption and theme', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 })
  await openEditor(page)
  const name = 'my-screenshot.png'
  await page.locator('input[accept="image/png,image/jpeg,image/webp"]:not([multiple])').setInputFiles({
    name, mimeType: 'image/png', buffer: await readFile('docs/assets/readme-demo.png'),
  })
  await expect(page.getByTitle(name)).toBeVisible()
  await page.locator('.source-frame').click({ position: { x: 100, y: 75 } })
  await page.getByLabel('Caption', { exact: true }).fill('My saved focus')
  await page.getByRole('button', { name: 'Dark', exact: true }).click()
  const save = page.getByRole('button', { name: 'Save tour with images', exact: true })
  await expect(save).toBeEnabled({ timeout: 3000 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  const saved = await download(page, 'Save tour with images')
  expect(saved.name).toBe('readmezoom-tour.json')

  await page.reload()
  await expect(page.getByTitle('almanac-example.png')).toBeVisible()
  await page.locator('input[accept=".json,application/json"]').setInputFiles({
    name: saved.name, mimeType: 'application/json', buffer: saved.bytes,
  })
  await expect(page.getByTitle(name)).toBeVisible()
  await expect(page.locator('.scene-thumb')).toHaveCount(1)
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue('My saved focus')
  await expect(page.getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('save and reopen a mixed-aspect tour, then preview and export both screenshots', async ({ page }) => {
  test.setTimeout(60_000)
  await openEditor(page)
  const replacement = 'input[accept="image/png,image/jpeg,image/webp"]:not([multiple])'
  const add = 'input[accept="image/png,image/jpeg,image/webp"][multiple]'
  async function image(name: string, width: number, height: number, color: string) {
    const data = await page.evaluate(({ width, height, color }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')!
      context.fillStyle = color
      context.fillRect(0, 0, width, height)
      return canvas.toDataURL().split(',')[1]
    }, { width, height, color })
    return { name, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') }
  }
  const red = await image('landscape.png', 640, 360, '#ff0000')
  const blue = await image('portrait.png', 300, 500, '#0000ff')
  await page.locator(replacement).setInputFiles(red)
  await expect(page.getByTitle(red.name)).toBeVisible()
  await page.locator('.source-frame').click({ position: { x: 100, y: 90 } })
  await page.getByLabel('Caption', { exact: true }).fill('Landscape first')
  await page.locator(add).setInputFiles(blue)
  await expect(page.getByTitle(blue.name)).toBeVisible()
  await page.locator('.source-frame').click({ position: { x: 100, y: 90 } })
  await page.getByLabel('Caption', { exact: true }).fill('Portrait second')
  await page.getByRole('button', { name: 'Move screenshot earlier' }).click()
  await expect(page.getByRole('button', { name: 'Screenshot 1 · portrait.png' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Move screenshot later' }).click()
  const saved = await download(page, 'Save tour with images')
  expect(saved.name).toBe('readmezoom-tour.json')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Screenshot 1 · almanac-example.png' })).toBeVisible()
  await page.locator('input[accept=".json,application/json"]').setInputFiles({
    name: saved.name, mimeType: 'application/json', buffer: saved.bytes,
  })
  await expect(page.getByTitle(red.name)).toBeVisible()
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue('Landscape first')
  await page.getByRole('button', { name: 'Screenshot 2 · portrait.png' }).click()
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue('Portrait second')

  const timeline = page.getByRole('slider', { name: 'Timeline', exact: true })
  const center = () => page.locator('.tour-mat canvas').evaluate(canvas => {
    const image = canvas as HTMLCanvasElement
    return Array.from(image.getContext('2d')!.getImageData(image.width / 2, image.height / 2, 1, 1).data)
  })
  await timeline.fill('0.2')
  await expect.poll(center).toEqual([255, 0, 0, 255])
  await timeline.fill('4.15')
  const blend = await center()
  expect(blend[0]).toBeGreaterThan(110)
  expect(blend[0]).toBeLessThan(145)
  expect(blend[2]).toBeGreaterThan(110)
  expect(blend[2]).toBeLessThan(145)
  await timeline.fill('4.5')
  await expect.poll(center).toEqual([0, 0, 255, 255])
  await expect(page.getByRole('button', { name: 'Replace image' })).toBeDisabled()
  await page.getByRole('button', { name: 'Editor', exact: true }).click()
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue('Portrait second')
  await expect(page.getByRole('button', { name: 'Replace image' })).toBeEnabled()

  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const svg = await download(page, 'Download')
  const xml = svg.bytes.toString()
  expect(xml.match(/data:image\/png;base64,/g)).toHaveLength(2)
  expect(xml).toContain('Portrait second')
  expect(xml).toContain('tour-loop')
  await page.getByRole('button', { name: /^PNG Static/ }).click()
  const png = await download(page, 'Download')
  expect(png.bytes.readUInt32BE(16)).toBe(1128)
  expect(png.bytes.readUInt32BE(20)).toBe(673)
  await page.getByRole('button', { name: /^GIF Animation/ }).click()
  const gif = await download(page, 'Download')
  expect(gif.bytes.toString('ascii', 0, 6)).toBe('GIF89a')
})

test('the walkthrough actions fit a 320px viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 })
  for (const locale of [
    { lang: 'en', replace: 'Replace image', add: 'Add screenshots' },
    { lang: 'zh', replace: '更换图片', add: '添加截图' },
  ]) {
    await page.goto(`/?example=walkthrough&lang=${locale.lang}`)
    const replace = page.getByRole('button', { name: locale.replace, exact: true })
    const add = page.getByRole('button', { name: locale.add, exact: true })
    await expect(page.locator('.scene-thumb')).toHaveCount(2)
    await expect(replace).toBeVisible()
    await expect(add).toBeVisible()
    const right = async (element: typeof add) => element.evaluate(node => node.getBoundingClientRect().right)
    expect(await right(replace), locale.lang).toBeLessThanOrEqual(await right(page.locator('.intro')))
    expect(await right(add), locale.lang).toBeLessThanOrEqual(await right(page.locator('.studio')))
    expect(await page.evaluate(() => document.documentElement.scrollWidth), locale.lang).toBe(320)
  }
})

test('start a fresh tour from a shared walkthrough and preserve the original on import failure', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 })
  await page.goto('/?example=walkthrough&lang=en')
  await expect(page.locator('.scene-thumb')).toHaveCount(2)
  await page.getByRole('button', { name: 'Screenshot 2 · almanac-project.png' }).click()
  await page.getByRole('button', { name: 'Dark', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Keep focus points' }).check()
  const newTour = page.getByRole('button', { name: 'New tour', exact: true })
  await expect(newTour).toBeEnabled({ timeout: 3000 })

  async function chooseImage(name: string, buffer: Buffer) {
    const pending = page.waitForEvent('filechooser')
    await newTour.click()
    await (await pending).setFiles({ name, mimeType: 'image/png', buffer })
  }

  await chooseImage('bad.png', Buffer.from('Not an image'))
  await expect(page.getByRole('status').filter({ hasText: 'Choose a valid PNG' })).toBeVisible()
  await expect(page.getByTitle('almanac-project.png')).toBeVisible()
  await expect(page.locator('.scene-thumb')).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute('aria-pressed', 'true')

  await chooseImage('my-new-tour.png', await readFile('docs/assets/readme-demo.png'))
  await expect(page.getByTitle('my-new-tour.png')).toBeVisible()
  await expect(page.locator('.scene-thumb')).toHaveCount(1)
  await expect(page.locator('.point-list .point')).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: 'Keep focus points' })).not.toBeChecked()
  await expect(page.getByRole('button', { name: 'Minimal', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(/\/\?lang=en$/)
})

test('start with only the imported screenshots when dropping onto an untouched example', async ({ page }) => {
  await page.goto('/?example=walkthrough&lang=en')
  const scenes = page.locator('.scene-thumb')
  await expect(scenes).toHaveCount(2)
  const screenshot = Array.from(await readFile('docs/assets/readme-demo.png'))

  await page.locator('.source-frame.editable').evaluate((frame, bytes) => {
    const files = new DataTransfer()
    for (const name of ['overview.png', 'detail.png', 'settings.png', 'results.png']) {
      files.items.add(new File([new Uint8Array(bytes)], name, { type: 'image/png' }))
    }
    frame.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: files }))
  }, screenshot)

  await expect(scenes).toHaveCount(4)
  await expect(scenes.nth(0)).toHaveAccessibleName('Screenshot 1 · overview.png')
  await expect(scenes.nth(3)).toHaveAccessibleName('Screenshot 4 · results.png')
  await expect(page.locator('.point-list .point')).toHaveCount(0)
})

test('paste starts a tour from an untouched example and replaces only the selected image after editing', async ({ page }) => {
  const screenshot = Array.from(await readFile('docs/assets/readme-demo.png'))
  async function paste() {
    await page.evaluate(bytes => {
      const files = new DataTransfer()
      files.items.add(new File([new Uint8Array(bytes)], 'pasted.png', { type: 'image/png' }))
      const event = new ClipboardEvent('paste', { cancelable: true })
      Object.defineProperty(event, 'clipboardData', { value: files })
      window.dispatchEvent(event)
    }, screenshot)
    await expect(page.getByTitle('pasted.png')).toBeVisible()
  }

  const scenes = page.locator('.scene-thumb')
  await page.goto('/?example=walkthrough&lang=en')
  await expect(scenes).toHaveCount(2)
  await paste()
  await expect(scenes).toHaveCount(1)

  await page.goto('/?example=walkthrough&lang=en')
  await expect(scenes).toHaveCount(2)
  await page.getByLabel('Caption', { exact: true }).fill('A custom first focus')
  await paste()
  await expect(scenes).toHaveCount(2)
  await expect(scenes.nth(1)).toHaveAccessibleName('Screenshot 2 · almanac-project.png')
})

test('SVG animates as a document image, reduced motion is static, PNG and GIF decode', async ({ page }, testInfo) => {
  test.setTimeout(60_000)
  await openEditor(page)
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByLabel('Filename', { exact: true }).fill('my tour.svg')
  await page.getByLabel('Alt text', { exact: true }).fill('Tour [example]')
  const markdown = page.getByLabel('Markdown for your README')
  await expect(markdown).toHaveValue('![Tour \\[example\\]](./my-tour.svg)')
  const folder = page.getByLabel('Asset folder (relative to README)', { exact: true })
  await expect(folder).toBeVisible({ timeout: 3000 })
  await folder.fill('assets\\Screens (EN)\\演示')
  await expect(markdown).toHaveValue('![Tour \\[example\\]](./assets/Screens%20%28EN%29/%E6%BC%94%E7%A4%BA/my-tour.svg)')
  const svg = await download(page, 'Download')
  expect(svg.name).toBe('my-tour.svg')
  await folder.fill('../assets')
  await page.getByRole('checkbox', { name: /prefer reduced motion/ }).check()
  await expect(markdown).toHaveValue(/srcset="\.\.\/assets\/my-tour\.png"/)
  await expect(markdown).toHaveValue(/src="\.\.\/assets\/my-tour\.svg"/)
  const png = await download(page, 'Download PNG')
  expect(png.name).toBe('my-tour.png')
  await page.getByRole('button', { name: /GIF Animation/ }).click()
  await expect(markdown).toHaveValue(/src="\.\.\/assets\/my-tour\.gif"/)
  const gif = await download(page, 'Download')
  expect(gif.bytes.toString('ascii', 0, 6)).toBe('GIF89a')
  await page.getByRole('button', { name: /PNG Static/ }).click()
  await expect(markdown).toHaveValue('![Tour \\[example\\]](../assets/my-tour.png)')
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

test('keep Chinese export filenames and link to both files in the README', async ({ page }) => {
  await page.goto('/?lang=zh')
  await expect(page.locator('.source-frame > img')).toBeVisible()
  await page.getByRole('button', { name: '导出', exact: true }).click()
  await page.getByLabel('文件名', { exact: true }).fill('项目导览')
  const markdown = page.getByLabel('用于 README 的 Markdown')
  const basename = encodeURIComponent('项目导览')
  await expect(markdown).toHaveValue(`![产品截图导览](./${basename}.svg)`)

  await page.getByRole('checkbox', { name: '为偏好减少动态效果的读者提供 PNG' }).check()
  const markup = await markdown.inputValue()
  expect(markup).toContain(`src="./${basename}.svg"`)
  expect(markup).toContain(`srcset="./${basename}.png"`)
  expect((await download(page, '下载')).name).toBe('项目导览.svg')
  expect((await download(page, '下载 PNG')).name).toBe('项目导览.png')
})

test('compress each SVG screenshot while retaining transparent pixels and the tour geometry', async ({ page }) => {
  await openEditor(page)
  const inputs = await page.evaluate(() => {
    const make = (width: number, height: number, type: 'image/jpeg' | 'image/png') => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')!
      const pixels = context.createImageData(width, height)
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const index = (y * width + x) * 4
          pixels.data[index] = 120 + Math.sin(x / 34 + y / 55) * 90
          pixels.data[index + 1] = 110 + Math.cos(x / 27 - y / 47) * 85
          pixels.data[index + 2] = 150 + Math.sin((x + y) / 42) * 105
          pixels.data[index + 3] = type === 'image/jpeg' ? 255 : Math.min(255, Math.max(0, x - 32))
        }
      }
      context.putImageData(pixels, 0, 0)
      return canvas.toDataURL(type, 0.92).split(',')[1]
    }
    return { photo: make(1600, 800, 'image/jpeg'), alpha: make(800, 1600, 'image/png') }
  })
  await page.locator('input[accept="image/png,image/jpeg,image/webp"]:not([multiple])').setInputFiles({
    name: 'gradient.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(inputs.photo, 'base64'),
  })
  await expect(page.getByTitle('gradient.jpg')).toBeVisible()
  await page.locator('.source-frame').click({ position: { x: 90, y: 75 } })
  await page.locator('input[accept="image/png,image/jpeg,image/webp"][multiple]').setInputFiles({
    name: 'transparent.png', mimeType: 'image/png', buffer: Buffer.from(inputs.alpha, 'base64'),
  })
  await expect(page.getByTitle('transparent.png')).toBeVisible()
  await page.getByRole('button', { name: 'Export', exact: true }).click()

  const quality = page.getByRole('combobox', { name: 'SVG image quality' })
  await expect(quality).toHaveValue('lossless')
  const original = await download(page, 'Download')
  await quality.selectOption('balanced')
  const balanced = await download(page, 'Download')
  await quality.selectOption('compact')
  const compact = await download(page, 'Download')
  expect(compact.bytes.length).toBeLessThan(balanced.bytes.length)
  expect(balanced.bytes.length).toBeLessThan(original.bytes.length * 0.7)

  const raster = /data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+/g
  const originalMarkup = original.bytes.toString()
  const compactMarkup = compact.bytes.toString()
  expect(compactMarkup.replace(raster, 'RASTER')).toBe(originalMarkup.replace(raster, 'RASTER'))
  const [jpeg, png] = compactMarkup.match(raster)!
  expect(jpeg).toMatch(/^data:image\/jpeg;/)
  expect(png).toMatch(/^data:image\/png;/)
  const embedded = await page.evaluate(async urls => Promise.all(urls.map(async url => {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    return [image.naturalWidth, image.naturalHeight, context.getImageData(0, 0, 1, 1).data[3]]
  })), [jpeg, png])
  expect(embedded).toEqual([[1000, 500, 255], [500, 1000, 0]])
  await page.getByRole('button', { name: /PNG Static/ }).click()
  await expect(quality).toHaveCount(0)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  const sample = await page.evaluate(async svgs => Promise.all(svgs.map(async svg => {
    const image = new Image()
    image.src = `data:image/svg+xml;base64,${svg}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const context = canvas.getContext('2d')!
    context.drawImage(image, Math.floor(image.naturalWidth / 2), Math.floor(image.naturalHeight / 2), 1, 1, 0, 0, 1, 1)
    return Array.from(context.getImageData(0, 0, 1, 1).data)
  })), [original.bytes.toString('base64'), compact.bytes.toString('base64')])
  expect(sample[0][0]).toBeLessThan(220)
  expect(sample[1].every((channel, index) => Math.abs(channel - sample[0][index]) <= 12)).toBe(true)
})

test('download a playable MP4 on browsers with H.264 encoding, or explain unavailability', async ({ page }) => {
  test.setTimeout(60_000)
  await openEditor(page)
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const mp4 = page.getByRole('button', { name: /^MP4 / })
  if (await mp4.isDisabled()) {
    await expect(mp4).toContainText('H.264 encoding unavailable')
    await expect(page.getByRole('button', { name: /^GIF Animation/ })).toBeEnabled()
    return
  }

  await mp4.click()
  await page.getByLabel('Filename', { exact: true }).fill('my tour.gif')
  await page.getByLabel('Link text', { exact: true }).fill('Tour [video]')
  await page.getByLabel('Asset folder (relative to README)', { exact: true }).fill('./videos/')
  await expect(page.getByLabel('Markdown for your README')).toHaveValue('[Tour \\[video\\]](./videos/my-tour.mp4)')
  await expect(page.getByRole('checkbox', { name: /prefer reduced motion/ })).toHaveCount(0)
  const result = new AbortController()
  const outcome = Promise.race([
    page.waitForEvent('download', { timeout: 45_000, signal: result.signal }),
    mp4.locator('small').filter({ hasText: 'H.264 encoding unavailable' })
      .waitFor({ timeout: 45_000 }).then(() => null),
  ])
  await page.getByRole('button', { name: 'Download', exact: true }).click()
  const video = await outcome
  result.abort()
  if (!video) {
    await expect(page.getByRole('button', { name: /^GIF Animation/ })).toBeEnabled()
    return
  }

  expect(video.suggestedFilename()).toBe('my-tour.mp4')
  const bytes = await readFile((await video.path())!)
  expect(bytes.toString('ascii', 4, 8)).toBe('ftyp')
  await page.setContent(`<video muted preload="auto" src="data:video/mp4;base64,${bytes.toString('base64')}"></video>`)
  await page.waitForFunction(() => document.querySelector('video')!.readyState >= 2)
  const playback = await page.locator('video').evaluate(async video => {
    const source = video as HTMLVideoElement
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 40
    const context = canvas.getContext('2d')!
    const pixels = () => {
      context.drawImage(source, 0, 0, 64, 40)
      return context.getImageData(0, 0, 64, 40).data
    }
    const initial = pixels()
    await new Promise<void>((resolve, reject) => {
      source.addEventListener('seeked', () => resolve(), { once: true })
      source.addEventListener('error', reject, { once: true })
      source.currentTime = 2
    })
    const moved = pixels().filter((value, index) => Math.abs(value - initial[index]) > 12).length
    return { width: source.videoWidth, height: source.videoHeight, duration: source.duration, moved }
  })
  expect(playback.width).toBe(1136)
  expect(playback.height).toBe(738)
  expect(playback.duration).toBeCloseTo(8.05, 1)
  expect(playback.moved).toBeGreaterThan(1000)
})

test('offer first-use feedback after an export finishes or fails', async ({ page }) => {
  await openEditor(page)
  const repo = page.getByRole('link', { name: 'GitHub', exact: true })
  test.skip(await repo.count() === 0, 'Requires the repository URL in the production build')
  const feedbackUrl = new URL('issues/new?template=first-use.yml', `${await repo.getAttribute('href')}/`).href
  const openExport = () => page.getByRole('button', { name: 'Export', exact: true }).click()
  await openExport()
  const dialog = page.getByRole('dialog', { name: 'Export your demo' })
  const feedback = dialog.getByRole('link', { name: 'Share export feedback' })
  await expect(feedback).toHaveCount(0)
  await download(page, 'Download')
  await expect(feedback).toBeVisible({ timeout: 3000 })
  await expect(feedback).toHaveAttribute('href', feedbackUrl)
  await expect(feedback).toHaveAttribute('target', '_blank')
  await dialog.getByRole('button', { name: 'Copy Markdown' }).click()
  await expect(feedback).toBeVisible()

  await dialog.getByRole('button', { name: 'Close', exact: true }).click()
  await page.evaluate(() => {
    URL.createObjectURL = () => { throw new Error('Browser could not prepare download') }
  })
  await openExport()
  await expect(feedback).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Download', exact: true }).click()
  await expect(dialog.getByRole('status')).toContainText('Export failed')
  await expect(feedback).toHaveAttribute('href', feedbackUrl)
})

test('open the Chinese feedback form from the Chinese editor', async ({ page }) => {
  await page.goto('/?lang=zh')
  await expect(page.locator('.source-frame > img')).toBeVisible()
  const repo = page.getByRole('link', { name: 'GitHub', exact: true })
  test.skip(await repo.count() === 0, 'Requires the repository URL in the production build')
  const feedbackUrl = new URL('issues/new?template=first-use-zh.yml', `${await repo.getAttribute('href')}/`).href
  await page.getByRole('button', { name: '导出', exact: true }).click()
  await download(page, '下载')
  await expect(page.getByRole('link', { name: '反馈导出体验', exact: true })).toHaveAttribute('href', feedbackUrl, { timeout: 3000 })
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
  await page.locator('input[accept="image/png,image/jpeg,image/webp"]:not([multiple])').setInputFiles({
    name: 'incorrect.png', mimeType: 'image/png', buffer: Buffer.from('not an image'),
  })
  await expect(page.getByRole('status').filter({ hasText: 'Choose a valid PNG' })).toBeVisible()
  await expect(page.getByTitle('pasted.png')).toBeVisible()
  await page.getByRole('button', { name: '中文', exact: true }).click()
  await expect(page.getByRole('heading', { name: '让截图动起来' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
