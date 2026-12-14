import { offlineDb } from './database'
import { getCachedUserId } from './user-scope'

/**
 * Cache de lecturas (IndexedDB) para que las pantallas muestren sus datos
 * cuando no hay conexión. También recuerda si la red falló hace poco, para
 * que las escrituras se guarden en la cola local en vez de perderse.
 */

const FAILURE_TTL_MS = 45_000

let networkFailedAt: number | null = null

export function hasRecentNetworkFailure(): boolean {
  return networkFailedAt !== null && Date.now() - networkFailedAt < FAILURE_TTL_MS
}

export function markNetworkFailure(): void {
  networkFailedAt = Date.now()
}

export function markNetworkSuccess(): void {
  networkFailedAt = null
}

function looksLikeNetworkError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase()
  if (!msg) return false
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network error') ||
    msg.includes('load failed') ||
    msg.includes('timeout') ||
    msg.includes('offline') ||
    msg.includes('err_')
  )
}

/** Separa la caché por cuenta: dos usuarios en el mismo teléfono no se mezclan. */
function scopedKey(key: string): string {
  const userId = getCachedUserId()
  return userId ? `u:${userId}:${key}` : key
}

/** Lee del cache y escribe directo, sin esperar a la red. */
export async function readCache<T>(key: string): Promise<T | undefined> {
  const row = await offlineDb.query_cache.get(scopedKey(key))
  return row ? (row.data as T) : undefined
}

export async function writeCache(key: string, data: unknown): Promise<void> {
  await offlineDb.query_cache.put({
    key: scopedKey(key),
    data,
    updated_at: new Date().toISOString(),
  })
}

/**
 * Ejecuta la petición y guarda el resultado. Si no hay conexión (o la red
 * falla), devuelve la última copia guardada en vez de romper la pantalla.
 */
export async function cachedRead<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const offline =
    hasRecentNetworkFailure() || (typeof navigator !== 'undefined' && navigator.onLine === false)

  if (offline) {
    const cached = await readCache<T>(key)
    if (cached !== undefined) return cached
  }

  try {
    const data = await fetcher()
    markNetworkSuccess()

    // Sin conexión, una respuesta vacía no debe borrar lo que ya se veía.
    if (offline && Array.isArray(data) && data.length === 0) {
      const cached = await readCache<T>(key)
      if (Array.isArray(cached) && cached.length > 0) return cached
    }

    await writeCache(key, data)
    return data
  } catch (err) {
    if (looksLikeNetworkError(err) || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      markNetworkFailure()
    }
    const cached = await readCache<T>(key)
    if (cached !== undefined) return cached
    throw err
  }
}

export async function clearQueryCache(): Promise<void> {
  await offlineDb.query_cache.clear()
  networkFailedAt = null
}
