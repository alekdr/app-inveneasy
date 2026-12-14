import { toast } from 'sonner'
import { api } from '../api'
import { supabase } from '../supabase'
import { offlineDb, SYNCABLE_TABLES } from './database'
import {
  getOnlineStatus,
  initNetworkMonitor,
  subscribeAppResume,
  subscribeNetworkStatus,
} from './network-monitor'
import {
  getPendingCount,
  getPendingOperations,
  markOperationSynced,
  updateOperationStatus,
} from './sync-queue'
import { recordConflict, resolveLastWriteWins } from './conflict-resolver'
import type { OfflineEntityMeta, SyncOperation, SyncOverallStatus } from './types'

export interface SyncStatusSnapshot {
  status: SyncOverallStatus
  online: boolean
  pendingCount: number
  lastSyncedAt: string | null
  lastError: string | null
}

type SyncListener = (snapshot: SyncStatusSnapshot) => void

let currentUserId: string | null = null
let isSyncing = false
let engineInitialized = false
let lastStatus: SyncOverallStatus = getOnlineStatus() ? 'online' : 'offline'
let lastSyncedAt: string | null = null
let lastError: string | null = null
let pendingCountCache = 0

const listeners = new Set<SyncListener>()

function emitSnapshot() {
  const snapshot: SyncStatusSnapshot = {
    status: lastStatus,
    online: getOnlineStatus(),
    pendingCount: pendingCountCache,
    lastSyncedAt,
    lastError,
  }
  listeners.forEach((cb) => {
    try {
      cb(snapshot)
    } catch {
      // ignore
    }
  })
}

export function getSyncSnapshot(): SyncStatusSnapshot {
  return {
    status: lastStatus,
    online: getOnlineStatus(),
    pendingCount: pendingCountCache,
    lastSyncedAt,
    lastError,
  }
}

export function subscribeSyncStatus(listener: SyncListener): () => void {
  listeners.add(listener)
  listener(getSyncSnapshot())
  return () => listeners.delete(listener)
}

export async function refreshPendingCount(userId?: string | null): Promise<number> {
  const uid = userId ?? currentUserId
  if (!uid) {
    pendingCountCache = 0
    emitSnapshot()
    return 0
  }
  pendingCountCache = await getPendingCount(uid)
  if (!isSyncing) {
    if (!getOnlineStatus()) {
      lastStatus = 'offline'
    } else if (pendingCountCache > 0) {
      lastStatus = 'pending'
    } else if (lastError) {
      lastStatus = 'error'
    } else {
      lastStatus = lastSyncedAt ? 'synced' : 'online'
    }
  }
  emitSnapshot()
  return pendingCountCache
}

export async function setSyncUser(userId: string | null): Promise<void> {
  currentUserId = userId
  if (userId) {
    const meta = await offlineDb.sync_meta.get(userId)
    lastSyncedAt = meta?.last_synced_at ?? null
    lastError = meta?.last_error ?? null
  } else {
    lastSyncedAt = null
    lastError = null
    pendingCountCache = 0
  }
  await refreshPendingCount(userId)
}

async function pushOperationDirectSupabase(op: SyncOperation): Promise<'synced' | 'failed'> {
  try {
    if (op.action === 'insert') {
      const { error } = await supabase.from(op.table).insert(op.payload)
      if (error && !String(error.message).toLowerCase().includes('duplicate')) throw error
      return 'synced'
    }
    if (op.action === 'upsert') {
      const { error } = await supabase.from(op.table).upsert(op.payload, op.options)
      if (error) throw error
      return 'synced'
    }
    if (op.action === 'update') {
      const { error } = await supabase
        .from(op.table)
        .update(op.payload)
        .eq('id', op.record_id)
      if (error) throw error
      return 'synced'
    }
    if (op.action === 'delete') {
      const match = Object.keys(op.payload).length > 0 ? op.payload : { id: op.record_id }
      const { error } = await supabase.from(op.table).delete().match(match)
      if (error) throw error
      return 'synced'
    }
    return 'synced'
  } catch (err) {
    await updateOperationStatus(
      op.id,
      'failed',
      err instanceof Error ? err.message : 'Error de sincronización'
    )
    return 'failed'
  }
}

async function pushBatchViaApi(
  userId: string,
  ops: SyncOperation[]
): Promise<SyncOperation[] | null> {
  try {
    const response = await api.post('/sync/push', {
      operations: ops.map((op) => ({
        operation_id: op.id,
        table: op.table,
        record_id: op.record_id,
        action: op.action,
        payload: op.payload,
        base_version: op.base_version ?? null,
        client_updated_at: op.updated_at,
      })),
    })

    const results: Array<{
      operation_id: string
      status: 'synced' | 'conflict' | 'failed'
      server_record?: Record<string, unknown>
      error?: string
    }> = response.data?.results ?? []

    if (results.length === 0) return ops
    const needsFallback: SyncOperation[] = []

    for (const res of results) {
      const op = ops.find((o) => o.id === res.operation_id)
      if (!op) continue
      if (res.status === 'synced') {
        await markOperationSynced(op.id)
        if (res.server_record && SYNCABLE_TABLES.includes(op.table as (typeof SYNCABLE_TABLES)[number])) {
          await offlineDb.table(op.table).put({
            ...(res.server_record as OfflineEntityMeta),
            _dirty: 0,
          })
        }
      } else if (res.status === 'conflict') {
        await updateOperationStatus(op.id, 'conflict', res.error ?? 'Conflicto de versión')
        if (res.server_record) {
          await recordConflict(userId, op.table, op.record_id, op.payload, res.server_record)
        }
      } else {
        await updateOperationStatus(op.id, 'failed', res.error ?? 'Error del servidor')
        needsFallback.push(op)
      }
    }

    // Las operaciones que la API no procesó se reintentan por Supabase directo.
    return needsFallback
  } catch {
    return null
  }
}

