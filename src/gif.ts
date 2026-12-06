import { GIFEncoder, applyPalette, quantize } from 'gifenc'
import { drawFrame, gifSamples } from './render.ts'
import { buildTimeline, fitFrame } from './scene.ts'
import type { Project, Size } from './scene.ts'

export async function encodeGif(
  image: CanvasImageSource, size: Size, project: Project,
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  onProgress: (value: number) => void, signal?: AbortSignal,
) {
  const frame = fitFrame(size, 540)
  const timeline = buildTimeline(project.points)
  const frames = gifSamples(timeline)
  const gif = GIFEncoder()
  for (const [index, sample] of frames.entries()) {
    signal?.throwIfAborted()
    drawFrame(context, image, frame, project, timeline, sample.time)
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
