import { buildTimeline, clamp, frameAt } from './scene.ts'
import type { Focus, Size } from './scene.ts'

export type Shot<T extends Size = Size> = { source: T; points: Focus[] }
export const maxShots = 4
export const fadeSeconds = 0.4

export function buildTour(shots: readonly Shot[]) {
  let duration = 0
  const fade = shots.length > 1 ? fadeSeconds : 0
  const scenes = shots.map(shot => {
    const timeline = buildTimeline(shot.points)
    const start = duration
    const end = start + timeline.duration
    duration = end + fade
    return { timeline, start, end }
  })
  return {
    duration, fade, scenes,
    stops: scenes.flatMap(scene => scene.timeline.stops.map(stop => ({
      ...stop, start: stop.start + scene.start, end: stop.end + scene.start,
    }))),
  }
}

export type Tour = ReturnType<typeof buildTour>

export function tourFrameAt(tour: Tour, seconds: number) {
  const time = clamp(seconds, 0, tour.duration)
  const found = tour.scenes.findIndex(scene => time < scene.end + tour.fade)
  const index = found < 0 ? tour.scenes.length - 1 : found
  const scene = tour.scenes[index]
  const localTime = Math.min(time - scene.start, scene.timeline.duration)
  const fade = tour.fade && time >= scene.end
    ? { index: (index + 1) % tour.scenes.length, opacity: clamp((time - scene.end) / tour.fade, 0, 1) }
    : undefined
  return { index, localTime, fade, ...frameAt(scene.timeline, localTime) }
}

export function fitShot(source: Size, box: Size) {
  const scale = Math.min(box.width / source.width, box.height / source.height)
  const width = Math.max(1, Math.round(source.width * scale))
  const height = Math.max(1, Math.round(source.height * scale))
  return { x: (box.width - width) / 2, y: (box.height - height) / 2, width, height }
}
