import { useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import type { Copy } from './ExportDialog.tsx'
import { suggestFocusPoints } from './focus-suggestions.ts'
import type { RecognizedLine } from './focus-suggestions.ts'
import type { Language } from './i18n.ts'
import type { Screenshot } from './input.ts'
import { recognizeScreenshot } from './ocr.ts'
import type { OcrLanguage } from './ocr.ts'
import { maxPoints } from './scene.ts'
import type { Focus } from './scene.ts'

type Analysis = {
  source: Screenshot
  result: 'loading' | 'recognizing' | 'failed' | 'timeout' | RecognizedLine[]
}

export function FocusSuggestions({ source, points, lang, words, onApply }: {
  source: Screenshot; points: Focus[]; lang: Language; words: Copy; onApply: (points: Focus[]) => void
}) {
  const [language, setLanguage] = useState<OcrLanguage>(lang === 'zh' ? 'eng+chi_sim' : 'eng')
  const [analysis, setAnalysis] = useState<Analysis>()
  const [excluded, setExcluded] = useState<string[]>([])
  const request = useRef<AbortController | null>(null)
  const result = analysis?.source === source ? analysis.result : undefined
  const busy = result === 'loading' || result === 'recognizing'
  const retry = result === 'failed' || result === 'timeout'
  const available = maxPoints - points.length
  const suggestions = Array.isArray(result) ? suggestFocusPoints(result, source, points, Math.min(3, available)) : []
  const chosen = suggestions.filter(point => !excluded.includes(point.label))

  useEffect(() => () => request.current?.abort(), [source])

  const analyze = async () => {
    const controller = new AbortController()
    request.current = controller
    setExcluded([])
    setAnalysis({ source, result: 'loading' })
    try {
      const lines = await recognizeScreenshot(source, language, controller.signal, () => {
        if (!controller.signal.aborted) setAnalysis({ source, result: 'recognizing' })
      })
      if (!controller.signal.aborted) setAnalysis({ source, result: lines })
    } catch (error) {
      if (!controller.signal.aborted) setAnalysis({
        source, result: error instanceof DOMException && error.name === 'TimeoutError' ? 'timeout' : 'failed',
      })
    } finally {
      if (request.current === controller) request.current = null
    }
  }

  const cancel = () => {
    request.current?.abort()
    setAnalysis(undefined)
  }

  return <div className="focus-suggestions">
    <p>{words.suggestHelp}</p>
    <label className="ocr-language">{words.suggestLanguage}
      <select value={language} disabled={busy} onChange={event => {
        setLanguage(event.target.value as OcrLanguage)
        setAnalysis(undefined)
      }}>
        <option value="eng">English</option>
        <option value="eng+chi_sim">简体中文 + English</option>
      </select>
    </label>
    {busy ? <button type="button" className="button subtle" onClick={cancel}>{words.suggestCancel}</button> :
      <button type="button" className="button subtle" disabled={!available} onClick={() => void analyze()}>
        <Sparkles size={15} aria-hidden="true" />{retry ? words.suggestRetry : words.suggestPoints}
      </button>}
    <div role="status" className="suggest-status">
      {result === 'loading' ? words.suggestLoading : result === 'recognizing' ? words.suggestWorking :
        result === 'timeout' ? words.suggestTimeout : result === 'failed' ? words.suggestFailed :
        Array.isArray(result) && !suggestions.length ? words.suggestEmpty : ''}
    </div>
    {suggestions.length > 0 && <div className="suggest-results">
      {suggestions.map(point => <label key={point.label} className="checkbox">
        <input type="checkbox" checked={!excluded.includes(point.label)} onChange={event => {
          setExcluded(event.target.checked ? excluded.filter(label => label !== point.label) : [...excluded, point.label])
        }} />{point.label}
      </label>)}
      <button type="button" className="button" disabled={!chosen.length} onClick={() => {
        onApply(chosen)
        setAnalysis(undefined)
      }}>{words.suggestApply}</button>
    </div>}
  </div>
}
