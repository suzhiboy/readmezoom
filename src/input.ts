export type Screenshot = {
  name: string
  url: string
  element: HTMLImageElement
  width: number
  height: number
}

export function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Image could not be decoded'))
    image.src = url
  })
}

export async function normalizeScreenshot(image: HTMLImageElement, name: string): Promise<Screenshot> {
  if (!image.naturalWidth || !image.naturalHeight) throw new Error('Empty image')
  const scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  // Re-encoding flattens animated inputs and drops source metadata.
  const url = canvas.toDataURL('image/png')
  return { name, url, element: await loadImage(url), width: canvas.width, height: canvas.height }
}

export async function screenshotFrom(file: File | string, name: string): Promise<Screenshot> {
  if (typeof file !== 'string' && file.size > 20_000_000) throw new Error('File is too large')
  if (typeof file !== 'string') {
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
    const png = [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    const webp = String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
    if (!png && !jpeg && !webp) throw new Error('Unsupported image format')
  }
  const url = typeof file === 'string' ? file : URL.createObjectURL(file)
  try {
    return await normalizeScreenshot(await loadImage(url), name)
  } finally {
    if (typeof file !== 'string') URL.revokeObjectURL(url)
  }
}

export function downloadFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
