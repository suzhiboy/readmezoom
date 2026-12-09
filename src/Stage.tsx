import { useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, MouseEvent, PointerEvent } from 'react'
import { ImageUp, LocateFixed } from 'lucide-react'
import { callout } from './render.ts'
import { clamp, cover, fitFrame, frameAt, themes } from './scene.ts'
import type { Focus, Project, Timeline } from './scene.ts'
import type { Screenshot } from './input.ts'
import type { Copy } from './ExportDialog.tsx'

type Position = Pick<Focus, 'x' | 'y'>
type PinDrag = {
  pointerId: number; index: number; source: Screenshot | null; point: Focus; start: Position; moved: boolean
}
const directions: Record<string, [number, number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
}

export function Stage({ source, project, words, timeline, time, preview, selected, onPoint, onMovePoint, onSelect, openImage }: {
  source: Screenshot | null; project: Project; words: Copy; timeline: Timeline; time: number;
  preview: boolean; selected: number; onPoint: (x: number, y: number) => void;
  onMovePoint: (index: number, position: Position) => void;
  onSelect: (index: number) => void; openImage: () => void
}) {
  const [cursor, setCursor] = useState({ x: 0.5, y: 0.5 })
  const [keyboard, setKeyboard] = useState(false)
  const canvas = useRef<HTMLDivElement>(null)
  const pinDrag = useRef<PinDrag | null>(null)
  const [dragPosition, setDragPosition] = useState<Position | null>(null)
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
    const direction = directions[event.key]
    if (!direction) return
    event.preventDefault()
    const step = event.shiftKey ? 0.1 : 0.02
    setCursor(point => ({
      x: clamp(point.x + direction[0] * step, 0.01, 0.99),
      y: clamp(point.y + direction[1] * step, 0.01, 0.99),
    }))
  }
  const startPinDrag = (event: PointerEvent<HTMLButtonElement>, index: number) => {
    if (!event.isPrimary || event.button !== 0 || pinDrag.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    pinDrag.current = {
      pointerId: event.pointerId, index, source, point: project.points[index], moved: false,
      start: { x: event.clientX, y: event.clientY },
    }
  }
  const positionFromDrag = (event: PointerEvent<HTMLButtonElement>, drag: PinDrag) => {
    const dx = event.clientX - drag.start.x
    const dy = event.clientY - drag.start.y
    drag.moved ||= Math.hypot(dx, dy) >= 3
    const bounds = canvas.current?.getBoundingClientRect()
    if (!drag.moved || !bounds?.width || !bounds.height || preview ||
        drag.source !== source || drag.point !== project.points[drag.index]) return null
    return {
      x: clamp(drag.point.x + dx / bounds.width, 0, 1),
      y: clamp(drag.point.y + dy / bounds.height, 0, 1),
    }
  }
  const finishPinDrag = (event: PointerEvent<HTMLButtonElement>, commit: boolean) => {
    const drag = pinDrag.current
    if (!drag || event.pointerId !== drag.pointerId) return
    const position = commit ? positionFromDrag(event, drag) : null
    pinDrag.current = null
    setDragPosition(null)
    if (position) onMovePoint(drag.index, position)
  }
  const nudgePin = (event: KeyboardEvent<HTMLButtonElement>, point: Focus, index: number) => {
    const direction = directions[event.key]
    if (!direction || event.altKey || event.ctrlKey || event.metaKey || pinDrag.current) return
    event.preventDefault()
    const step = event.shiftKey ? 0.05 : 0.01
    onMovePoint(index, {
      x: clamp(point.x + direction[0] * step, 0, 1),
      y: clamp(point.y + direction[1] * step, 0, 1),
    })
  }
  return <div className="mat" style={{
    '--mat-fill': 'end' in theme ? `linear-gradient(135deg, ${theme.background}, ${theme.end})` : theme.background,
    '--frame-scale': frame.totalWidth / frame.totalHeight,
    '--frame-padding': `${frame.pad / frame.totalWidth * 100}%`,
  } as CSSProperties}>
    <div ref={canvas} className={preview ? 'source-frame' : 'source-frame editable'} style={{ aspectRatio: source.width / source.height, background: theme.matte }} onClick={tap}>
      <img src={source.url} alt={source.name} draggable={false}
        style={{ transform: `translate(${camera.x * 100}%, ${camera.y * 100}%) scale(${camera.scale})` }} />
      {!preview && <>
        <button type="button" className="keyboard-canvas" aria-label={words.zoomKeyboard} aria-describedby="keyboard-hint"
          onFocus={() => setKeyboard(true)} onBlur={() => setKeyboard(false)} onKeyDown={move}
          onClick={event => { event.stopPropagation(); onPoint(cursor.x, cursor.y) }} />
        <span id="keyboard-hint" className="sr-only">{words.keyboardHint}</span>
        {keyboard && <span className="key-cursor" style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }}><LocateFixed size={26} /></span>}
        <span id="pin-keyboard-hint" className="sr-only">{words.pinKeyboardHint}</span>
        {project.points.map((point, index) => {
          const drag = pinDrag.current
          const position = drag?.index === index && drag.source === source && drag.point === point ? dragPosition : null
          const { x, y } = position ?? point
          return <button type="button" className={`pin${selected === index ? ' selected' : ''}${position ? ' dragging' : ''}`}
            key={index} style={{
              left: `clamp(var(--pin-inset), ${x * 100}%, calc(100% - var(--pin-inset)))`,
              top: `clamp(var(--pin-inset), ${y * 100}%, calc(100% - var(--pin-inset)))`,
            }}
            aria-label={`${words.point} ${index + 1}`} aria-pressed={selected === index} aria-describedby="pin-keyboard-hint"
            onPointerDown={event => startPinDrag(event, index)}
            onPointerMove={event => {
              const drag = pinDrag.current
              if (drag?.pointerId === event.pointerId) setDragPosition(positionFromDrag(event, drag))
            }}
            onPointerUp={event => finishPinDrag(event, true)}
            onPointerCancel={event => finishPinDrag(event, false)}
            onLostPointerCapture={event => finishPinDrag(event, false)}
            onKeyDown={event => nudgePin(event, point, index)}
            onClick={event => { event.stopPropagation(); onSelect(index) }}>{index + 1}</button>
        })}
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
