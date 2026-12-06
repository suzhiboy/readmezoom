import { encodeGif } from './gif.ts'
import { fitFrame } from './scene.ts'
import type { Focus, Size, Theme } from './scene.ts'
import type { Shot } from './tour.ts'

type GifJob = { shots: { image: Blob; size: Size; points: Focus[] }[]; theme: Theme }

self.onmessage = async ({ data }: MessageEvent<GifJob>) => {
  const shots: Shot<Size & { element: ImageBitmap }>[] = []
  try {
    for (const { image, size, points } of data.shots) {
      shots.push({ source: { ...size, element: await createImageBitmap(image) }, points })
    }
    const frame = fitFrame(shots[0].source, 540)
    const canvas = new OffscreenCanvas(frame.totalWidth, frame.totalHeight)
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('Canvas unavailable')
    const bytes = await encodeGif(shots, data.theme, context, progress => self.postMessage({ progress }))
    self.postMessage({ bytes }, { transfer: [bytes.buffer] })
  } catch {
    self.postMessage({ error: true })
  } finally {
    for (const shot of shots) shot.source.element.close()
  }
}
