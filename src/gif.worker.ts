import { encodeGif } from './gif.ts'
import { fitFrame } from './scene.ts'
import type { Project, Size } from './scene.ts'

self.onmessage = async ({ data }: MessageEvent<{ image: Blob; size: Size; project: Project }>) => {
  try {
    const image = await createImageBitmap(data.image)
    try {
      const frame = fitFrame(data.size, 540)
      const canvas = new OffscreenCanvas(frame.totalWidth, frame.totalHeight)
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!context) throw new Error('Canvas unavailable')
      const bytes = await encodeGif(image, data.size, data.project, context,
        progress => self.postMessage({ progress }))
      self.postMessage({ bytes }, { transfer: [bytes.buffer] })
    } finally {
      image.close()
    }
  } catch {
    self.postMessage({ error: true })
  }
}
