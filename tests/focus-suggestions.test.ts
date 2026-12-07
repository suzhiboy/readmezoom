import assert from 'node:assert/strict'
import { test } from 'node:test'
import { suggestFocusPoints } from '../src/focus-suggestions.ts'

const size = { width: 1000, height: 800 }

test('recommend separated, confident targets in reading order', () => {
  const lines = [
    { text: 'Run   preview', confidence: 94, bbox: { x0: 80, y0: 500, x1: 220, y1: 532 } },
    { text: '安 装', confidence: 90, bbox: { x0: 80, y0: 90, x1: 160, y1: 126 } },
    { text: 'Unclear text', confidence: 48, bbox: { x0: 700, y0: 260, x1: 820, y1: 291 } },
    { text: 'Nearby decoration', confidence: 70, bbox: { x0: 90, y0: 140, x1: 182, y1: 155 } },
    { text: 'A clipped box', confidence: 98, bbox: { x0: 950, y0: 140, x1: 1020, y1: 155 } },
  ]
  const suggestions = suggestFocusPoints(lines, size, [], 3)
  assert.deepEqual(suggestions.map(({ label, x, y }) => [label, x, y]), [
    ['安装', 0.12, 0.135],
    ['Run preview', 0.15, 0.645],
  ])
  assert.deepEqual(suggestFocusPoints(lines, size, suggestions, 3), [])
  assert.deepEqual(suggestFocusPoints(lines, size, [], 0), [])
})
