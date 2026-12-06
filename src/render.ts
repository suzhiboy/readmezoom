import { buildTimeline, captionPosition, clamp, cover, fitFrame, frameAt, themes } from './scene.ts'
import type { Focus, Project, Size, Timeline } from './scene.ts'

export const font = 'Arial, sans-serif'
const safeText = (text: string) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|\p{Surrogate}/gu, '')
export const escapeXml = (text: string) => safeText(text).replace(/[<>&"']/g, character =>
  ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[character]!)

export function callout(point: Focus, size: Size) {
  const { width, height } = size
  const target = captionPosition(point, width, height)
  const unit = Math.min(width, height)
  const radius = unit * 0.027
  const inset = radius * 1.55
  const x = clamp(target.x, inset, width - inset)
  const y = clamp(target.y, inset, height - inset)
  const fontSize = Math.max(1, unit * 0.026)
  const characters = Array.from(safeText(point.label).trim())
  const advances = characters.map(character => /^[a-z0-9 .,\-]$/i.test(character) && !/[MWmw]/.test(character) ? 0.79 : 1.22)
  const maxAdvance = width * 0.92 / fontSize - 1.4
  let advance = advances.reduce((sum, value) => sum + value, 0)
  let label = characters.join('')
  if (advance > maxAdvance) {
    while (characters.length && advance + 1.22 > maxAdvance) {
      characters.pop()
      advance -= advances.pop()!
    }
    label = characters.length ? characters.join('') + '…' : ''
    if (label) advance += 1.22
  }
  const boxWidth = Math.min(width * 0.92, Math.max(unit * 0.19, (advance + 1.4) * fontSize))
  const boxHeight = fontSize * 2
  const left = clamp(x - boxWidth / 2, width * 0.04, width * 0.96 - boxWidth)
  const top = clamp(y < height * 0.74 ? y + radius * 1.7 : y - radius * 1.7 - boxHeight, 0, height - boxHeight)
  return { x, y, unit, radius, fontSize, boxWidth, boxHeight, left, top, label }
}

const percent = (time: number, duration: number) => (time / duration * 100).toFixed(6) + '%'

export function makeSvg(source: Size & { url: string }, project: Project, animated = true) {
  const frame = fitFrame(source)
  const { width, height, pad, totalWidth, totalHeight } = frame
  const theme = themes[project.theme]
  const timeline = buildTimeline(project.points)
  const end = 'end' in theme ? theme.end : null
  const animation = animated && project.points.length > 0
  const cameraFrames = timeline.frames.map(({ at, camera }) =>
    `${percent(at, timeline.duration)}{transform:translate(${(camera.x * width).toFixed(4)}px,${(camera.y * height).toFixed(4)}px) scale(${camera.scale})}`).join('')
  const markerStyles = timeline.stops.map(({ index, start, end }) =>
    `#label-${index}{animation:note-${index} ${timeline.duration}s steps(1,end) infinite;opacity:0}
    @keyframes note-${index}{0%,${percent(end, timeline.duration)},100%{opacity:0}${percent(start, timeline.duration)}{opacity:1}}`).join('')
  const css = animation ? `<style>
    #camera{transform-origin:0 0;animation:move ${timeline.duration}s cubic-bezier(.333333,0,.666667,1) infinite}
    @keyframes move{${cameraFrames}}
    ${markerStyles}
    @media (prefers-reduced-motion:reduce){#camera,.note{animation:none!important}.note{display:none}}
    </style>` : ''
  const notes = animation ? project.points.map((point, index) => {
    const m = callout(point, frame)
    const { label } = m
    const spotlight = project.theme === 'spotlight'
      ? `<path d="M0 0H${width}V${height}H0Z M${m.x - m.radius * 3} ${m.y}a${m.radius * 3} ${m.radius * 3} 0 1 0 ${m.radius * 6} 0a${m.radius * 3} ${m.radius * 3} 0 1 0 ${-m.radius * 6} 0Z" fill="#101529" opacity=".48" fill-rule="evenodd"/>` : ''
    return `<g class="note" id="label-${index}" opacity="0">${spotlight}
      <circle cx="${m.x}" cy="${m.y}" r="${m.radius * 1.42}" fill="none" stroke="${theme.accent}" stroke-width="${m.unit * 0.004}"/>
      <circle cx="${m.x}" cy="${m.y}" r="${m.radius}" fill="#244adc" stroke="white" stroke-width="${m.unit * 0.004}"/>
      <text x="${m.x}" y="${m.y}" fill="white" text-anchor="middle" dominant-baseline="central" font-size="${m.fontSize}" font-family="${font}" font-weight="700">${index + 1}</text>
      ${label ? `<rect x="${m.left}" y="${m.top}" width="${m.boxWidth}" height="${m.boxHeight}" rx="${m.boxHeight * 0.32}" fill="#171e34"/>
      <clipPath id="caption-${index}"><rect x="${m.left + m.fontSize * 0.28}" y="${m.top}" width="${Math.max(0, m.boxWidth - m.fontSize * 0.56)}" height="${m.boxHeight}"/></clipPath>
      <text clip-path="url(#caption-${index})" x="${m.left + m.boxWidth / 2}" y="${m.top + m.boxHeight / 2}" fill="white" text-anchor="middle" dominant-baseline="central" font-size="${m.fontSize}" font-family="${font}" font-weight="700">${escapeXml(label)}</text>` : ''}
      </g>`
  }).join('') : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}" role="img">
    <title>Screenshot tour</title>
    <defs>${end ? `<linearGradient id="backdrop" x2="1" y2="1"><stop stop-color="${theme.background}"/><stop offset="1" stop-color="${end}"/></linearGradient>` : ''}
    <clipPath id="viewport"><rect width="${width}" height="${height}" rx="${pad * 0.24}"/></clipPath></defs>
    ${css}
    <rect width="${totalWidth}" height="${totalHeight}" fill="${end ? 'url(#backdrop)' : theme.background}" rx="${pad * 0.34}"/>
    <g transform="translate(${pad} ${pad})"><g clip-path="url(#viewport)">
      <rect width="${width}" height="${height}" fill="${theme.matte}"/>
      <g id="camera"><image xlink:href="${escapeXml(source.url)}" width="${width}" height="${height}" preserveAspectRatio="none"/></g>
      ${notes}
    </g></g>
  </svg>`
}

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export function drawFrame(ctx: Context, image: CanvasImageSource, frame: ReturnType<typeof fitFrame>, project: Project, timeline: Timeline, time = 0) {
  const theme = themes[project.theme]
  const { width, height, pad, totalWidth, totalHeight } = frame
  const { camera, active } = time === 0 ? { camera: cover, active: undefined } : frameAt(timeline, time)
  ctx.fillStyle = theme.background
  if ('end' in theme) {
    const gradient = ctx.createLinearGradient(0, 0, totalWidth, totalHeight)
    gradient.addColorStop(0, theme.background)
    gradient.addColorStop(1, theme.end)
    ctx.fillStyle = gradient
  }
  ctx.fillRect(0, 0, totalWidth, totalHeight)
  ctx.save()
  ctx.translate(pad, pad)
  ctx.beginPath()
  ctx.roundRect(0, 0, width, height, pad * 0.24)
  ctx.clip()
  ctx.fillStyle = theme.matte
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(image, width * camera.x, height * camera.y, width * camera.scale, height * camera.scale)
  if (active !== undefined) {
    const point = project.points[active]
    const m = callout(point, frame)
    if (project.theme === 'spotlight') {
      ctx.beginPath()
      ctx.rect(0, 0, width, height)
      ctx.arc(m.x, m.y, m.radius * 3, 0, 2 * Math.PI)
      ctx.fillStyle = 'rgba(16, 21, 41, .48)'
      ctx.fill('evenodd')
    }
    const circle = (radius: number) => {
      ctx.beginPath()
      ctx.arc(m.x, m.y, radius, 0, 2 * Math.PI)
    }
    circle(m.radius * 1.42)
    ctx.strokeStyle = theme.accent
    ctx.lineWidth = m.unit * 0.004
    ctx.stroke()
    circle(m.radius)
    ctx.fillStyle = '#244adc'
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.stroke()
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `700 ${m.fontSize}px ${font}`
    ctx.fillText(String(active + 1), m.x, m.y)
    const { label } = m
    if (label) {
      ctx.beginPath()
      ctx.roundRect(m.left, m.top, m.boxWidth, m.boxHeight, m.boxHeight * 0.32)
      ctx.fillStyle = '#171e34'
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.fillText(label, m.left + m.boxWidth / 2, m.top + m.boxHeight / 2, m.boxWidth - m.fontSize * 0.56)
    }
  }
  ctx.restore()
}

export function gifSamples(timeline: Timeline) {
  const frames: { time: number; delay: number }[] = []
  for (let index = 1; index < timeline.frames.length; index++) {
    const from = timeline.frames[index - 1]
    const to = timeline.frames[index]
    const centiseconds = Math.round(to.at * 100) - Math.round(from.at * 100)
    const steps = from.camera === to.camera ? 1 : Math.max(1, Math.round(centiseconds * 0.12))
    for (let step = 0; step < steps; step++) {
      const delay = 10 * (Math.round((step + 1) / steps * centiseconds) - Math.round(step / steps * centiseconds))
      frames.push({ time: from.at + (to.at - from.at) * step / steps, delay })
    }
  }
  return frames
}
