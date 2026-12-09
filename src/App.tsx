import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import type { CSSProperties, DragEvent } from 'react'
import {
  ArrowDown, ArrowUp, CircleHelp, Crosshair, Download, FolderOpen, Github,
  ImagePlus, LockKeyhole, MousePointer2, PanelsTopLeft, Pause, Play, RotateCcw,
  Redo2, Save, Sparkles, Trash2, Undo2, X,
} from 'lucide-react'
import { ExportDialog } from './ExportDialog.tsx'
import { ExamplesDialog } from './ExamplesDialog.tsx'
import { FocusSuggestions } from './FocusSuggestions.tsx'
import { editorHistory, initialHistory, updatePoints } from './editor-history.ts'
import type { EditorState } from './editor-history.ts'
import { exampleFromUrl, exampleLink, exampleShots, examples } from './examples.ts'
import type { ExampleId } from './examples.ts'
import { languageFromUrl, messages } from './i18n.ts'
import type { Language } from './i18n.ts'
import { downloadFile, screenshotFrom } from './input.ts'
import type { Screenshot } from './input.ts'
import { readProjectFile, serializeTour } from './project-file.ts'
import { buildTimeline, maxPoints, themes } from './scene.ts'
import type { Focus, Project, Theme } from './scene.ts'
import { SceneStrip } from './SceneStrip.tsx'
import { Stage } from './Stage.tsx'
import { TourPreview } from './TourPreview.tsx'
import { DesktopUpdate } from './DesktopUpdate.tsx'
import { buildTour, maxShots, tourFrameAt } from './tour.ts'
import type { Shot } from './tour.ts'

const assetBase = import.meta.env.BASE_URL
const repository = import.meta.env.VITE_REPOSITORY_URL

function getLanguage(): Language {
  const urlLanguage = languageFromUrl(new URL(location.href))
  if (urlLanguage) return urlLanguage
  try { return localStorage.getItem('readmezoom-language') === 'zh' ? 'zh' : 'en' }
  catch { return 'en' }
}

function withTour(next: Shot<Screenshot>[], theme: Theme, example: EditorState['example'] = null): EditorState {
  return {
    shots: next, theme, example, selectedShot: 0, pendingPoints: [],
    keep: false, selected: next[0].points.length ? 0 : -1,
  }
}

