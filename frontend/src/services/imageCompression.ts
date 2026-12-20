/**
 * Comprime una imagen en el teléfono antes de subirla a Cloudinary.
 * Reduce el lado más largo a `maxSide` píxeles y la recodifica en WebP/JPEG.
 * Si algo falla (o la imagen ya es pequeña), devuelve el archivo original.
 */
const DEFAULT_MAX_SIDE = 1600
const DEFAULT_QUALITY = 0.82
const SKIP_BELOW_BYTES = 250 * 1024

function loadImageElement(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('No se pudo leer la imagen'))
    }
    img.src = url
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality)
  })
}

function supportsWebp(): boolean {
  try {
    return document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp')
  } catch {
    return false
  }
}

export async function compressImage(
  file: File | Blob,
  options: { maxSide?: number; quality?: number } = {}
): Promise<Blob> {
  const { maxSide = DEFAULT_MAX_SIDE, quality = DEFAULT_QUALITY } = options
  const type = file.type || ''

  if (typeof document === 'undefined' || typeof Image === 'undefined') return file
  if (!type.startsWith('image/') || type === 'image/gif' || type === 'image/svg+xml') return file
  if (file.size <= SKIP_BELOW_BYTES) return file

  try {
    const img = await loadImageElement(file)
    const width = img.naturalWidth || img.width
    const height = img.naturalHeight || img.height
    if (!width || !height) return file

    const scale = Math.min(1, maxSide / Math.max(width, height))
    const targetWidth = Math.max(1, Math.round(width * scale))
    const targetHeight = Math.max(1, Math.round(height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetWidth
    canvas.height = targetHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight)

    const outputType = type === 'image/png' || supportsWebp() ? 'image/webp' : 'image/jpeg'
    const compressed = await canvasToBlob(canvas, outputType, quality)
    if (!compressed) return file
    if (compressed.size >= file.size) return file
    return compressed
  } catch {
    return file
  }
}
