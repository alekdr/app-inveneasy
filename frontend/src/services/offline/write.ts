import {
  isNetworkError,
  markNetworkFailure,
  markNetworkSuccess,
  readCache,
  writeCache,
} from './query-cache'
import { enqueueOperation } from './sync-queue'
import { refreshPendingCount } from './sync-engine'

export { isNetworkError }

/**
 * Escrituras sin conexión: intenta guardar en el servidor y, si la red falla,
 * deja el cambio en la cola local (IndexedDB) y actualiza la copia en caché
 * para que la pantalla lo muestre igual.
 */

function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `local-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export interface OfflineWriteOptions<T> {
  userId: string
  table: string
  action: 'insert' | 'upsert' | 'update' | 'delete'
  payload: Record<string, unknown>
  recordId?: string
  options?: Record<string, unknown>
  /** Intento real contra el servidor. */
  online: () => Promise<T>
  /** Clave de la caché de lectura que hay que ajustar si se guarda local. */
  cacheKey?: string
  /** Recibe la caché actual y el id del registro; devuelve la nueva. */
  updateCache?: (cached: any, recordId: string) => any
  /** Valor que devuelve la pantalla cuando el cambio queda en cola. */
  fallback: (recordId: string) => T
}

export async function writeOnlineOrQueue<T>(opts: OfflineWriteOptions<T>): Promise<T> {
  try {
    const result = await opts.online()
    markNetworkSuccess()
    return result
  } catch (err) {
    if (!isNetworkError(err)) throw err

    markNetworkFailure()
    const recordId = opts.recordId || newId()
    const payload =
      opts.action === 'insert'
        ? { id: recordId, user_id: opts.userId, ...opts.payload }
        : opts.payload

    await enqueueOperation({
      user_id: opts.userId,
      table: opts.table,
      record_id: recordId,
      action: opts.action,
      payload,
      options: opts.options,
    })

    if (opts.cacheKey && opts.updateCache) {
      try {
        const cached = await readCache<unknown>(opts.cacheKey)
        const next = opts.updateCache(cached, recordId)
        if (next !== undefined) await writeCache(opts.cacheKey, next)
      } catch {
        // si la caché falla, el cambio igual queda en la cola
      }
    }

    try {
      await refreshPendingCount(opts.userId)
    } catch {
      // ignore
    }

    return opts.fallback(recordId)
  }
}
