import { supabase } from './supabase'
import {
  clearUserQueue,
  enqueueOperation,
  getOnlineStatus,
  getPendingOperations,
  hasRecentNetworkFailure,
  initSyncEngine,
  refreshPendingCount,
  runSync,
} from './offline'
import type { SyncActionType } from './offline'

export interface OfflineAction {
  id: string
  table: string
  action: 'insert' | 'upsert' | 'delete'
  payload: Record<string, unknown>
  options?: Record<string, unknown>
  timestamp: number
  lastError?: string | null
}

export function isOnline(): boolean {
  return getOnlineStatus() && !hasRecentNetworkFailure()
}

export async function getOfflineQueue(): Promise<OfflineAction[]> {
  const { data } = await supabase.auth.getUser()
  const userId = data.user?.id
  if (!userId) return []
  const ops = await getPendingOperations(userId)
  return ops.map((op) => ({
    id: op.id,
    table: op.table,
    action: (op.action === 'update' ? 'upsert' : op.action) as OfflineAction['action'],
    payload: op.payload,
    options: op.options,
    timestamp: Date.parse(op.created_at) || Date.now(),
    lastError: op.last_error,
  }))
}

export async function addToOfflineQueue(action: {
  table: string
  action: SyncActionType
  payload: Record<string, unknown>
  options?: Record<string, unknown>
  user_id?: string
}): Promise<void> {
  let userId = action.user_id || (typeof action.payload.user_id === 'string' ? action.payload.user_id : '')
  if (!userId) {
    try {
      const { data } = await supabase.auth.getUser()
      userId = data.user?.id ?? ''
    } catch {
      userId = ''
    }
  }
  if (!userId) return

  await enqueueOperation({
    user_id: userId,
    table: action.table,
    action: action.action,
    payload: action.payload,
    options: action.options,
  })
  await refreshPendingCount(userId)
}

export async function clearOfflineQueue(): Promise<void> {
  const { data } = await supabase.auth.getUser()
  const userId = data.user?.id
  if (!userId) return
  await clearUserQueue(userId)
  await refreshPendingCount(userId)
}

export async function syncOfflineQueue(): Promise<number> {
  return runSync()
}

export function initOfflineSyncListener(): void {
  initSyncEngine()
}
