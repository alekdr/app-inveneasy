import { offlineDb } from './database'
import type { SyncActionType, SyncOperation, SyncOperationStatus } from './types'

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export interface EnqueueInput {
  user_id: string
  table: string
  record_id?: string
  action: SyncActionType
  payload: Record<string, unknown>
  options?: Record<string, unknown>
  base_version?: number
}

/**
 * Encola una operación en IndexedDB con coalescencia automática para evitar duplicados:
 * - insert + update => insert con payload fusionado
 * - insert + delete => elimina la operación pendiente (nunca llegó al servidor)
 * - update + update => update con payload fusionado
 */
export async function enqueueOperation(input: EnqueueInput): Promise<SyncOperation | null> {
  const now = new Date().toISOString()
  const recordId =
    input.record_id ||
    (typeof input.payload.id === 'string' && input.payload.id) ||
    generateUuid()

  const existing = await offlineDb.sync_queue
    .where('[user_id+status]')
    .equals([input.user_id, 'pending'])
    .filter((op) => op.table === input.table && op.record_id === recordId)
    .first()

  if (existing) {
    if (existing.action === 'insert' && (input.action === 'update' || input.action === 'upsert')) {
      const merged: SyncOperation = {
        ...existing,
        payload: { ...existing.payload, ...input.payload, id: recordId },
        updated_at: now,
      }
      await offlineDb.sync_queue.put(merged)
      return merged
    }

    if (existing.action === 'insert' && input.action === 'delete') {
      await offlineDb.sync_queue.delete(existing.id)
      return null
    }

    if ((existing.action === 'update' || existing.action === 'upsert') && input.action === 'update') {
      const merged: SyncOperation = {
        ...existing,
        payload: { ...existing.payload, ...input.payload },
        updated_at: now,
      }
      await offlineDb.sync_queue.put(merged)
      return merged
    }
  }

  const operation: SyncOperation = {
    id: generateUuid(),
    user_id: input.user_id,
    table: input.table,
    record_id: recordId,
    action: input.action,
    payload: { ...input.payload },
    options: input.options,
    status: 'pending',
    base_version: input.base_version,
    attempts: 0,
    last_error: null,
    created_at: now,
    updated_at: now,
  }

  await offlineDb.sync_queue.put(operation)
  return operation
}

export async function getPendingOperations(userId: string): Promise<SyncOperation[]> {
  if (!userId) return []
  return offlineDb.sync_queue
    .where('user_id')
    .equals(userId)
    .filter((op) => op.status === 'pending' || op.status === 'failed')
    .sortBy('created_at')
}

export async function getPendingCount(userId: string): Promise<number> {
  if (!userId) return 0
  return offlineDb.sync_queue
    .where('user_id')
    .equals(userId)
    .filter((op) => op.status === 'pending' || op.status === 'failed' || op.status === 'syncing')
    .count()
}

export async function updateOperationStatus(
  operationId: string,
  status: SyncOperationStatus,
  lastError?: string | null
): Promise<void> {
  const op = await offlineDb.sync_queue.get(operationId)
  if (!op) return
  await offlineDb.sync_queue.put({
    ...op,
    status,
    attempts: status === 'failed' || status === 'syncing' ? op.attempts + (status === 'syncing' ? 1 : 0) : op.attempts,
    last_error: lastError !== undefined ? lastError : op.last_error,
    updated_at: new Date().toISOString(),
  })
}

export async function markOperationSynced(operationId: string): Promise<void> {
  await offlineDb.sync_queue.delete(operationId)
}

export async function clearUserQueue(userId: string): Promise<void> {
  if (!userId) return
  await offlineDb.sync_queue.where('user_id').equals(userId).delete()
}
