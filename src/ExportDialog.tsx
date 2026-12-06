import { useEffect, useRef, useState } from 'react'
import { Clipboard, Download, FileImage, Film, Image, X } from 'lucide-react'
import { exportFilename, exportImage, toMarkdown } from './export.ts'
import type { Format } from './export.ts'
import { downloadFile } from './input.ts'
import type { Screenshot } from './input.ts'
import type { messages } from './i18n.ts'
import type { Project } from './scene.ts'

export type Copy = typeof messages.en
const formatIcons = { svg: Film, gif: FileImage, png: Image }
const siteUrl = import.meta.env.VITE_PUBLIC_EDITOR_URL ||
  (location.hostname.endsWith('.github.io') ? new URL('./', location.href).href : undefined)

export function ExportDialog({ source, project, words, onClose }: {
  source: Screenshot; project: Project; words: Copy; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const job = useRef<AbortController | null>(null)
  const snippet = useRef<HTMLTextAreaElement>(null)
  const [format, setFormat] = useState<Format>(project.points.length ? 'svg' : 'png')
  const [name, setName] = useState('readme-demo')
  const [alt, setAlt] = useState('')
  const [credit, setCredit] = useState(false)
  const [staticFallback, setStaticFallback] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [status, setStatus] = useState('')
  const file = exportFilename(name, format)
  const staticFile = exportFilename(name, 'png')
  const useFallback = staticFallback && format !== 'png'
  const markdown = toMarkdown(file, alt, credit ? siteUrl : undefined, useFallback ? staticFile : undefined)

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
      const blob = await exportImage(source, project, target, setProgress, controller.signal)
      if (!controller.signal.aborted) {
        downloadFile(blob, exportFilename(name, target))
        setStatus(words.ready)
      }
    } catch {
      if (!controller.signal.aborted) setStatus(words.failed)
    } finally {
      job.current = null
      if (dialog.current?.open) setProgress(null)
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
      <div><h2 id="export-title">{words.exportTitle}</h2><p>{words.exportHelp}</p></div>
      <button type="button" className="icon-btn" title={words.close} aria-label={words.close} onClick={() => dialog.current?.close()}><X size={19} /></button>
    </div>
    <div className="export-formats" role="group" aria-label={words.export}>
      {(Object.keys(formatIcons) as Format[]).map(item => {
        const Icon = formatIcons[item]
        return <button key={item} className={format === item ? 'format active' : 'format'}
          disabled={progress !== null} aria-pressed={format === item} onClick={() => setFormat(item)}>
          <Icon size={17} /><strong>{item.toUpperCase()}</strong><small>{words[item]}</small>
        </button>
      })}
    </div>
    <div className="export-fields">
      <label>{words.fileName}<input value={name} maxLength={80} onChange={event => setName(event.target.value)} disabled={progress !== null} /></label>
      <label>{words.alt}<input value={alt} maxLength={160} onChange={event => setAlt(event.target.value)} /></label>
    </div>
    {siteUrl && <label className="checkbox"><input type="checkbox" checked={credit} onChange={event => setCredit(event.target.checked)} />{words.credit}</label>}
    {format !== 'png' && <div className="fallback-option">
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
      <button className="button primary" disabled={progress !== null} onClick={() => download()}><Download size={16} />{words.download}</button>
    </div>
  </dialog>
}
