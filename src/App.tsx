import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, DragEvent } from 'react'
import {
  ArrowDown, ArrowUp, CircleHelp, Crosshair, Download, FolderOpen, Github,
  ImagePlus, LockKeyhole, MousePointer2, PanelsTopLeft, Pause, Play, RotateCcw,
  Save, Sparkles, Trash2, X,
} from 'lucide-react'
import { ExportDialog } from './ExportDialog.tsx'
import { ExamplesDialog } from './ExamplesDialog.tsx'
import { defaultExample, exampleFromUrl, exampleLink, exampleProject, examples } from './examples.ts'
import type { ExampleId } from './examples.ts'
import { languageFromUrl, messages } from './i18n.ts'
import type { Language } from './i18n.ts'
import { downloadFile, screenshotFrom } from './input.ts'
import type { Screenshot } from './input.ts'
import { buildTimeline, maxPoints, parseProject, themes } from './scene.ts'
import type { Focus, Project, Theme } from './scene.ts'
import { Stage } from './Stage.tsx'

const assetBase = import.meta.env.BASE_URL
const repository = import.meta.env.VITE_REPOSITORY_URL

function getLanguage(): Language {
  const urlLanguage = languageFromUrl(new URL(location.href))
  if (urlLanguage) return urlLanguage
  try { return localStorage.getItem('readmezoom-language') === 'zh' ? 'zh' : 'en' }
  catch { return 'en' }
}

