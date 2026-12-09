import { runOcr } from './ocr-engine.ts'
import type { OcrJob, OcrReply } from './ocr.ts'

const reply = (message: OcrReply) => self.postMessage(message)

self.onmessage = async ({ data }: MessageEvent<OcrJob>) => {
  try {
    const lines = await runOcr(data, () => reply({ type: 'recognizing' }))
    reply({ type: 'result', lines })
  } catch {
    reply({ type: 'error' })
  }
}