async function pullIncrementalChanges(userId: string): Promise<void> {
  const meta = await offlineDb.sync_meta.get(userId)
  const since = meta?.last_synced_at ?? null
  try {
    const response = await api.get('/sync/pull', {
      params: since ? { since } : undefined,
    })
    const changes: Record<string, OfflineEntityMeta[]> = response.data?.changes ?? {}
    for (const [tableName, records] of Object.entries(changes)) {
      if (!SYNCABLE_TABLES.includes(tableName as (typeof SYNCABLE_TABLES)[number])) continue
      for (const serverRec of records) {
        const localRec = await offlineDb.table(tableName).get(serverRec.id)
        if (serverRec.deleted_at) {
          if (!localRec?._dirty) {
            await offlineDb.table(tableName).delete(serverRec.id)
          }
          continue
        }
        if (localRec && localRec._dirty) {
          const resolved = resolveLastWriteWins(localRec, serverRec)
          if (resolved.winner === 'server') {
            await offlineDb.table(tableName).put(resolved.record)
          }
        } else {
          await offlineDb.table(tableName).put({ ...serverRec, _dirty: 0 })
        }
      }
    }
  } catch {
    // Backend FastAPI puede no estar corriendo en modo local/offline; no bloquea.
  }
}

/**
 * Ejecuta un ciclo completo de sincronización (push de cola pendiente + pull incremental).
 */
export async function runSync(options?: { silent?: boolean }): Promise<number> {
  if (!getOnlineStatus()) {
    lastStatus = 'offline'
    emitSnapshot()
    return 0
  }

  let uid = currentUserId
  if (!uid) {
    try {
      const { data } = await supabase.auth.getUser()
      uid = data.user?.id ?? null
      if (uid) currentUserId = uid
    } catch {
      uid = null
    }
  }
  if (!uid) return 0
  if (isSyncing) return 0

  isSyncing = true
  lastStatus = 'syncing'
  lastError = null
  emitSnapshot()

  let syncedCount = 0

  try {
    const pending = await getPendingOperations(uid)

    if (pending.length > 0) {
      for (const op of pending) {
        await updateOperationStatus(op.id, 'syncing')
      }

      const unresolved = await pushBatchViaApi(uid, pending)
      if (unresolved !== null) {
        const remaining = await getPendingCount(uid)
        syncedCount = Math.max(0, pending.length - remaining)
      }

      // Fallback: cualquier operación que la API no resolvió se reintenta directo.
      const retryOps = unresolved === null ? pending : unresolved
      for (const op of retryOps) {
        if (!getOnlineStatus()) {
          await updateOperationStatus(op.id, 'pending')
          break
        }
        const result = await pushOperationDirectSupabase(op)
        if (result === 'synced') {
          await markOperationSynced(op.id)
          syncedCount++
        }
      }
    }

    await pullIncrementalChanges(uid)

    const now = new Date().toISOString()
    lastSyncedAt = now
    await offlineDb.sync_meta.put({
      user_id: uid,
      last_synced_at: now,
      last_sync_status: 'synced',
      last_error: null,
      updated_at: now,
    })

    if (syncedCount > 0 && !options?.silent) {
      toast.success(`Sincronización completa: ${syncedCount} cambio${syncedCount === 1 ? '' : 's'} guardado${syncedCount === 1 ? '' : 's'}`)
    }

    const stillPending = await getPendingCount(uid)
    if (stillPending > 0 && !options?.silent) {
      lastStatus = 'error'
      toast.error(
        `No se pudieron subir ${stillPending} cambio${stillPending === 1 ? '' : 's'}. Se reintentarán al reconectar.`
      )
    }
  } catch (err) {
    lastError = err instanceof Error ? err.message : 'Error al sincronizar'
  } finally {
    isSyncing = false
    await refreshPendingCount(uid)
  }

  return syncedCount
}

/**
 * Inicializa el motor de sincronización automática:
 * - Al iniciar la app
 * - Al recuperar conexión a internet
 * - Al volver la app a primer plano
 */
export function initSyncEngine(): void {
  if (engineInitialized) return
  engineInitialized = true

  initNetworkMonitor()

  subscribeNetworkStatus((online) => {
    if (online) {
      toast.info('Conexión recuperada. Sincronizando cambios…', { id: 'inven-net-status' })
      void runSync()
    } else {
      lastStatus = 'offline'
      emitSnapshot()
      toast.warning('Sin conexión. Tus cambios se guardan localmente.', { id: 'inven-net-status' })
    }
  })

  subscribeAppResume(() => {
    if (getOnlineStatus()) {
      void runSync({ silent: true })
    }
  })

  if (getOnlineStatus()) {
    void runSync({ silent: true })
  }
}
