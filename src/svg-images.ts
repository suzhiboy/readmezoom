import type { Screenshot } from './input.ts'
import type { Shot } from './tour.ts'

const presets = {
  balanced: { maxEdge: 1400, jpegQuality: 0.86 },
  compact: { maxEdge: 1000, jpegQuality: 0.72 },
}

export type SvgQuality = 'lossless' | keyof typeof presets

function dataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

async function smallerImage(source: Screenshot, preset: keyof typeof presets, signal: AbortSignal) {
  const { maxEdge, jpegQuality } = presets[preset]
  const scale = Math.min(1, maxEdge / Math.max(source.width, source.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(source.width * scale))
  canvas.height = Math.max(1, Math.round(source.height * scale))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return source.url
  context.imageSmoothingQuality = 'high'
  context.drawImage(source.element, 0, 0, canvas.width, canvas.height)

  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
  let type = 'image/jpeg'
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] < 255) {
      if (scale === 1) return source.url
      type = 'image/png'
      break
    }
  }

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, jpegQuality))
  signal.throwIfAborted()
  if (!blob || blob.type !== type) return source.url
  const encoded = await dataUrl(blob)
  return encoded.length < source.url.length ? encoded : source.url
}

export async function compressSvgImages(shots: Shot<Screenshot>[], preset: keyof typeof presets, onProgress: (n: number) => void, signal: AbortSignal) {
  const compressed: Shot<Screenshot>[] = []
  for (const { source, points } of shots) {
    signal.throwIfAborted()
    const url = await smallerImage(source, preset, signal)
    signal.throwIfAborted()
    // Keep the original dimensions for the tour layout. Only the embedded raster changes.
    compressed.push({ source: { ...source, url }, points })
    onProgress(compressed.length / shots.length)
  }
  return compressed
}
