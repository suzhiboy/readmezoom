import { GIFEncoder, applyPalette, quantize } from 'gifenc'
import { drawTourFrame, tourGifSamples, tourOverlay } from './render.ts'
import { fitFrame } from './scene.ts'
import type { Size, Theme } from './scene.ts'
import { buildTour } from './tour.ts'
import type { Shot } from './tour.ts'

export async function encodeGif(
  shots: Shot<Size & { element: CanvasImageSource }>[], theme: Theme,
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  onProgress: (value: number) => void, signal?: AbortSignal,
) {
  const frame = fitFrame(shots[0].source, 540)
  const tour = buildTour(shots)
  const frames = tourGifSamples(tour)
  const overlay = tourOverlay(frame, shots.length)
  const gif = GIFEncoder()
  for (const [index, sample] of frames.entries()) {
    signal?.throwIfAborted()
    drawTourFrame(context, shots, frame, theme, tour, sample.time, overlay)
    const { data } = context.getImageData(0, 0, frame.totalWidth, frame.totalHeight)
    const palette = quantize(data, 128)
    gif.writeFrame(applyPalette(data, palette), frame.totalWidth, frame.totalHeight, {
      palette, delay: sample.delay,
    })
    onProgress((index + 1) / frames.length)
    if (signal && index % 2 === 0) await new Promise(resolve => setTimeout(resolve, 0))
  }
  gif.finish()
  return gif.bytes()
}