export function App() {
  const [lang, setLanguage] = useState<Language>(getLanguage)
  const words = messages[lang]
  const [edits, dispatch] = useReducer(editorHistory, initialHistory)
  const editor = edits.present
  const { shots, selectedShot, pendingPoints, theme, selected, keep, example } = editor
  const source = shots[selectedShot]?.source ?? null
  const points = shots[selectedShot]?.points ?? pendingPoints
  const project: Project = { version: 1, theme, points }
  const [preview, setPreview] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [exportOpen, setExportOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('')
  const tour = useMemo(() => buildTour(shots), [shots])
  const timeline = tour.scenes[selectedShot]?.timeline ?? buildTimeline(pendingPoints)
  const multiPreview = preview && shots.length > 1
  const shownShot = multiPreview ? tourFrameAt(tour, time).index : selectedShot
  const shownSource = shots[shownShot]?.source ?? null
  const fileInput = useRef<HTMLInputElement>(null)
  const imagePickMode = useRef<'replace' | 'new'>('replace')
  const addInput = useRef<HTMLInputElement>(null)
  const projectInput = useRef<HTMLInputElement>(null)
  const guide = useRef<HTMLDialogElement>(null)
  const gallery = useRef<HTMLDialogElement>(null)
  const loadSequence = useRef(0)
  const pointEditGroup = useRef<symbol | undefined>(undefined)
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

  const loadScreenshot = useCallback(async (input: File | ExampleId, mode: 'replace' | 'new' = 'replace', initial = false) => {
    const id = ++loadSequence.current
    const example = typeof input === 'string' ? examples[input] : null
    setLoading(true)
    setStatus('')
    try {
      if (typeof input === 'string') {
        const next = await Promise.all(exampleShots(input, lang).map(async ({ asset, name, points }) => ({
          source: await screenshotFrom(`${assetBase}${asset}`, name), points,
        })))
        if (id !== loadSequence.current) return
        const exampleTheme = examples[input].theme
        dispatch({ type: initial ? 'initialize' : 'edit', change: () => withTour(next, exampleTheme, { id: input, shots: next, theme: exampleTheme }) })
      } else {
        const next = await screenshotFrom(input, input.name || 'screenshot.png')
        if (id !== loadSequence.current) return
        dispatch({ type: 'edit', change: current => {
          if (mode === 'new') return withTour([{ source: next, points: [] }], 'minimal')
          const index = source ? current.shots.findIndex(shot => shot.source === source) : 0
          if (index < 0) return current
          const replacement = { source: next, points: current.keep ? current.shots[index]?.points ?? current.pendingPoints : [] }
          const nextShots = current.shots.length ? current.shots.map((shot, i) => i === index ? replacement : shot) : [replacement]
          return {
            ...current, shots: nextShots, example: null,
            selected: !current.keep && current.selectedShot === index ? -1 : current.selected,
          }
        } })
      }
      editMode()
    } catch {
      if (id === loadSequence.current) setStatus(example ? words.exampleUnavailable : words.invalidImage)
    } finally {
      if (id === loadSequence.current) setLoading(false)
    }
  }, [editMode, lang, source, words])

  const importScreenshots = useCallback(async (files: File[], mode: 'append' | 'new' = 'append') => {
    if ((mode === 'append' ? shots.length : 0) + files.length > maxShots) {
      setStatus(words.tooManyShots)
      return
    }
    const id = ++loadSequence.current
    setLoading(true)
    setStatus('')
    try {
      const next = await Promise.all(files.map(async file => ({
        source: await screenshotFrom(file, file.name || 'screenshot.png'), points: [],
      })))
      if (id !== loadSequence.current) return
      dispatch({ type: 'edit', change: current => mode === 'new' ? withTour(next, 'minimal') : {
        ...current, shots: [...current.shots, ...next], selectedShot: current.shots.length, selected: -1, example: null,
      } })
      editMode()
    } catch {
      if (id === loadSequence.current) setStatus(words.invalidImage)
    } finally {
      if (id === loadSequence.current) setLoading(false)
    }
  }, [shots.length, editMode, words])

  const importFromCanvas = useCallback((files: File[]) => {
    if (example?.shots === shots && example.theme === theme && !keep) {
      void importScreenshots(files, 'new')
    } else if (files.length > 1) void importScreenshots(files)
    else if (multiPreview) setStatus(words.editSceneFirst)
    else void loadScreenshot(files[0])
  }, [example, shots, theme, keep, importScreenshots, loadScreenshot, multiPreview, words.editSceneFirst])

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true
      void loadScreenshot(exampleFromUrl(new URL(location.href)), 'replace', true)
    }
  }, [loadScreenshot])

  useEffect(() => {
    if (example !== undefined) history.replaceState(null, '', exampleLink(new URL(location.href), example?.id ?? null))
  }, [example])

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

  const modalOpen = () => exportOpen || document.querySelector('dialog[open]') !== null

  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      if (exportOpen || document.querySelector('dialog[open]')) return
      const files = Array.from(event.clipboardData?.files ?? [])
      if (!files.length) return
      event.preventDefault()
      importFromCanvas(files)
    }
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  }, [exportOpen, importFromCanvas])

  useEffect(() => {
    if (!playing) return
    const start = performance.now()
    const initial = timeRef.current
    let requestId: number
    const tick = (now: number) => {
      seek((initial + (now - start) / 1000) % tour.duration)
      requestId = requestAnimationFrame(tick)
    }
    requestId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(requestId)
  }, [playing, seek, tour.duration])

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => { if (motion.matches) setPlaying(false) }
    motion.addEventListener('change', onChange)
    return () => motion.removeEventListener('change', onChange)
  }, [])

  const canUndo = !loading && edits.past.length > 0
  const canRedo = !loading && edits.future.length > 0
  const restoreEdit = useCallback((direction: 'undo' | 'redo') => {
    if (!(direction === 'undo' ? canUndo : canRedo)) return
    dispatch({ type: direction })
    setStatus('')
    editMode()
  }, [canUndo, canRedo, editMode])

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.altKey || (!event.ctrlKey && !event.metaKey)) return
      const key = event.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      if (exportOpen || document.querySelector('dialog[open]')) return
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable ||
          target.matches('textarea, select, input:not([type="range"]):not([type="checkbox"])'))) return
      event.preventDefault()
      restoreEdit(key === 'y' || event.shiftKey ? 'redo' : 'undo')
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [exportOpen, restoreEdit])

  const addPoint = (x: number, y: number) => {
    if (project.points.length >= maxPoints) {
      setStatus(words.tooMany)
      return
    }
    setStatus('')
    dispatch({ type: 'edit', change: current => updatePoints(current, [...points, { x, y, label: '', zoom: 1.8, hold: 1.25 }], points.length) })
  }
  const changePoint = (index: number, change: Partial<Focus>, group?: symbol) => {
    const previous = points[index]
    if (!previous || !Object.entries(change).some(([key, value]) => previous[key as keyof Focus] !== value)) return
    editMode()
    const next = points.map((focus, i) => i === index ? { ...focus, ...change } : focus)
    dispatch({ type: 'edit', group, change: current => updatePoints(current, next, index) })
  }
  const editPointField = {
    onFocus: () => { pointEditGroup.current = Symbol() },
    onBlur: () => { pointEditGroup.current = undefined },
  }
  const movePoint = (offset: number) => {
    editMode()
    const points = [...project.points]
    const target = selected + offset
    const moved = points[selected]
    points[selected] = points[target]
    points[target] = moved
    dispatch({ type: 'edit', change: current => updatePoints(current, points, target) })
  }
  const removePoint = () => {
    editMode()
    const points = project.points.filter((_, index) => index !== selected)
    dispatch({ type: 'edit', change: current => updatePoints(current, points, Math.min(selected, points.length - 1)) })
    setStatus('')
  }
  const selectPoint = (index: number) => {
    dispatch({ type: 'select', change: current => ({ ...current, selected: index }) })
    editMode()
  }
  const canPlay = shots.length > 1 || points.length > 0
  const toggle = () => {
    if (!source || !canPlay) return
    setPreview(true)
    setPlaying(!playing)
  }
  const saveProject = () => {
    downloadFile(new Blob([JSON.stringify(project, null, 2) + '\n'], { type: 'application/json' }), 'readmezoom-project.json')
    setStatus(words.saved)
  }
  const saveTour = () => {
    downloadFile(new Blob([serializeTour(shots, theme)], { type: 'application/json' }), 'readmezoom-tour.json')
    setStatus(words.tourSaved)
  }
  const loadProject = async (file: File) => {
    const id = ++loadSequence.current
    setLoading(true)
    try {
      const next = await readProjectFile(file)
      if (id !== loadSequence.current) return
      if (next.kind === 'tour') {
        dispatch({ type: 'edit', change: () => withTour(next.shots, next.theme) })
        setStatus(words.tourLoaded)
      } else {
        dispatch({ type: 'edit', change: current => ({
          ...updatePoints(current, next.project.points, next.project.points.length ? 0 : -1),
          theme: next.project.theme, keep: true,
        }) })
        setStatus(words.loaded)
      }
      editMode()
    } catch {
      if (id === loadSequence.current) setStatus(words.invalidProject)
    } finally {
      if (id === loadSequence.current) setLoading(false)
    }
  }
  const selectScene = (index: number) => {
    dispatch({ type: 'select', change: current => ({
      ...current, selectedShot: index, selected: current.shots[index].points.length ? 0 : -1,
    }) })
    editMode()
  }
  const moveScene = (offset: number) => {
    const next = [...shots]
    const [scene] = next.splice(selectedShot, 1)
    next.splice(selectedShot + offset, 0, scene)
    dispatch({ type: 'edit', change: current => ({ ...current, shots: next, selectedShot: selectedShot + offset }) })
    editMode()
  }
  const removeScene = () => {
    const next = shots.filter((_, index) => index !== selectedShot)
    const index = Math.min(selectedShot, next.length - 1)
    dispatch({ type: 'edit', change: current => ({ ...current, shots: next, selectedShot: index, selected: next[index].points.length ? 0 : -1 }) })
    editMode()
  }
  const fileDrag = (event: DragEvent) => event.dataTransfer.types.includes('Files')
  const pickImage = (mode: 'replace' | 'new') => {
    imagePickMode.current = mode
    fileInput.current?.click()
  }
  const openImage = () => pickImage('replace')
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
    const files = Array.from(event.dataTransfer.files)
    if (modalOpen() || !files.length) return
    importFromCanvas(files)
  }}>
    <header className="top-bar">
      <a href="./" className="brand"><img src={`${assetBase}mark.svg`} alt="" width="34" height="34" />ReadmeZoom</a>
      <div className="header-actions">
        {import.meta.env.MODE === 'desktop' && <DesktopUpdate lang={lang} />}
        {repository && <a className="icon-btn" href={repository} aria-label="GitHub" title="GitHub"><Github size={19} /></a>}
        <button className="icon-btn" title={words.guide} aria-label={words.guide} onClick={() => guide.current?.showModal()}><CircleHelp size={19} /></button>
        <button className="button locale" onClick={changeLanguage} lang={lang === 'en' ? 'zh-CN' : 'en'}>{lang === 'en' ? '中文' : 'English'}</button>
        <button className="button primary toolbar-export" aria-label={words.export}
          disabled={!ready} onClick={() => { setPlaying(false); setExportOpen(true) }}><Download size={16} /><span>{words.export}</span></button>
      </div>
    </header>
    <main className="workspace">
      <div className="intro">
        <div><h1>{words.intro}</h1><p>{words.subtitle}</p></div>
        <div className="intro-actions">
          <button className="button subtle" onClick={() => { setPlaying(false); gallery.current?.showModal() }}><Sparkles size={16} />{words.examples}</button>
          <button className="button" disabled={multiPreview} onClick={openImage}><ImagePlus size={16} />{source ? words.replace : words.importImage}</button>
          {shots.length > 1 && <button className="button" disabled={loading} onClick={() => pickImage('new')}>{words.newTour}</button>}
        </div>
      </div>
      <div className="workbench">
        <section className="studio" aria-label={words.stage}>
          <div className="studio-toolbar">
            <div className="view-switch" role="group" aria-label={words.stage}>
              <button className={!preview ? 'current' : ''} aria-pressed={!preview}
                onClick={() => multiPreview ? selectScene(shownShot) : editMode()}><MousePointer2 size={15} />{words.editor}</button>
              <button className={preview ? 'current' : ''} aria-pressed={preview} disabled={!ready}
                onClick={() => {
                  if (preview) return
                  setPreview(true)
                  if (canPlay && !matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(true)
                }}><Play size={15} />{words.preview}</button>
            </div>
            <div className="studio-tools">
              {shownSource && <span className="source-size">{shownSource.width} × {shownSource.height}</span>}
              <button className="icon-btn" disabled={!canUndo} title={words.undo} aria-label={words.undo}
                aria-keyshortcuts="Control+Z Meta+Z" onClick={() => restoreEdit('undo')}><Undo2 size={16} /></button>
              <button className="icon-btn" disabled={!canRedo} title={words.redo} aria-label={words.redo}
                aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y Meta+Y" onClick={() => restoreEdit('redo')}><Redo2 size={16} /></button>
            </div>
          </div>
          {source && <SceneStrip shots={shots} selected={shownShot} words={words} busy={loading} preview={multiPreview}
            onAdd={() => addInput.current?.click()} onSelect={selectScene} onMove={moveScene} onRemove={removeScene} />}
          <div className="stage-wrap" aria-busy={loading}>
            {multiPreview ? <TourPreview shots={shots} tour={tour} theme={theme} time={time} /> :
              <Stage source={source} project={project} words={words} timeline={timeline} time={time} preview={preview}
                selected={selected} onSelect={selectPoint} onPoint={addPoint} onMovePoint={changePoint} openImage={openImage} />}
          </div>
          <div className="stage-footer">
            <span>{preview ? <PanelsTopLeft size={14} /> : <Crosshair size={14} />}
              {preview ? (canPlay ? words.preview : words.noPoints) : words.addHint}</span>
            {shownSource && <span className="file-label" title={shownSource.name}>{shownSource.name}</span>}
          </div>
          <section className="timeline" aria-label={words.timeline}>
            <div className="timeline-meta">
              <button className="play-btn" disabled={!ready || !canPlay} title={playing ? words.pause : words.play}
                aria-label={playing ? words.pause : words.play} onClick={toggle}>{playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}</button>
              <button className="icon-btn" disabled={!ready || !canPlay} title={words.restart} aria-label={words.restart}
                onClick={() => { setPlaying(false); setPreview(true); seek(0) }}><RotateCcw size={16} /></button>
              <span className="timeline-label">{words.timeline}</span>
              <span className="timer">{time.toFixed(1)}s <span>/ {tour.duration.toFixed(1)}s</span></span>
            </div>
            <div className="track">
              <div className="track-zones" inert>
                <span className="lead" />
                {tour.scenes.length > 1 && tour.scenes.map(({ end }) => <span className="track-fade" key={end}
                  style={{ left: `${end / tour.duration * 100}%`, width: `${tour.fade / tour.duration * 100}%` }} />)}
                {tour.stops.map(stop => <span className="track-focus" key={stop.start}
                  style={{ left: `${stop.start / tour.duration * 100}%`, width: `${(stop.end - stop.start) / tour.duration * 100}%` }}>{stop.index + 1}</span>)}
              </div>
              <input type="range" aria-label={words.timeline} min="0" max={tour.duration} step="any" value={time} disabled={!ready || !canPlay}
                style={{ '--progress': `${tour.duration ? time / tour.duration * 100 : 0}%` } as CSSProperties}
                onChange={event => { setPlaying(false); setPreview(true); seek(Number(event.target.value)) }} />
            </div>
          </section>
        </section>
        <aside className="inspector" aria-label={words.focus}>
          <section className="panel focus-panel">
            <div className="panel-heading"><h2>{words.focus}</h2><span className="count">{shots[shownShot]?.points.length ?? points.length}</span></div>
            {multiPreview ? <p className="empty-list">{words.editSceneFirst}</p> :
              project.points.length === 0 ? <p className="empty-list">{words.empty}</p> :
              <div className="point-list">
                {project.points.map((focus, index) => <button className={selected === index ? 'point active' : 'point'} key={index}
                  onClick={() => selectPoint(index)} aria-pressed={selected === index}>
                  <span className="point-number">{index + 1}</span>
                  <span className="point-name">{focus.label || `${words.point} ${index + 1}`}</span>
                  <span className="point-zoom">{focus.zoom.toFixed(1)}×</span>
                </button>)}
              </div>}
            {ready && source && !preview && <FocusSuggestions source={source} points={points} lang={lang} words={words}
              onApply={suggestions => {
                dispatch({
                  type: 'edit',
                  change: current => updatePoints(current, [...points, ...suggestions], points.length),
                })
                setStatus('')
              }} />}
            {!multiPreview && point && <div className="point-form">
              <label>{words.caption}
                <input value={point.label} maxLength={60} {...editPointField} placeholder={words.labelPlaceholder}
                  onChange={event => changePoint(selected, { label: event.target.value }, pointEditGroup.current)} />
              </label>
              <div className="slider-row">
                <label><span>{words.zoom}<output>{point.zoom.toFixed(1)}×</output></span>
                  <input type="range" value={point.zoom} min="1.2" max="3" step="0.1" {...editPointField}
                    onChange={event => changePoint(selected, { zoom: +event.target.value }, pointEditGroup.current)} />
                </label>
                <label><span>{words.hold}<output>{point.hold.toFixed(2)}s</output></span>
                  <input type="range" value={point.hold} min="0.5" max="3" step="0.25" {...editPointField}
                    onChange={event => changePoint(selected, { hold: +event.target.value }, pointEditGroup.current)} />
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
                  onClick={() => dispatch({ type: 'edit', change: current => current.theme === item ? current : { ...current, theme: item } })}>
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
          <label className="checkbox"><input type="checkbox" checked={keep} onChange={event => {
            const keep = event.target.checked
            dispatch({ type: 'edit', change: current => ({ ...current, keep }) })
          }} />{words.keep}</label>
          <button className="icon-btn" aria-label={words.load} title={words.load} onClick={() => projectInput.current?.click()}><FolderOpen size={17} /></button>
          <button className="icon-btn" disabled={multiPreview} aria-label={words.save} title={words.save} onClick={saveProject}><Save size={16} /></button>
          {source && <button className="button" disabled={loading} onClick={saveTour}><Save size={16} />{words.saveTour}</button>}
        </div>
      </footer>
    </main>
    <input ref={fileInput} type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label={words.importImage} onChange={event => {
      const file = event.target.files?.[0]
      event.target.value = ''
      const mode = imagePickMode.current
      imagePickMode.current = 'replace'
      if (file) void loadScreenshot(file, mode)
    }} />
    <input ref={addInput} type="file" hidden multiple accept="image/png,image/jpeg,image/webp" aria-label={words.addScene} onChange={event => {
      const files = Array.from(event.target.files ?? [])
      event.target.value = ''
      if (files.length) void importScreenshots(files)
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
    {exportOpen && source && <ExportDialog shots={shots} theme={theme} lang={lang} words={words} onClose={() => setExportOpen(false)} />}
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
