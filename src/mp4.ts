import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_HIGH, canEncodeVideo } from 'mediabunny'
import type { Screenshot } from './input.ts'
import { drawTourFrame, tourOverlay } from './render.ts'
import { fitFrame } from './scene.ts'
import type { Theme } from './scene.ts'
import { buildTour } from './tour.ts'
import type { Shot } from './tour.ts'

const frameRate = 24
const even = (dimension: number) => Math.max(16, Math.ceil(dimension / 2) * 2)

export async function exportMp4(
  shots: Shot<Screenshot>[], theme: Theme, onProgress: (progress: number) => void, signal: AbortSignal,
) {
  signal.throwIfAborted()
  const imageFrame = fitFrame(shots[0].source)
  const width = even(imageFrame.totalWidth)
  const height = even(imageFrame.totalHeight)
  const canEncode = await canEncodeVideo('avc', { width, height, frameRate, quality: QUALITY_HIGH })
  signal.throwIfAborted()
  if (!canEncode) throw new DOMException('H.264 encoding is unavailable', 'NotSupportedError')

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) throw new Error('Canvas unavailable')

  const frame = { ...imageFrame, totalWidth: width, totalHeight: height }
  const tour = buildTour(shots)
  const frames = Math.ceil(tour.duration * frameRate)
  const overlay = tourOverlay(frame, shots.length)
  const target = new BufferTarget()
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target })
  const video = new CanvasSource(canvas, { codec: 'avc', quality: QUALITY_HIGH })
  output.addVideoTrack(video, { frameRate })
  const cancel = () => { void output.cancel().catch(() => {}) }
  signal.addEventListener('abort', cancel, { once: true })

  try {
    await output.start()
    for (let index = 0; index < frames; index++) {
      signal.throwIfAborted()
      const time = index / frameRate
      drawTourFrame(context, shots, frame, theme, tour, time, overlay)
      await video.add(time, 1 / frameRate)
      if (index % 6 === 0 || index === frames - 1) {
        onProgress((index + 1) / frames * 0.98)
        await new Promise(resolve => setTimeout(resolve, 0))
      }
    }
    signal.throwIfAborted()
    await output.finalize()
    signal.throwIfAborted()
    if (!target.buffer?.byteLength) throw new Error('Video output is empty')
    onProgress(1)
    return new Blob([target.buffer], { type: 'video/mp4' })
  } finally {
    signal.removeEventListener('abort', cancel)
    if (output.state !== 'finalized') await output.cancel().catch(() => {})
  }
}
