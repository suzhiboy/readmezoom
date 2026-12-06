import { loadImage, normalizeScreenshot } from './input.ts'
import type { Screenshot } from './input.ts'
import { parseProject } from './scene.ts'
import type { Project, Theme } from './scene.ts'
import { maxShots } from './tour.ts'
import type { Shot } from './tour.ts'

export const maxProjectBytes = 76_000_000
const maxDataLength = 18_000_000
const pngPrefix = 'data:image/png;base64,'

export function serializeTour(shots: Shot<Screenshot>[], theme: Theme) {
  return JSON.stringify({
    version: 2, theme,
    shots: shots.map(({ source, points }) => ({ name: source.name.slice(0, 255), image: source.url, points })),
  })
}

type SavedFile = { kind: 'settings'; project: Project } |
  { kind: 'tour'; theme: Theme; shots: Shot<Screenshot>[] }

export async function readProjectFile(file: File): Promise<SavedFile> {
  if (file.size > maxProjectBytes) throw new Error('Project is too large')
  const decoded: unknown = JSON.parse(await file.text())
  if (!decoded || typeof decoded !== 'object' || !('version' in decoded) || decoded.version !== 2) {
    return { kind: 'settings', project: parseProject(decoded) }
  }
  if (!('shots' in decoded) || !Array.isArray(decoded.shots) ||
      !decoded.shots.length || decoded.shots.length > maxShots || !('theme' in decoded)) {
    throw new Error('Invalid tour')
  }
  const theme = parseProject({ version: 1, theme: decoded.theme, points: [] }).theme
  const entries = decoded.shots.map(shot => {
    if (!shot || typeof shot !== 'object' || typeof shot.name !== 'string' || !shot.name ||
        shot.name.length > 255 || typeof shot.image !== 'string' || shot.image.length > maxDataLength ||
        !shot.image.startsWith(pngPrefix + 'iVBORw0KGgo')) throw new Error('Invalid screenshot in project')
    const { points } = parseProject({ version: 1, theme, points: shot.points })
    return { url: shot.image as string, name: shot.name as string, points }
  })
  const shots = await Promise.all(entries.map(async ({ url, name, points }) => {
    const element = await loadImage(url)
    const { naturalWidth: width, naturalHeight: height } = element
    if (!width || !height || width > 1800 || height > 1800) throw new Error('Invalid screenshot size')
    return { source: await normalizeScreenshot(element, name), points }
  }))
  return { kind: 'tour', theme, shots }
}
