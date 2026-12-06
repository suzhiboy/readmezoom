import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildTimeline, cover, focusCamera, frameAt, parseProject, sample } from '../src/scene.ts'
import { callout, makeSvg, gifSamples } from '../src/render.ts'

test('camera keeps screenshots covered when focus is at any corner', () => {
  for (const x of [0, 1]) for (const y of [0, 1]) {
    const camera = focusCamera({ ...sample.points[0], x, y, zoom: 3 })
    assert.equal(camera.x, x * -2 || 0)
    assert.equal(camera.y, y * -2 || 0)
  }
})

test('timeline loops back to overview, and labels belong to their own stops', () => {
  const timeline = buildTimeline(sample.points)
  assert.deepEqual(frameAt(timeline, 0), { camera: cover, active: undefined })
  assert.deepEqual(frameAt(timeline, timeline.duration), { camera: cover, active: undefined })
  for (const { index, start, end } of timeline.stops) {
    assert.equal(frameAt(timeline, start).active, index)
    assert.equal(frameAt(timeline, end).active, undefined)
    assert.deepEqual(frameAt(timeline, (start + end) / 2).camera, focusCamera(sample.points[index]))
  }
  const totalDelay = gifSamples(timeline).reduce((sum, frame) => sum + frame.delay, 0)
  assert.equal(totalDelay, Math.round(timeline.duration * 100) * 10)
})

test('project settings validate version, enum, focus ranges and count', () => {
  assert.deepEqual(parseProject(JSON.parse(JSON.stringify(sample))), sample)
  assert.throws(() => parseProject({ ...sample, version: 2 }))
  assert.throws(() => parseProject({ ...sample, theme: '__proto__' }))
  assert.throws(() => parseProject({ ...sample, points: Array(9).fill(sample.points[0]) }))
  assert.throws(() => parseProject({ ...sample, points: [{ ...sample.points[0], x: -1 }] }))
})

test('SVG inlines image once, escapes captions, and includes a static reduced-motion view', () => {
  const project = { ...sample, points: [{ ...sample.points[0], label: '<hello> & 世界' }] }
  const svg = makeSvg({ width: 800, height: 600, url: 'data:image/png;base64,AAAA' }, project)
  assert.equal(svg.match(/data:image\/png/g)?.length, 1)
  assert.match(svg, /&lt;hello&gt; &amp; 世界/)
  assert.match(svg, /prefers-reduced-motion/)
  assert.doesNotMatch(svg, /<script|<foreignObject|<hello>/)
})

test('captions fit wide glyphs, and edge callouts stay inside the exported frame', () => {
  const label = '请选择你想在动画中展示的区域'
  const point = { ...sample.points[0], x: 0, y: 1, label: '\u0000' + label }
  const size = { width: 800, height: 600 }
  const marker = callout(point, size)
  assert.equal(marker.label, label)
  assert.ok(marker.x >= marker.radius)
  assert.ok(marker.y + marker.radius < size.height)
  const svg = makeSvg({ ...size, url: 'data:image/png;base64,AAAA' }, { ...sample, points: [point] })
  assert.ok(svg.includes(label))
  assert.ok(!svg.includes('\u0000'))
})
