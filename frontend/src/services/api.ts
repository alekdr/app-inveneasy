import axios from 'axios'
import { supabase } from './supabase'
import { getCachedUserId } from './offline/user-scope'
import { compressImage } from './imageCompression'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// El nombre de la nube y el preset son públicos. El API secret NO va aquí.
const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Interceptor para añadir token de Supabase a las requests del backend
api.interceptors.request.use(async (config) => {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

/** Limpia un nombre para usarlo como carpeta de Cloudinary. */
function folderSegment(value: string, fallback: string): string {
  const clean = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return clean || fallback
}

/**
 * Carpeta ordenada por usuario y por sección:
 * inveneasy/<usuario>/<armario|deseos|recetas>/
 */
function cloudinaryFolder(section: string): string {
  const userId = folderSegment(getCachedUserId() || 'anonimo', 'anonimo')
  return `inveneasy/${userId}/${folderSegment(section, 'general')}`
}

/**
 * Sube la imagen directo a Cloudinary con un preset sin firma.
 * El preset define el permiso en Cloudinary, así la app no guarda secretos.
 */
async function uploadToCloudinaryUnsigned(
  file: File | Blob,
  section: string
): Promise<{
  image_url: string
  public_id: string
}> {
  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    throw new Error('Cloudinary sin preset configurado')
  }

  const formData = new FormData()
  formData.append('file', file)
  formData.append('upload_preset', UPLOAD_PRESET)
  formData.append('folder', cloudinaryFolder(section))

  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: 'POST',
    body: formData,
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.error?.message || `Error Cloudinary (${res.status})`)
  }

  const data = await res.json()
  return {
    image_url: data.secure_url,
    public_id: data.public_id,
  }
}

/**
 * Sube una imagen a través del backend. El secreto de Cloudinary vive
 * solo en el servidor.
 */
async function uploadViaBackend(file: File | Blob, section: string): Promise<{
  image_url: string
  public_id: string
}> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('section', section)

  const response = await api.post('/api/upload-image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000,
  })
  return response.data
}

/**
 * Sube una imagen: primero intenta Cloudinary sin firma (funciona en el
 * teléfono sin la PC) y, si falla, usa el backend.
 */
export async function uploadImage(
  file: File | Blob,
  section = 'general'
): Promise<{
  image_url: string
  public_id: string
}> {
  // Comprime la foto antes de enviarla para ahorrar datos y espacio.
  const prepared = await compressImage(file)

  if (CLOUD_NAME && UPLOAD_PRESET) {
    try {
      return await uploadToCloudinaryUnsigned(prepared, section)
    } catch (err) {
      console.warn('Subida directa a Cloudinary falló, intentando vía backend...', err)
    }
  }

  return uploadViaBackend(prepared, section)
}

const PENDING_DELETES_KEY = 'inveneasy:pending-deletes'

function readPending(): string[] {
  try {
    const raw = localStorage.getItem(PENDING_DELETES_KEY)
    return raw ? (JSON.parse(raw) as string[]) : []
  } catch {
    return []
  }
}

function writePending(ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(PENDING_DELETES_KEY, JSON.stringify(ids))
    else localStorage.removeItem(PENDING_DELETES_KEY)
  } catch {
    // sin almacenamiento: se pierde la lista, no la app
  }
}

/**
 * Elimina una imagen de Cloudinary a través del backend.
 * El borrado necesita firma, por eso siempre pasa por el servidor.
 * Si el backend no responde, el borrado se guarda y se reintenta luego.
 */
export async function deleteImage(publicId: string) {
  try {
    await api.delete(`/api/delete-image/${encodeURIComponent(publicId)}`)
  } catch {
    const ids = readPending()
    if (!ids.includes(publicId)) writePending([...ids, publicId])
  }
}

/**
 * Reintenta los borrados que quedaron pendientes cuando el backend
 * no estaba disponible.
 */
export async function flushPendingDeletes() {
  const ids = readPending()
  if (!ids.length) return
  const rest: string[] = []
  for (const id of ids) {
    try {
      await api.delete(`/api/delete-image/${encodeURIComponent(id)}`)
    } catch {
      rest.push(id)
    }
  }
  writePending(rest)
}

/**
 * Traduce el error real de una subida de imagen a un mensaje claro.
 */
export function getUploadErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) {
    return `No se pudo subir la foto: ${err.message}`
  }
  if (axios.isAxiosError(err)) {
    if (err.response) {
      const detail = (err.response.data as { detail?: string } | undefined)?.detail
      return `No se pudo subir la foto: ${detail || `error ${err.response.status}`}`
    }
    if (err.code === 'ECONNABORTED') {
      return 'La subida tardó demasiado (timeout). Revisa tu conexión.'
    }
    return 'No se pudo conectar con el servidor. Revisa tu conexión a internet.'
  }
  return 'No se pudo subir la foto'
}
