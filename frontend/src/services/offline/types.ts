export type SyncOperationStatus =
  | 'pending'
  | 'syncing'
  | 'synced'
  | 'failed'
  | 'conflict'

export type SyncActionType = 'insert' | 'upsert' | 'update' | 'delete'

export type SyncOverallStatus =
  | 'online'
  | 'offline'
  | 'syncing'
  | 'synced'
  | 'pending'
  | 'error'

export type SyncableTable =
  | 'closet_categories'
  | 'closet_subcategories'
  | 'closet_items'
  | 'routines'
  | 'routine_logs'
  | 'financial_transactions'
  | 'shopping_items'
  | 'savings'
  | 'debts'
  | 'budgets'
  | 'fixed_expenses'
  | 'habits'
  | 'habit_logs'
  | 'calendar_events'
  | 'wishlist_items'
  | 'goals'
  | 'recipes'
  | 'recipe_logs'

export interface SyncOperation {
  id: string // UUID v4 used as idempotency key
  user_id: string
  table: SyncableTable | string
  record_id: string
  action: SyncActionType
  payload: Record<string, unknown>
  options?: Record<string, unknown>
  status: SyncOperationStatus
  base_version?: number
  attempts: number
  last_error?: string | null
  created_at: string
  updated_at: string
}

export interface SyncMeta {
  user_id: string
  last_synced_at: string | null
  last_sync_status: SyncOverallStatus
  last_error?: string | null
  updated_at: string
}

export interface UserSessionCache {
  user_id: string
  email: string | null
  display_name: string | null
  preferences: Record<string, unknown>
  updated_at: string
}

export interface ConflictRecord {
  id: string
  user_id: string
  table: string
  record_id: string
  local_data: Record<string, unknown>
  server_data: Record<string, unknown>
  resolved: boolean
  resolution?: 'keep_local' | 'keep_server' | 'merge'
  created_at: string
}

export interface OfflineEntityMeta {
  id: string
  user_id?: string
  updated_at?: string
  deleted_at?: string | null
  version?: number
  _dirty?: number // 1 if local unconfirmed changes, 0 if clean
  [key: string]: unknown
}
