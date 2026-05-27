export type CropRect = {
  x: number
  y: number
  size: number
}

const ICON_IMAGE_MAX_BYTES = 512 * 1024
const ICON_OUTPUT_SIZE = 128

const SUPPORTED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml'
])

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('图片读取失败'))
    }
    reader.onerror = () => reject(new Error('图片读取失败'))
    reader.readAsDataURL(file)
  })
}

export function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('图片格式无效'))
    image.src = dataUrl
  })
}

export function createInitialCropRect(width: number, height: number): CropRect {
  const size = Math.min(width, height)
  return {
    x: (width - size) / 2,
    y: (height - size) / 2,
    size
  }
}

export function clampCropRect(rect: CropRect, width: number, height: number): CropRect {
  const maxSize = Math.min(width, height)
  const size = Math.max(24, Math.min(rect.size, maxSize))
  const x = Math.max(0, Math.min(rect.x, width - size))
  const y = Math.max(0, Math.min(rect.y, height - size))
  return { x, y, size }
}

export async function readIconImageSource(file: File): Promise<string> {
  if (!SUPPORTED_MIME_TYPES.has(file.type)) {
    throw new Error('仅支持 PNG、JPG、WebP、GIF、SVG 图片')
  }

  if (file.size > ICON_IMAGE_MAX_BYTES) {
    throw new Error('图片不能超过 512KB')
  }

  return readFileAsDataUrl(file)
}

export async function rotateImageDataUrl(dataUrl: string, clockwise = true): Promise<string> {
  const image = await loadImage(dataUrl)
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('图片处理失败')

  if (clockwise) {
    canvas.width = image.height
    canvas.height = image.width
    ctx.translate(canvas.width, 0)
    ctx.rotate(Math.PI / 2)
  } else {
    canvas.width = image.height
    canvas.height = image.width
    ctx.translate(0, canvas.height)
    ctx.rotate(-Math.PI / 2)
  }

  ctx.drawImage(image, 0, 0)
  return canvas.toDataURL('image/png')
}

export async function cropImageToIcon(sourceDataUrl: string, crop: CropRect): Promise<string> {
  const image = await loadImage(sourceDataUrl)
  const rect = clampCropRect(crop, image.width, image.height)

  const canvas = document.createElement('canvas')
  canvas.width = ICON_OUTPUT_SIZE
  canvas.height = ICON_OUTPUT_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('图片处理失败')

  ctx.drawImage(image, rect.x, rect.y, rect.size, rect.size, 0, 0, ICON_OUTPUT_SIZE, ICON_OUTPUT_SIZE)
  return canvas.toDataURL('image/png')
}

export function isSvgDataUrl(dataUrl: string): boolean {
  return dataUrl.startsWith('data:image/svg+xml')
}
