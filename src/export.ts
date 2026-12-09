import type { Screenshot } from './input.ts'
import { drawTourFrame, escapeXml, makeTourSvg } from './render.ts'
import { fitFrame } from './scene.ts'
import type { Theme } from './scene.ts'
import { compressSvgImages } from './svg-images.ts'
import type { SvgQuality } from './svg-images.ts'
import { buildTour } from './tour.ts'
import type { Shot } from './tour.ts'

export type Format = 'svg' | 'gif' | 'mp4' | 'png'

export function exportFilename(value: string, format: Format) {
  const name = value.trim()
    .replace(/\.(svg|gif|mp4|png)$/i, '')
    .replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 75).replace(/[\uD800-\uDBFF]$/, '')
  return `${name || 'readme-demo'}.${format}`
}

export function toMarkdown(file: string, alt: string, { assetFolder = '', creditUrl, staticFile }: {
  assetFolder?: string
  creditUrl?: string
  staticFile?: string
} = {}) {
  const folders = assetFolder.trim().split(/[\\/]+/).filter(part => part && part !== '.')
  const encodedFolders = folders.map(part => encodeURIComponent(part).replaceAll('(', '%28').replaceAll(')', '%29'))
  const base = folders[0] === '..' ? '' : './'
  const path = (name: string) => base + [...encodedFolders, encodeURIComponent(name)].join('/')
  const escaped = alt.trim().replace(/[\\\[\]`!*_~<>]/g, '\\$&').replace(/[\r\n]+/g, ' ')
  const embed = file.endsWith('.mp4')
    ? `[${escaped || 'Watch the demo video'}](${path(file)})`
    : staticFile
    ? `<picture>\n  <source media="(prefers-reduced-motion: reduce)" srcset="${path(staticFile)}">\n  <img src="${path(file)}" alt="${escapeXml(alt.trim() || 'Product screenshot tour')}">\n</picture>`
    : `![${escaped || 'Product screenshot tour'}](${path(file)})`
  return creditUrl ? `${embed}\n\n[Made with ReadmeZoom](${creditUrl})` : embed
}

function canvasFor(frame: ReturnType<typeof fitFrame>, readFrequently = false) {
  const canvas = document.createElement('canvas')
  canvas.width = frame.totalWidth
  canvas.height = frame.totalHeight
  const context = canvas.getContext('2d', { willReadFrequently: readFrequently })
  if (!context) throw new Error('Canvas unavailable')
  return { canvas, context }
}

async function gifInWorker(shots: Shot<Screenshot>[], theme: Theme, onProgress: (n: number) => void, signal: AbortSignal) {
  const payload = await Promise.all(shots.map(async ({ source, points }) => ({
    image: await (await fetch(source.url, { signal })).blob(),
    size: { width: source.width, height: source.height },
    points,
  })))
  signal.throwIfAborted()
  return new Promise<Blob>((resolve, reject) => {
    const worker = new Worker(new URL('./gif.worker.ts', import.meta.url), { type: 'module' })
    const close = () => {
      signal.removeEventListener('abort', abort)
      worker.terminate()
    }
    const fail = (reason: unknown) => { close(); reject(reason) }
    const abort = () => fail(signal.reason)
    signal.addEventListener('abort', abort, { once: true })
    worker.onerror = event => fail(event.error ?? new Error('GIF worker unavailable'))
    worker.onmessage = ({ data }) => {
      if (data.error) fail(new Error('GIF encoder unavailable'))
      else if (data.bytes) {
        close()
        resolve(new Blob([data.bytes], { type: 'image/gif' }))
      } else onProgress(data.progress)
    }
    worker.postMessage({ shots: payload, theme })
  })
}

export async function exportImage(shots: Shot<Screenshot>[], theme: Theme, format: Format, onProgress: (n: number) => void, signal: AbortSignal, svgQuality: SvgQuality = 'lossless') {
  signal.throwIfAborted()
  if (format === 'svg') {
    const images = svgQuality === 'lossless' ? shots : await compressSvgImages(shots, svgQuality, onProgress, signal)
    return new Blob([makeTourSvg(images, theme)], { type: 'image/svg+xml;charset=utf-8' })
  }
  if (format === 'mp4') {
    const { exportMp4 } = await import('./mp4.ts')
    return exportMp4(shots, theme, onProgress, signal)
  }
  if (format === 'png') {
    const cover = shots.slice(0, 1)
    const frame = fitFrame(cover[0].source)
    const { canvas, context } = canvasFor(frame)
    drawTourFrame(context, cover, frame, theme, buildTour(cover), 0)
    return new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG unavailable'))))
  }
  if (typeof OffscreenCanvas !== 'undefined' && typeof Worker !== 'undefined') {
    try {
      return await gifInWorker(shots, theme, onProgress, signal)
    } catch {
      signal.throwIfAborted()
      onProgress(0)
    }
  }
  const { encodeGif } = await import('./gif.ts')
  const { context } = canvasFor(fitFrame(shots[0].source, 540), true)
  const bytes = await encodeGif(shots, theme, context, onProgress, signal)
  return new Blob([bytes], { type: 'image/gif' })
}
