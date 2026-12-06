export const themes = {
  minimal: { background: '#e7ebf3', accent: '#2854eb', matte: '#f5f7fc' },
  dark: { background: '#171e34', accent: '#8daaff', matte: '#282f47' },
  gradient: { background: '#b9c8ff', accent: '#3b44d8', matte: '#e7edff', end: '#e4c8f7' },
  spotlight: { background: '#2746ad', accent: '#b9ceff', matte: '#385bd3' },
} as const

export type Theme = keyof typeof themes
export type Focus = { x: number; y: number; label: string; zoom: number; hold: number }
export type Project = { version: 1; theme: Theme; points: Focus[] }
export type Size = { width: number; height: number }
export type Camera = { scale: number; x: number; y: number }
export const maxPoints = 8
export const cover = { scale: 1, x: 0, y: 0 }
export const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

export const sample: Project = {
  version: 1, theme: 'minimal',
  points: [
    { x: 0.31, y: 0.36, zoom: 1.8, hold: 1.25, label: 'Track your work' },
    { x: 0.57, y: 0.68, zoom: 1.8, hold: 1.25, label: 'Plan what’s next' },
    { x: 0.088, y: 0.59, zoom: 1.8, hold: 1.25, label: 'Jump to a project' },
  ],
}

export function parseProject(value: unknown): Project {
  const validNumber = (n: unknown, min: number, max: number) =>
    typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max
  if (!value || typeof value !== 'object') throw new Error('Invalid project')
  const candidate = value as Partial<Project>
  if (candidate.version !== 1 || typeof candidate.theme !== 'string' ||
      !Object.hasOwn(themes, candidate.theme) || !Array.isArray(candidate.points) ||
      candidate.points.length > maxPoints) throw new Error('Invalid project')
  const points = candidate.points.map(point => {
    if (!point || typeof point !== 'object' || !validNumber(point.x, 0, 1) ||
        !validNumber(point.y, 0, 1) || !validNumber(point.zoom, 1.2, 3) ||
        !validNumber(point.hold, 0.5, 3) || typeof point.label !== 'string' ||
        point.label.length > 60) throw new Error('Invalid focus')
    return { x: point.x, y: point.y, zoom: point.zoom, hold: point.hold, label: point.label }
  })
  return { version: 1, theme: candidate.theme, points }
}

export function focusCamera(point: Focus): Camera {
  return {
    scale: point.zoom,
    x: clamp(0.5 - point.x * point.zoom, 1 - point.zoom, 0),
    y: clamp(0.5 - point.y * point.zoom, 1 - point.zoom, 0),
  }
}

export function buildTimeline(points: Focus[]) {
  const frames = [
    { at: 0, camera: cover },
    { at: 0.7, camera: cover },
  ]
  const stops: { index: number; start: number; end: number }[] = []
  let at = 0.7
  points.forEach((point, index) => {
    const camera = focusCamera(point)
    at += 0.8
    frames.push({ at, camera })
    stops.push({ index, start: at, end: at + point.hold })
    at += point.hold
    frames.push({ at, camera })
  })
  at += 0.9
  frames.push({ at, camera: cover })
  at += 0.3
  frames.push({ at, camera: cover })
  return { frames, stops, duration: at }
}

export type Timeline = ReturnType<typeof buildTimeline>

export function frameAt(timeline: Timeline, seconds: number) {
  const time = clamp(seconds, 0, timeline.duration)
  const nextIndex = timeline.frames.findIndex(frame => frame.at >= time)
  const next = timeline.frames[nextIndex]
  const from = timeline.frames[Math.max(0, nextIndex - 1)]
  const progress = from === next ? 0 : (time - from.at) / (next.at - from.at)
  const eased = progress * progress * (3 - 2 * progress)
  const lerp = (start: number, end: number) => start + (end - start) * eased
  return {
    camera: {
      scale: lerp(from.camera.scale, next.camera.scale),
      x: lerp(from.camera.x, next.camera.x),
      y: lerp(from.camera.y, next.camera.y),
    },
    active: timeline.stops.find(stop => time >= stop.start && time < stop.end)?.index,
  }
}

export function fitFrame(source: Size, longest = 1040) {
  const scale = Math.min(longest / source.width, longest / source.height)
  const width = Math.max(1, Math.round(source.width * scale))
  const height = Math.max(1, Math.round(source.height * scale))
  const pad = Math.round(Math.min(width, height) * 0.075)
  return { width, height, pad, totalWidth: width + 2 * pad, totalHeight: height + 2 * pad }
}

export function captionPosition(point: Focus, width: number, height: number) {
  const camera = focusCamera(point)
  return {
    x: clamp((point.x * camera.scale + camera.x) * width, 0, width),
    y: clamp((point.y * camera.scale + camera.y) * height, 0, height),
  }
}
