import type { Screenshot } from './input.ts'
import type { RecognizedLine } from './focus-suggestions.ts'

export type OcrLanguage = 'eng' | 'eng+chi_sim'

export async function recognizeScreenshot(source: Screenshot, language: OcrLanguage, signal: AbortSignal): Promise<RecognizedLine[]> {
  const { createWorker, OEM, PSM } = await import('tesseract.js')
  signal.throwIfAborted()
  const assets = new URL('./ocr/', document.baseURI)
  let reportWorkerError: (reason: unknown) => void = () => {}
  const workerError = new Promise<never>((_, reject) => { reportWorkerError = reject })
  const startingWorker = createWorker(language.split('+'), OEM.LSTM_ONLY, {
    workerPath: new URL('worker.min.js', assets).href,
    corePath: assets.href,
    langPath: assets.href.replace(/\/$/, ''),
    workerBlobURL: false,
    cacheMethod: 'none',
    errorHandler: reportWorkerError,
  })
  // Model-loading errors can reach the error handler before worker creation settles.
  const worker = await Promise.race([startingWorker, workerError])
  try {
    signal.throwIfAborted()
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT })
    const { data } = await worker.recognize(source.url, {}, { text: false, blocks: true })
    signal.throwIfAborted()
    return (data.blocks ?? []).flatMap(block => block.paragraphs.flatMap(paragraph => paragraph.lines))
  } finally {
    await worker.terminate()
  }
}
