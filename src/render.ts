import { captionPosition, clamp, cover, fitFrame, frameAt, themes } from './scene.ts'
import type { Focus, Project, Size, Theme, Timeline } from './scene.ts'
import { buildTour, fitShot, tourFrameAt } from './tour.ts'
import type { Shot, Tour } from './tour.ts'

type Frame = ReturnType<typeof fitFrame>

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

function svgNotes(points: Focus[], themeName: Theme, box: Size, prefix: string) {
  const { width, height } = box
  const theme = themes[themeName]
  return points.map((point, index) => {
    const m = callout(point, box)
    const { label } = m
    const spotlight = themeName === 'spotlight'
      ? `<path d="M0 0H${width}V${height}H0Z M${m.x - m.radius * 3} ${m.y}a${m.radius * 3} ${m.radius * 3} 0 1 0 ${m.radius * 6} 0a${m.radius * 3} ${m.radius * 3} 0 1 0 ${-m.radius * 6} 0Z" fill="#101529" opacity=".48" fill-rule="evenodd"/>` : ''
    return `<g class="note" id="${prefix}-label-${index}" opacity="0">${spotlight}
      <circle cx="${m.x}" cy="${m.y}" r="${m.radius * 1.42}" fill="none" stroke="${theme.accent}" stroke-width="${m.unit * 0.004}"/>
      <circle cx="${m.x}" cy="${m.y}" r="${m.radius}" fill="#244adc" stroke="white" stroke-width="${m.unit * 0.004}"/>
      <text x="${m.x}" y="${m.y}" fill="white" text-anchor="middle" dominant-baseline="central" font-size="${m.fontSize}" font-family="${font}" font-weight="700">${index + 1}</text>
      ${label ? `<rect x="${m.left}" y="${m.top}" width="${m.boxWidth}" height="${m.boxHeight}" rx="${m.boxHeight * 0.32}" fill="#171e34"/>
      <clipPath id="${prefix}-caption-${index}"><rect x="${m.left + m.fontSize * 0.28}" y="${m.top}" width="${Math.max(0, m.boxWidth - m.fontSize * 0.56)}" height="${m.boxHeight}"/></clipPath>
      <text clip-path="url(#${prefix}-caption-${index})" x="${m.left + m.boxWidth / 2}" y="${m.top + m.boxHeight / 2}" fill="white" text-anchor="middle" dominant-baseline="central" font-size="${m.fontSize}" font-family="${font}" font-weight="700">${escapeXml(label)}</text>` : ''}
      </g>`
  }).join('')
}

export function makeSvg(source: Size & { url: string }, project: Project, animated = true) {
  return makeTourSvg([{ source, points: project.points }], project.theme, animated)
}

