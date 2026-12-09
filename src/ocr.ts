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
    const run = new AbortController()
    // WebView2 serves bundled resources to workers created directly by the app window.
    const worker = import.meta.env.MODE === 'desktop' ? null :
      new Worker(new URL('./ocr.worker.ts', import.meta.url), { type: 'module' })
    const stop = () => {
      clearTimeout(deadline)
      signal.removeEventListener('abort', abort)
      run.abort()
      worker?.terminate()
    }
    const fail = (reason: unknown) => { stop(); reject(reason) }
    const finish = (lines: RecognizedLine[]) => { stop(); resolve(lines) }
    const abort = () => fail(signal.reason)
    const timeout = () => fail(new DOMException('OCR phase timed out', 'TimeoutError'))
    const recognizing = () => {
      if (run.signal.aborted) return
      clearTimeout(deadline)
      deadline = setTimeout(timeout, phaseTimeout)
      onRecognizing()
    }
    let deadline = setTimeout(timeout, phaseTimeout)
    signal.addEventListener('abort', abort, { once: true })

    const job: OcrJob = { image: source.url, language, assets: new URL('./ocr/', document.baseURI).href }
    if (worker) {
      worker.onmessage = ({ data }: MessageEvent<OcrReply>) => {
        if (data.type === 'recognizing') recognizing()
        else if (data.type === 'result') finish(data.lines)
        else fail(new Error('OCR worker failed'))
      }
      worker.onerror = () => fail(new Error('OCR worker failed'))
      worker.onmessageerror = () => fail(new Error('Unreadable OCR result'))
      worker.postMessage(job)
    } else {
      void import('./ocr-engine.ts').then(({ runOcr }) => runOcr(job, recognizing, run.signal)).then(finish, fail)
    }
  })
}
