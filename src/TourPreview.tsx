import { useLayoutEffect, useMemo, useRef } from 'react'
import type { CSSProperties } from 'react'
import type { Screenshot } from './input.ts'
import { drawTourFrame, tourOverlay } from './render.ts'
import { fitFrame } from './scene.ts'
import type { Theme } from './scene.ts'
import { tourFrameAt } from './tour.ts'
import type { Shot, Tour } from './tour.ts'

export function TourPreview({ shots, tour, theme, time }: {
  shots: Shot<Screenshot>[]; tour: Tour; theme: Theme; time: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const first = shots[0].source
  const frame = useMemo(() => fitFrame(first), [first])
  const overlay = useMemo(() => tourOverlay(frame, shots.length), [frame, shots.length])
  const { index, active } = tourFrameAt(tour, time)
  const shot = shots[index]
  const label = active === undefined ? '' : shot.points[active].label.trim()
  useLayoutEffect(() => {
    const context = canvas.current?.getContext('2d', { alpha: false })
    if (context) drawTourFrame(context, shots, frame, theme, tour, time, overlay)
  }, [shots, frame, theme, tour, time, overlay])
  return <div className="mat tour-mat" style={{ '--frame-scale': frame.totalWidth / frame.totalHeight } as CSSProperties}>
    <canvas ref={canvas} width={frame.totalWidth} height={frame.totalHeight} role="img"
      aria-label={label ? `${shot.source.name}. ${label}` : shot.source.name} />
  </div>
}
