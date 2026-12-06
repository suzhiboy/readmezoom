import { useState } from 'react'
import type { CSSProperties, KeyboardEvent, MouseEvent } from 'react'
import { ImageUp, LocateFixed } from 'lucide-react'
import { callout } from './render.ts'
import { clamp, cover, fitFrame, frameAt, themes } from './scene.ts'
import type { Focus, Project, Timeline } from './scene.ts'
import type { Screenshot } from './input.ts'
import type { Copy } from './ExportDialog.tsx'

export function Stage({ source, project, words, timeline, time, preview, selected, onPoint, onSelect, openImage }: {
  source: Screenshot | null; project: Project; words: Copy; timeline: Timeline; time: number;
  preview: boolean; selected: number; onPoint: (x: number, y: number) => void;
  onSelect: (index: number) => void; openImage: () => void
}) {
  const [cursor, setCursor] = useState({ x: 0.5, y: 0.5 })
  const [keyboard, setKeyboard] = useState(false)
  const theme = themes[project.theme]
  if (!source) return <button className="empty-stage" onClick={openImage}><ImageUp size={28} /><strong>{words.paste}</strong><small>{words.formats}</small></button>
  const frame = fitFrame(source)
  const { camera, active } = preview ? frameAt(timeline, time) : { camera: cover, active: undefined }
  const current = active === undefined ? undefined : project.points[active]
  const tap = (event: MouseEvent<HTMLDivElement>) => {
    if (preview) return
    const bounds = event.currentTarget.getBoundingClientRect()
    onPoint(clamp((event.clientX - bounds.left) / bounds.width, 0, 1), clamp((event.clientY - bounds.top) / bounds.height, 0, 1))
  }
  const move = (event: KeyboardEvent<HTMLButtonElement>) => {
    const directions: Record<string, [number, number]> = {
      ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    }
    const direction = directions[event.key]
    if (!direction) return
    event.preventDefault()
    const step = event.shiftKey ? 0.1 : 0.02
    setCursor(point => ({
      x: clamp(point.x + direction[0] * step, 0.01, 0.99),
      y: clamp(point.y + direction[1] * step, 0.01, 0.99),
    }))
  }
  return <div className="mat" style={{
    '--mat-fill': 'end' in theme ? `linear-gradient(135deg, ${theme.background}, ${theme.end})` : theme.background,
    '--frame-scale': frame.totalWidth / frame.totalHeight,
    '--frame-padding': `${frame.pad / frame.totalWidth * 100}%`,
  } as CSSProperties}>
    <div className={preview ? 'source-frame' : 'source-frame editable'} style={{ aspectRatio: source.width / source.height, background: theme.matte }} onClick={tap}>
      <img src={source.url} alt={source.name} draggable={false}
        style={{ transform: `translate(${camera.x * 100}%, ${camera.y * 100}%) scale(${camera.scale})` }} />
      {!preview && <>
        <button type="button" className="keyboard-canvas" aria-label={words.zoomKeyboard} aria-describedby="keyboard-hint"
          onFocus={() => setKeyboard(true)} onBlur={() => setKeyboard(false)} onKeyDown={move}
          onClick={event => { event.stopPropagation(); onPoint(cursor.x, cursor.y) }} />
        <span id="keyboard-hint" className="sr-only">{words.keyboardHint}</span>
        {keyboard && <span className="key-cursor" style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }}><LocateFixed size={26} /></span>}
        {project.points.map((point, index) =>
          <button type="button" className={selected === index ? 'pin selected' : 'pin'}
            key={index} style={{
              left: `clamp(var(--pin-inset), ${point.x * 100}%, calc(100% - var(--pin-inset)))`,
              top: `clamp(var(--pin-inset), ${point.y * 100}%, calc(100% - var(--pin-inset)))`,
            }}
            aria-label={`${words.point} ${index + 1}`} aria-pressed={selected === index}
            onClick={event => { event.stopPropagation(); onSelect(index) }}>{index + 1}</button>)}
      </>}
      {current && active !== undefined && <PreviewNote point={current} index={active} project={project} frame={frame} />}
    </div>
  </div>
}

function PreviewNote({ point, index, project, frame }: {
  point: Focus; index: number; project: Project; frame: ReturnType<typeof fitFrame>
}) {
  const geometry = callout(point, frame)
  const width = frame.width
  const height = frame.height
  const left = `${geometry.x / width * 100}%`
  const top = `${geometry.y / height * 100}%`
  return <>
    {project.theme === 'spotlight' && <span className="spotlight-mask" style={{
      left, top, width: `${geometry.radius * 6 / width * 100}%`,
    }} />}
    <span className="live-note" style={{
      left, top,
      width: `${geometry.radius * 2 / width * 100}%`,
      fontSize: `${geometry.fontSize / width * 100}cqw`,
      '--ring': themes[project.theme].accent,
    } as CSSProperties}>{index + 1}</span>
    {geometry.label && <span className="live-caption" style={{
      left: `${geometry.left / width * 100}%`, top: `${geometry.top / height * 100}%`,
      width: `${geometry.boxWidth / width * 100}%`, height: `${geometry.boxHeight / height * 100}%`,
      fontSize: `${geometry.fontSize / width * 100}cqw`,
    }}>{geometry.label}</span>}
  </>
}
