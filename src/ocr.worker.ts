import { createWorker, OEM, PSM } from 'tesseract.js'
import type { OcrJob, OcrReply } from './ocr.ts'

const reply = (message: OcrReply) => self.postMessage(message)

self.onmessage = async ({ data }: MessageEvent<OcrJob>) => {
  const assets = new URL(data.assets)
  try {
    const worker = await createWorker(data.language.split('+'), OEM.LSTM_ONLY, {
      workerPath: new URL('worker.min.js', assets).href,
      corePath: assets.href,
      langPath: assets.href.replace(/\/$/, ''),
      workerBlobURL: false,
      cacheMethod: 'none',
      errorHandler: () => reply({ type: 'error' }),
    })
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT })
    reply({ type: 'recognizing' })
    const { data: { blocks } } = await worker.recognize(data.image, {}, { text: false, blocks: true })
    const lines = (blocks ?? []).flatMap(block => block.paragraphs.flatMap(paragraph =>
      paragraph.lines.map(({ text, confidence, bbox }) => ({ text, confidence, bbox }))))
    reply({ type: 'result', lines })
  } catch {
    reply({ type: 'error' })
  }
}
