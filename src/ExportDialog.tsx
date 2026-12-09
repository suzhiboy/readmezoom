import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Clipboard, Download, FileImage, Film, Image, Video, X } from 'lucide-react'
import { exportFilename, exportImage, toMarkdown } from './export.ts'
import type { Format } from './export.ts'
import { downloadFile } from './input.ts'
import type { Screenshot } from './input.ts'
import type { Language, messages } from './i18n.ts'
import type { Theme } from './scene.ts'
import type { SvgQuality } from './svg-images.ts'
import type { Shot } from './tour.ts'

export type Copy = typeof messages.en
const formatIcons = { svg: Film, gif: FileImage, mp4: Video, png: Image }
const siteUrl = import.meta.env.VITE_PUBLIC_EDITOR_URL ||
  (location.hostname.endsWith('.github.io') ? new URL('./', location.href).href : undefined)
const repository = import.meta.env.VITE_REPOSITORY_URL

export function ExportDialog({ shots, theme, lang, words, onClose }: {
  shots: Shot<Screenshot>[]; theme: Theme; lang: Language; words: Copy; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const job = useRef<AbortController | null>(null)
  const snippet = useRef<HTMLTextAreaElement>(null)
  const [format, setFormat] = useState<Format>(shots.length > 1 || shots[0].points.length ? 'svg' : 'png')
  const [svgQuality, setSvgQuality] = useState<SvgQuality>('lossless')
  const [name, setName] = useState('readme-demo')
  const [alt, setAlt] = useState('')
  const [assetFolder, setAssetFolder] = useState('')
  const [credit, setCredit] = useState(false)
  const [staticFallback, setStaticFallback] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [status, setStatus] = useState('')
  const [hasExportResult, setHasExportResult] = useState(false)
  const [mp4Unavailable, setMp4Unavailable] = useState(() => typeof VideoEncoder === 'undefined')
  const file = exportFilename(name, format)
  const staticFile = exportFilename(name, 'png')
  const canUseFallback = format === 'svg' || format === 'gif'
  const useFallback = staticFallback && canUseFallback
  const feedbackTemplate = lang === 'zh' ? 'first-use-zh.yml' : 'first-use.yml'
  const markdown = toMarkdown(file, alt.trim() || (format === 'mp4' ? words.videoLinkDefault : words.imageAltDefault), {
    assetFolder, creditUrl: credit ? siteUrl : undefined, staticFile: useFallback ? staticFile : undefined,
  })

  useEffect(() => {
    dialog.current?.showModal()
    return () => job.current?.abort()
  }, [])

  const download = async (target = format) => {
    if (job.current) return
    const controller = new AbortController()
    job.current = controller
    setStatus('')
    setProgress(0)
    try {
      const blob = await exportImage(shots, theme, target, setProgress, controller.signal, svgQuality)
      if (!controller.signal.aborted) {
        downloadFile(blob, exportFilename(name, target))
        setStatus(words.ready)
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        if (target === 'mp4' && error instanceof DOMException && error.name === 'NotSupportedError') {
          setMp4Unavailable(true)
          setStatus(words.mp4Unavailable)
        } else setStatus(words.failed)
      }
    } finally {
      job.current = null
      if (dialog.current?.open) {
        setProgress(null)
        if (!controller.signal.aborted) setHasExportResult(true)
      }
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(markdown)
      setStatus(words.copied)
    } catch {
      snippet.current?.select()
      setStatus(words.clipboardFailed)
    }
  }

  return <dialog className="dialog" ref={dialog} onClose={onClose} aria-labelledby="export-title">
    <div className="dialog-heading">
      <div><h2 id="export-title">{words.exportTitle}</h2><p>{format === 'mp4' ? words.exportVideoHelp : words.exportHelp}</p></div>
      <button type="button" className="icon-btn" title={words.close} aria-label={words.close} onClick={() => dialog.current?.close()}><X size={19} /></button>
    </div>
    <div className="export-formats" role="group" aria-label={words.export}>
      {(Object.keys(formatIcons) as Format[]).map(item => {
        const Icon = formatIcons[item]
        const unavailable = item === 'mp4' && mp4Unavailable
        return <button key={item} className={format === item ? 'format active' : 'format'}
          disabled={progress !== null || unavailable} aria-pressed={format === item}
          onClick={() => { setFormat(item); setStatus('') }}>
          <Icon size={17} /><strong>{item.toUpperCase()}</strong><small>{unavailable ? words.mp4Unavailable : words[item]}</small>
        </button>
      })}
    </div>
    <div className="export-fields">
      <label>{words.fileName}<input value={name} maxLength={80} onChange={event => setName(event.target.value)} disabled={progress !== null} /></label>
      <label>{format === 'mp4' ? words.videoLinkLabel : words.alt}<input value={alt} maxLength={160} onChange={event => setAlt(event.target.value)} /></label>
      <label className="asset-folder">{words.assetFolder}
        <input value={assetFolder} placeholder="assets" spellCheck={false} onChange={event => setAssetFolder(event.target.value)} />
      </label>
      {format === 'svg' && <div className="svg-quality">
        <label>{words.svgQuality}
          <select value={svgQuality} disabled={progress !== null} aria-describedby="svg-quality-help"
            onChange={event => { setSvgQuality(event.target.value as SvgQuality); setStatus('') }}>
            <option value="lossless">{words.svgLossless}</option>
            <option value="balanced">{words.svgBalanced}</option>
            <option value="compact">{words.svgCompact}</option>
          </select>
        </label>
        <p id="svg-quality-help">{words.svgQualityHelp}</p>
      </div>}
    </div>
    {siteUrl && <label className="checkbox"><input type="checkbox" checked={credit} onChange={event => setCredit(event.target.checked)} />{words.credit}</label>}
    {canUseFallback && <div className="fallback-option">
      <label className="checkbox"><input type="checkbox" checked={staticFallback}
        onChange={event => setStaticFallback(event.target.checked)} />{words.staticFallback}</label>
      {useFallback && <button className="button" disabled={progress !== null} onClick={() => download('png')}>{words.downloadStatic}</button>}
    </div>}
    <label className="snippet">{words.exportMarkdown}<textarea ref={snippet} readOnly rows={useFallback ? 4 : credit ? 3 : 2} value={markdown} /></label>
    {format === 'svg' && <p className="export-note">{words.fallback}</p>}
    <div className="dialog-actions">
      <div role="status">{progress === null ? status : `${words.preparing} ${Math.round(progress * 100)}%`}</div>
      {progress !== null && <button className="button" onClick={() => job.current?.abort()}>{words.cancel}</button>}
      <button className="button" onClick={copy}><Clipboard size={16} />{words.copy}</button>
      <button className="button primary" disabled={progress !== null || (format === 'mp4' && mp4Unavailable)}
        onClick={() => download()}><Download size={16} />{words.download}</button>
    </div>
    {repository && hasExportResult && progress === null &&
      <a className="dialog-link" href={`${repository.replace(/\/+$/, '')}/issues/new?template=${feedbackTemplate}`} target="_blank" rel="noopener">
        {words.exportFeedback}<ArrowUpRight size={14} />
      </a>}
  </dialog>
}
