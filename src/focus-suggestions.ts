import type { Focus, Size } from './scene.ts'

export type RecognizedLine = {
  text: string
  confidence: number
  bbox: { x0: number; y0: number; x1: number; y1: number }
}

export function suggestFocusPoints(lines: RecognizedLine[], size: Size, existing: Focus[], limit: number): Focus[] {
  if (limit <= 0) return []
  const candidates = lines.flatMap(({ text, confidence, bbox }) => {
    const label = text.replace(/\s+/gu, ' ').replace(/(\p{Script=Han}) (?=\p{Script=Han})/gu, '$1').trim().slice(0, 60)
    const { x0, y0, x1, y1 } = bbox
    const letters = label.match(/[\p{L}\p{N}]/gu)?.length ?? 0
    if (confidence < 60 || letters < (/\p{Script=Han}/u.test(label) ? 2 : 3) ||
        x0 < 0 || y0 < 0 || x1 > size.width || y1 > size.height || x1 <= x0 || y1 - y0 < 7) return []
    const point = {
      x: (x0 + x1) / (2 * size.width),
      y: (y0 + y1) / (2 * size.height),
      label, zoom: 1.8, hold: 1.25,
    }
    return [{ point, score: confidence + Math.min(20, (y1 - y0) / size.height * 500) }]
  }).sort((a, b) => b.score - a.score)

  const selected: Focus[] = []
  for (const { point } of candidates) {
    if ([...existing, ...selected].some(other => other.label.toLowerCase() === point.label.toLowerCase() ||
        Math.hypot(other.x - point.x, other.y - point.y) < 0.14)) continue
    selected.push(point)
    if (selected.length >= limit) break
  }
  return selected.sort((a, b) => a.y - b.y || a.x - b.x)
}
