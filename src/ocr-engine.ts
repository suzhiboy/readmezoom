import { createWorker, OEM, PSM } from 'tesseract.js'
import type { OcrJob } from './ocr.ts'

export async function runOcr(job: OcrJob, onRecognizing: () => void, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const assets = new URL(job.assets)
  let reportError: (error: unknown) => void = () => {}
  const workerError = new Promise<never>((_, reject) => { reportError = reject })
  const startingWorker = createWorker(job.language.split('+'), OEM.LSTM_ONLY, {
    workerPath: new URL('worker.min.js', assets).href,
    corePath: assets.href,
    langPath: assets.href.replace(/\/$/, ''),
    workerBlobURL: false,
    cacheMethod: 'none',
    errorHandler: reportError,
  })
  // Some initialization errors reach errorHandler without settling createWorker.
  const worker = await Promise.race([startingWorker, workerError])
  const terminate = () => { void worker.terminate() }
  try {
    signal?.throwIfAborted()
    signal?.addEventListener('abort', terminate, { once: true })
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT })
    signal?.throwIfAborted()
    onRecognizing()
    const { data: { blocks } } = await worker.recognize(job.image, {}, { text: false, blocks: true })
    signal?.throwIfAborted()
    return (blocks ?? []).flatMap(block => block.paragraphs.flatMap(paragraph =>
      paragraph.lines.map(({ text, confidence, bbox }) => ({ text, confidence, bbox }))))
  } finally {
    signal?.removeEventListener('abort', terminate)
    await worker.terminate()
  }
}