export function makeTourSvg(shots: Shot<Size & { url: string }>[], themeName: Theme, animated = true) {
  const tour = buildTour(shots)
  const frame = fitFrame(shots[0].source)
  const { pad, totalWidth, totalHeight } = frame
  const theme = themes[themeName]
  const end = 'end' in theme ? theme.end : null
  const animation = animated && (shots.length > 1 || shots[0].points.length > 0)
  const shown = animation ? shots : shots.slice(0, 1)
  const at = (time: number) => percent(time, tour.duration)
  const backdrop = `<rect width="${totalWidth}" height="${totalHeight}" fill="${end ? 'url(#backdrop)' : theme.background}" rx="${pad * 0.34}"/>`
  const styles: string[] = []
  const layers = shown.map(({ source, points }, shotIndex) => {
    const { x, y, width, height } = fitShot(source, frame)
    const { timeline, start } = tour.scenes[shotIndex]
    const name = `shot-${shotIndex}`
    const cameraId = shotIndex === 0 ? 'camera' : `camera-${shotIndex}`
    if (animation && points.length) {
      const cameraFrames = timeline.frames.map(({ at: time, camera }) =>
        `${at(start + time)}{transform:translate(${(camera.x * width).toFixed(4)}px,${(camera.y * height).toFixed(4)}px) scale(${camera.scale})}`).join('')
      styles.push(
        `#${cameraId}{transform-origin:0 0;animation:${name}-move ${tour.duration}s cubic-bezier(.333333,0,.666667,1) infinite}
        @keyframes ${name}-move{${cameraFrames}}`,
        ...timeline.stops.map(({ index, start: show, end: hide }) =>
          `#${name}-label-${index}{animation:${name}-note-${index} ${tour.duration}s steps(1,end) infinite;opacity:0}
          @keyframes ${name}-note-${index}{0%,${at(start + hide)},100%{opacity:0}${at(start + show)}{opacity:1}}`),
      )
    }
    if (shotIndex > 0) {
      styles.push(`#${name}{animation:${name}-fade ${tour.duration}s linear infinite}
        @keyframes ${name}-fade{0%,${at(start - tour.fade)}{opacity:0}${at(start)},100%{opacity:1}}`)
    }
    return `<g id="${name}"${shotIndex ? ' class="later-shot" opacity="0"' : ''}>${backdrop}
      <g transform="translate(${pad + x} ${pad + y})">
        <clipPath id="${name}-viewport"><rect width="${width}" height="${height}" rx="${pad * 0.24}"/></clipPath>
        <g clip-path="url(#${name}-viewport)">
          <rect width="${width}" height="${height}" fill="${theme.matte}"/>
          <g id="${cameraId}" class="camera"><image xlink:href="${escapeXml(source.url)}" width="${width}" height="${height}" preserveAspectRatio="none"/></g>
          ${animation ? svgNotes(points, themeName, { width, height }, name) : ''}
        </g>
      </g>
    </g>`
  }).join('')
  if (shown.length > 1) {
    styles.push(`#tour-loop{animation:tour-return ${tour.duration}s linear infinite}
      @keyframes tour-return{0%,${at(tour.duration - tour.fade)}{opacity:0}100%{opacity:1}}`)
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}" role="img">
    <title>Screenshot tour</title>
    <defs>${end ? `<linearGradient id="backdrop" x2="1" y2="1"><stop stop-color="${theme.background}"/><stop offset="1" stop-color="${end}"/></linearGradient>` : ''}</defs>
    ${styles.length ? `<style>${styles.join('\n')}
      @media (prefers-reduced-motion:reduce){.camera,.note,.later-shot{animation:none!important}.note,.later-shot{display:none}}
    </style>` : ''}
    ${layers}
    ${shown.length > 1 ? '<g id="tour-loop" class="later-shot" opacity="0"><use xlink:href="#shot-0"/></g>' : ''}
  </svg>`
}

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export function tourOverlay(frame: Frame, count: number) {
  if (count <= 1) return
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(frame.totalWidth, frame.totalHeight).getContext('2d', { alpha: false })
  }
  const canvas = document.createElement('canvas')
  canvas.width = frame.totalWidth
  canvas.height = frame.totalHeight
  return canvas.getContext('2d', { alpha: false })
}

function drawShot(ctx: Context, image: CanvasImageSource, frame: Frame, project: Project, timeline: Timeline, time = 0, box = { x: 0, y: 0, width: frame.width, height: frame.height }) {
  const theme = themes[project.theme]
  const { pad, totalWidth, totalHeight } = frame
  const { x, y, width, height } = box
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
  ctx.translate(pad + x, pad + y)
  ctx.beginPath()
  ctx.roundRect(0, 0, width, height, pad * 0.24)
  ctx.clip()
  ctx.fillStyle = theme.matte
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(image, width * camera.x, height * camera.y, width * camera.scale, height * camera.scale)
  if (active !== undefined) {
    const point = project.points[active]
    const m = callout(point, box)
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

export function drawTourFrame(
  ctx: Context, shots: Shot<Size & { element: CanvasImageSource }>[], frame: Frame,
  theme: Theme, tour: Tour, time: number, overlay?: Context | null,
) {
  const { index, localTime, fade } = tourFrameAt(tour, time)
  const paint = (context: Context, shotIndex: number, atTime: number) => {
    const { source, points } = shots[shotIndex]
    drawShot(context, source.element, frame, { version: 1, theme, points },
      tour.scenes[shotIndex].timeline, atTime, fitShot(source, frame))
  }
  paint(ctx, index, localTime)
  if (fade && fade.opacity > 0 && overlay) {
    paint(overlay, fade.index, 0)
    ctx.save()
    ctx.globalAlpha = fade.opacity
    ctx.drawImage(overlay.canvas, 0, 0)
    ctx.restore()
  }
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

export function tourGifSamples(tour: Tour) {
  return tour.scenes.flatMap(({ start, end, timeline }) => {
    const frames = gifSamples(timeline).map(sample => ({ ...sample, time: start + sample.time }))
    if (tour.fade) {
      const steps = Math.max(1, Math.round(tour.fade * 12))
      const centiseconds = Math.round(tour.fade * 100)
      for (let index = 0; index < steps; index++) {
        frames.push({
          time: end + tour.fade * index / steps,
          delay: 10 * (Math.round((index + 1) * centiseconds / steps) - Math.round(index * centiseconds / steps)),
        })
      }
    }
    return frames
  })
}
