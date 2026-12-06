import type { Screenshot } from './input.ts'
import { drawFrame, escapeXml, makeSvg } from './render.ts'
import { buildTimeline, fitFrame } from './scene.ts'
import type { Project } from './scene.ts'

export type Format = 'svg' | 'gif' | 'mp4' | 'png'

export function exportFilename(value: string, format: Format) {
  const name = value.trim().replace(/\.(svg|gif|mp4|png)$/i, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 75)
  return `${name || 'readme-demo'}.${format}`
}

export function toMarkdown(file: string, alt: string, creditUrl?: string, staticFile?: string) {
  const escaped = alt.trim().replace(/[\\\[\]`!*_~<>]/g, '\\$&').replace(/[\r\n]+/g, ' ')
  const embed = file.endsWith('.mp4')
    ? `[${escaped || 'Watch the demo video'}](./${file})`
    : staticFile
    ? `<picture>\n  <source media="(prefers-reduced-motion: reduce)" srcset="./${staticFile}">\n  <img src="./${file}" alt="${escapeXml(alt.trim() || 'Product screenshot tour')}">\n</picture>`
    : `![${escaped || 'Product screenshot tour'}](./${file})`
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

async function gifInWorker(source: Screenshot, project: Project, onProgress: (n: number) => void, signal: AbortSignal) {
  const image = await (await fetch(source.url, { signal })).blob()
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
    worker.postMessage({ image, project, size: { width: source.width, height: source.height } })
  })
}

export async function exportImage(source: Screenshot, project: Project, format: Format, onProgress: (n: number) => void, signal: AbortSignal) {
  signal.throwIfAborted()
  if (format === 'svg') return new Blob([makeSvg(source, project)], { type: 'image/svg+xml;charset=utf-8' })
  if (format === 'mp4') {
    const { exportMp4 } = await import('./mp4.ts')
    return exportMp4(source, project, onProgress, signal)
  }
  if (format === 'png') {
    const frame = fitFrame(source)
    const { canvas, context } = canvasFor(frame)
    drawFrame(context, source.element, frame, project, buildTimeline(project.points))
    return new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG unavailable'))))
  }
  if (typeof OffscreenCanvas !== 'undefined' && typeof Worker !== 'undefined') {
    try {
      return await gifInWorker(source, project, onProgress, signal)
    } catch {
      signal.throwIfAborted()
      onProgress(0)
    }
  }
  const { encodeGif } = await import('./gif.ts')
  const { context } = canvasFor(fitFrame(source, 540), true)
  const bytes = await encodeGif(source.element, source, project, context, onProgress, signal)
  return new Blob([bytes], { type: 'image/gif' })
}
