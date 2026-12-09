import type { Screenshot } from './input.ts'
import type { RecognizedLine } from './focus-suggestions.ts'

export type OcrLanguage = 'eng' | 'eng+chi_sim'
export type OcrJob = { image: string; language: OcrLanguage; assets: string }
export type OcrReply = { type: 'recognizing' } | { type: 'result'; lines: RecognizedLine[] } | { type: 'error' }

const phaseTimeout = 30_000

export function recognizeScreenshot(
  source: Screenshot, language: OcrLanguage, signal: AbortSignal, onRecognizing: () => void,
): Promise<RecognizedLine[]> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    // The outer worker owns Tesseract's worker even while createWorker is pending.
    const worker = new Worker(new URL('./ocr.worker.ts', import.meta.url), { type: 'module' })
    const stop = () => {
      clearTimeout(deadline)
      signal.removeEventListener('abort', abort)
      worker.terminate()
    }
    const fail = (reason: unknown) => { stop(); reject(reason) }
    const abort = () => fail(signal.reason)
    const timeout = () => fail(new DOMException('OCR phase timed out', 'TimeoutError'))
    let deadline = setTimeout(timeout, phaseTimeout)
    signal.addEventListener('abort', abort, { once: true })

    worker.onmessage = ({ data }: MessageEvent<OcrReply>) => {
      if (data.type === 'recognizing') {
        clearTimeout(deadline)
        deadline = setTimeout(timeout, phaseTimeout)
        onRecognizing()
      } else if (data.type === 'result') {
        stop()
        resolve(data.lines)
      } else fail(new Error('OCR worker failed'))
    }
    worker.onerror = () => fail(new Error('OCR worker failed'))
    worker.onmessageerror = () => fail(new Error('Unreadable OCR result'))
    const job: OcrJob = { image: source.url, language, assets: new URL('./ocr/', document.baseURI).href }
    worker.postMessage(job)
  })
}