export function App() {
  const [lang, setLanguage] = useState<Language>(getLanguage)
  const words = messages[lang]
  const [source, setSource] = useState<Screenshot | null>(null)
  const [project, setProject] = useState<Project>(() => exampleProject(defaultExample, lang))
  const [selected, setSelected] = useState(0)
  const [keep, setKeep] = useState(false)
  const [preview, setPreview] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [exportOpen, setExportOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('')
  const timeline = useMemo(() => buildTimeline(project.points), [project.points])
  const fileInput = useRef<HTMLInputElement>(null)
  const projectInput = useRef<HTMLInputElement>(null)
  const guide = useRef<HTMLDialogElement>(null)
  const gallery = useRef<HTMLDialogElement>(null)
  const loadSequence = useRef(0)
  const dragDepth = useRef(0)
  const timeRef = useRef(0)
  const mounted = useRef(false)
  const point = project.points[selected]

  const seek = useCallback((next: number) => {
    timeRef.current = next
    setTime(next)
  }, [])

  const editMode = useCallback(() => {
    setPlaying(false)
    setPreview(false)
    seek(0)
  }, [seek])

  const loadScreenshot = useCallback(async (input: File | ExampleId) => {
    const id = ++loadSequence.current
    const example = typeof input === 'string' ? examples[input] : null
    setLoading(true)
    setStatus('')
    try {
      const next = typeof input === 'string'
        ? await screenshotFrom(`${assetBase}${examples[input].asset}`, examples[input].name)
        : await screenshotFrom(input, input.name || 'screenshot.png')
      if (id !== loadSequence.current) return
      setSource(next)
      if (typeof input === 'string') {
        setProject(exampleProject(input, lang))
        setKeep(false)
        setSelected(0)
      } else if (!keep) {
        setProject(current => ({ ...current, points: [] }))
        setSelected(-1)
      }
      history.replaceState(null, '', exampleLink(new URL(location.href), typeof input === 'string' ? input : null))
      editMode()
    } catch {
      if (id === loadSequence.current) setStatus(example ? words.exampleUnavailable : words.invalidImage)
    } finally {
      if (id === loadSequence.current) setLoading(false)
    }
  }, [keep, editMode, lang, words])

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true
      void loadScreenshot(exampleFromUrl(new URL(location.href)))
    }
  }, [loadScreenshot])

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  }, [lang])

  const changeLanguage = () => {
    const next = lang === 'en' ? 'zh' : 'en'
    setLanguage(next)
    try { localStorage.setItem('readmezoom-language', next) } catch { /* private browsing */ }
    const url = new URL(location.href)
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', next)
      history.replaceState(history.state, '', url)
    }
  }

  const modalOpen = () => exportOpen || guide.current?.open || gallery.current?.open

  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      if (exportOpen || guide.current?.open || gallery.current?.open) return
      const file = Array.from(event.clipboardData?.files ?? [])[0]
      if (!file) return
      event.preventDefault()
      void loadScreenshot(file)
    }
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  }, [loadScreenshot, exportOpen])

  useEffect(() => {
    if (!playing) return
    const start = performance.now()
    const initial = timeRef.current
    let requestId: number
    const tick = (now: number) => {
      seek((initial + (now - start) / 1000) % timeline.duration)
      requestId = requestAnimationFrame(tick)
    }
    requestId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(requestId)
  }, [playing, seek, timeline.duration])

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => { if (motion.matches) setPlaying(false) }
    motion.addEventListener('change', onChange)
    return () => motion.removeEventListener('change', onChange)
  }, [])

  const addPoint = (x: number, y: number) => {
    if (project.points.length >= maxPoints) {
      setStatus(words.tooMany)
      return
    }
    setStatus('')
    setSelected(project.points.length)
    setProject({ ...project, points: [...project.points, { x, y, label: '', zoom: 1.8, hold: 1.25 }] })
  }
  const changePoint = (change: Partial<Focus>) => {
    editMode()
    setProject({ ...project, points: project.points.map((focus, index) => index === selected ? { ...focus, ...change } : focus) })
  }
  const movePoint = (offset: number) => {
    editMode()
    const points = [...project.points]
    const target = selected + offset
    const moved = points[selected]
    points[selected] = points[target]
    points[target] = moved
    setProject({ ...project, points })
    setSelected(target)
  }
  const removePoint = () => {
    editMode()
    const points = project.points.filter((_, index) => index !== selected)
    setProject({ ...project, points })
    setSelected(Math.min(selected, points.length - 1))
    setStatus('')
  }
  const selectPoint = (index: number) => {
    setSelected(index)
    editMode()
  }
  const toggle = () => {
    if (!source || !project.points.length) return
    setPreview(true)
    setPlaying(!playing)
  }
  const saveProject = () => {
    downloadFile(new Blob([JSON.stringify(project, null, 2) + '\n'], { type: 'application/json' }), 'readmezoom-project.json')
    setStatus(words.saved)
  }
  const loadProject = async (file: File) => {
    try {
      if (file.size > 32_000) throw new Error('Project is too large')
      const next = parseProject(JSON.parse(await file.text()))
      setProject(next)
      setKeep(true)
      setSelected(next.points.length ? 0 : -1)
      editMode()
      setStatus(words.loaded)
    } catch { setStatus(words.invalidProject) }
  }
  const fileDrag = (event: DragEvent) => event.dataTransfer.types.includes('Files')
  const openImage = () => fileInput.current?.click()
  const ready = !!source && !loading
  return <div className="app" onDragEnter={event => {
    if (fileDrag(event) && !modalOpen()) {
      event.preventDefault()
      dragDepth.current++
      setDragging(true)
    }
  }} onDragOver={event => {
    if (fileDrag(event)) {
      event.preventDefault()
      event.dataTransfer.dropEffect = modalOpen() ? 'none' : 'copy'
    }
  }} onDragLeave={event => {
    if (!fileDrag(event)) return
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (!dragDepth.current) setDragging(false)
  }} onDrop={event => {
    if (!fileDrag(event)) return
    event.preventDefault()
    dragDepth.current = 0
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file && !modalOpen()) void loadScreenshot(file)
  }}>
    <header className="top-bar">
      <a href="./" className="brand"><img src={`${assetBase}mark.svg`} alt="" width="34" height="34" />ReadmeZoom</a>
      <div className="header-actions">
        {repository && <a className="icon-btn" href={repository} aria-label="GitHub" title="GitHub"><Github size={19} /></a>}
        <button className="icon-btn" title={words.guide} aria-label={words.guide} onClick={() => guide.current?.showModal()}><CircleHelp size={19} /></button>
        <button className="button locale" onClick={changeLanguage} lang={lang === 'en' ? 'zh-CN' : 'en'}>{lang === 'en' ? '中文' : 'English'}</button>
        <button className="button primary" disabled={!ready} onClick={() => { setPlaying(false); setExportOpen(true) }}><Download size={16} />{words.export}</button>
      </div>
    </header>
    <main className="workspace">
      <div className="intro">
        <div><h1>{words.intro}</h1><p>{words.subtitle}</p></div>
        <div className="intro-actions">
          <button className="button subtle" onClick={() => { setPlaying(false); gallery.current?.showModal() }}><Sparkles size={16} />{words.examples}</button>
          <button className="button" onClick={openImage}><ImagePlus size={16} />{source ? words.replace : words.importImage}</button>
        </div>
      </div>
      <div className="workbench">
        <section className="studio" aria-label={words.stage}>
          <div className="studio-toolbar">
            <div className="view-switch" role="group" aria-label={words.stage}>
              <button className={!preview ? 'current' : ''} aria-pressed={!preview} onClick={editMode}><MousePointer2 size={15} />{words.editor}</button>
              <button className={preview ? 'current' : ''} aria-pressed={preview} disabled={!ready}
                onClick={() => {
                  if (preview) return
                  setPreview(true)
                  if (project.points.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(true)
                }}><Play size={15} />{words.preview}</button>
            </div>
            {source && <span className="source-size">{source.width} × {source.height}</span>}
          </div>
          <div className="stage-wrap" aria-busy={loading}>
            <Stage source={source} project={project} words={words} timeline={timeline} time={time} preview={preview}
              selected={selected} onSelect={selectPoint} onPoint={addPoint} openImage={openImage} />
          </div>
          <div className="stage-footer">
            <span>{preview ? <PanelsTopLeft size={14} /> : <Crosshair size={14} />}
              {preview ? (project.points.length ? words.preview : words.noPoints) : words.addHint}</span>
            {source && <span className="file-label" title={source.name}>{source.name}</span>}
          </div>
          <section className="timeline" aria-label={words.timeline}>
            <div className="timeline-meta">
              <button className="play-btn" disabled={!ready || !project.points.length} title={playing ? words.pause : words.play}
                aria-label={playing ? words.pause : words.play} onClick={toggle}>{playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}</button>
              <button className="icon-btn" disabled={!ready || !project.points.length} title={words.restart} aria-label={words.restart}
                onClick={() => { setPlaying(false); setPreview(true); seek(0) }}><RotateCcw size={16} /></button>
              <span className="timeline-label">{words.timeline}</span>
              <span className="timer">{time.toFixed(1)}s <span>/ {timeline.duration.toFixed(1)}s</span></span>
            </div>
            <div className="track">
              <div className="track-zones" inert>
                <span className="lead" />
                {timeline.stops.map(stop => <span className="track-focus" key={stop.index}
                  style={{ left: `${stop.start / timeline.duration * 100}%`, width: `${(stop.end - stop.start) / timeline.duration * 100}%` }}>{stop.index + 1}</span>)}
              </div>
              <input type="range" aria-label={words.timeline} min="0" max={timeline.duration} step="any" value={time} disabled={!ready || !project.points.length}
                style={{ '--progress': `${time / timeline.duration * 100}%` } as CSSProperties}
                onChange={event => { setPlaying(false); setPreview(true); seek(Number(event.target.value)) }} />
            </div>
          </section>
        </section>
        <aside className="inspector" aria-label={words.focus}>
          <section className="panel focus-panel">
            <div className="panel-heading"><h2>{words.focus}</h2><span className="count">{project.points.length}</span></div>
            {project.points.length === 0 ? <p className="empty-list">{words.empty}</p> :
              <div className="point-list">
                {project.points.map((focus, index) => <button className={selected === index ? 'point active' : 'point'} key={index}
                  onClick={() => selectPoint(index)} aria-pressed={selected === index}>
                  <span className="point-number">{index + 1}</span>
                  <span className="point-name">{focus.label || `${words.point} ${index + 1}`}</span>
                  <span className="point-zoom">{focus.zoom.toFixed(1)}×</span>
                </button>)}
              </div>}
            {point && <div className="point-form">
              <label>{words.caption}
                <input value={point.label} maxLength={60} onChange={event => changePoint({ label: event.target.value })} placeholder={words.labelPlaceholder} />
              </label>
              <div className="slider-row">
                <label><span>{words.zoom}<output>{point.zoom.toFixed(1)}×</output></span>
                  <input type="range" value={point.zoom} min="1.2" max="3" step="0.1" onChange={event => changePoint({ zoom: +event.target.value })} />
                </label>
                <label><span>{words.hold}<output>{point.hold.toFixed(2)}s</output></span>
                  <input type="range" value={point.hold} min="0.5" max="3" step="0.25" onChange={event => changePoint({ hold: +event.target.value })} />
                </label>
              </div>
              <div className="point-actions">
                <button className="icon-btn" disabled={selected === 0} aria-label={words.up} title={words.up} onClick={() => movePoint(-1)}><ArrowUp size={15} /></button>
                <button className="icon-btn" disabled={selected === project.points.length - 1} aria-label={words.down} title={words.down} onClick={() => movePoint(1)}><ArrowDown size={15} /></button>
                <button className="icon-btn delete" aria-label={words.remove} title={words.remove} onClick={removePoint}><Trash2 size={15} /></button>
              </div>
            </div>}
          </section>
          <section className="panel style-panel">
            <div className="panel-heading"><h2>{words.style}</h2></div>
            <div className="themes">
              {(Object.keys(themes) as Theme[]).map(item => {
                const theme = themes[item]
                const color = 'end' in theme ? `linear-gradient(135deg, ${theme.background}, ${theme.end})` : theme.background
                return <button key={item} className={project.theme === item ? 'theme active' : 'theme'} aria-pressed={project.theme === item}
                  onClick={() => setProject({ ...project, theme: item })}>
                  <span className="swatch" style={{ background: color }}><span style={{ background: theme.matte, borderColor: theme.accent }} /></span>{words[item]}
                </button>
              })}
            </div>
          </section>
        </aside>
      </div>
      <footer className="workspace-footer">
        <span><LockKeyhole size={14} />{words.local}</span>
        <div className="project-actions">
          <label className="checkbox"><input type="checkbox" checked={keep} onChange={event => setKeep(event.target.checked)} />{words.keep}</label>
          <button className="icon-btn" aria-label={words.load} title={words.load} onClick={() => projectInput.current?.click()}><FolderOpen size={17} /></button>
          <button className="icon-btn" aria-label={words.save} title={words.save} onClick={saveProject}><Save size={16} /></button>
        </div>
      </footer>
    </main>
    <input ref={fileInput} type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label={words.importImage} onChange={event => {
      const file = event.target.files?.[0]
      event.target.value = ''
      if (file) void loadScreenshot(file)
    }} />
    <input ref={projectInput} type="file" hidden accept=".json,application/json" aria-label={words.load} onChange={event => {
      const file = event.target.files?.[0]
      event.target.value = ''
      if (file) void loadProject(file)
    }} />
    <div className={status ? 'toast' : 'sr-only'} role="status">{status && <>
      <span>{status}</span><button className="icon-btn" aria-label={words.close} onClick={() => setStatus('')}><X size={14} /></button>
    </>}</div>
    {dragging && <div className="drag-overlay"><ImagePlus size={34} /><strong>{words.drop}</strong></div>}
    {exportOpen && source && <ExportDialog source={source} project={project} words={words} onClose={() => setExportOpen(false)} />}
    <ExamplesDialog lang={lang} dialog={gallery} onChoose={id => void loadScreenshot(id)} />
    <dialog ref={guide} className="dialog guide" aria-labelledby="guide-title">
      <div className="dialog-heading"><h2 id="guide-title">{words.guide}</h2>
        <button className="icon-btn" aria-label={words.close} onClick={() => guide.current?.close()}><X size={19} /></button>
      </div>
      <ol><li>{words.how1}</li><li>{words.how2}</li><li>{words.how3}</li></ol>
      <p>{words.settingsHelp}</p>
    </dialog>
  </div>
}
