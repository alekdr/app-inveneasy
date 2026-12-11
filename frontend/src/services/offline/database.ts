import Dexie, { type Table } from 'dexie'
import type {
  ConflictRecord,
  OfflineEntityMeta,
  SyncMeta,
  SyncOperation,
  UserSessionCache,
} from './types'

export interface QueryCacheRow {
  key: string
  data: unknown
  updated_at: string
}

/**
 * Base de datos local IndexedDB administrada con Dexie.js.
 * Almacena todas las entidades de InvenEasy aisladas por user_id,
 * la cola persistente de sincronización, metadatos incrementales y conflictos.
 */
export class InvenOfflineDB extends Dexie {
  closet_categories!: Table<OfflineEntityMeta, string>
  closet_subcategories!: Table<OfflineEntityMeta, string>
  closet_items!: Table<OfflineEntityMeta, string>
  routines!: Table<OfflineEntityMeta, string>
  routine_logs!: Table<OfflineEntityMeta, string>
  financial_transactions!: Table<OfflineEntityMeta, string>
  shopping_items!: Table<OfflineEntityMeta, string>
  savings!: Table<OfflineEntityMeta, string>
  debts!: Table<OfflineEntityMeta, string>
  budgets!: Table<OfflineEntityMeta, string>
  fixed_expenses!: Table<OfflineEntityMeta, string>
  habits!: Table<OfflineEntityMeta, string>
  habit_logs!: Table<OfflineEntityMeta, string>
  calendar_events!: Table<OfflineEntityMeta, string>
  wishlist_items!: Table<OfflineEntityMeta, string>
  goals!: Table<OfflineEntityMeta, string>
  recipes!: Table<OfflineEntityMeta, string>
  recipe_logs!: Table<OfflineEntityMeta, string>

  sync_queue!: Table<SyncOperation, string>
  sync_meta!: Table<SyncMeta, string>
  user_session_cache!: Table<UserSessionCache, string>
  conflicts!: Table<ConflictRecord, string>
  query_cache!: Table<QueryCacheRow, string>

  constructor() {
    super('inveneasy_offline_db')

    this.version(1).stores({
      closet_categories: 'id, user_id, updated_at, deleted_at, _dirty',
      closet_subcategories: 'id, user_id, category_id, updated_at, deleted_at, _dirty',
      closet_items: 'id, user_id, subcategory_id, updated_at, deleted_at, _dirty',
      routines: 'id, user_id, updated_at, deleted_at, _dirty',
      routine_logs: 'id, user_id, routine_id, log_date, updated_at, deleted_at, _dirty',
      financial_transactions: 'id, user_id, transaction_date, type, updated_at, deleted_at, _dirty',
      shopping_items: 'id, user_id, updated_at, deleted_at, _dirty',
      savings: 'id, user_id, updated_at, deleted_at, _dirty',
      debts: 'id, user_id, updated_at, deleted_at, _dirty',
      budgets: 'id, user_id, updated_at, deleted_at, _dirty',
      fixed_expenses: 'id, user_id, updated_at, deleted_at, _dirty',
      habits: 'id, user_id, updated_at, deleted_at, _dirty',
      habit_logs: 'id, user_id, habit_id, log_date, updated_at, deleted_at, _dirty',
      calendar_events: 'id, user_id, event_date, updated_at, deleted_at, _dirty',
      wishlist_items: 'id, user_id, updated_at, deleted_at, _dirty',
      goals: 'id, user_id, goal_type, updated_at, deleted_at, _dirty',
      recipes: 'id, user_id, category, updated_at, deleted_at, _dirty',
      recipe_logs: 'id, user_id, recipe_id, updated_at, deleted_at, _dirty',

      sync_queue: 'id, user_id, table, record_id, status, created_at, [user_id+status]',
      sync_meta: 'user_id',
      user_session_cache: 'user_id',
      conflicts: 'id, user_id, table, record_id, resolved, created_at',
    })

    // v2: cache de lecturas para que las pantallas funcionen sin conexión.
    this.version(2).stores({
      query_cache: 'key, updated_at',
    })
  }
}

export const offlineDb = new InvenOfflineDB()

export const SYNCABLE_TABLES = [
  'closet_categories',
  'closet_subcategories',
  'closet_items',
  'routines',
  'routine_logs',
  'financial_transactions',
  'shopping_items',
  'savings',
  'debts',
  'budgets',
  'fixed_expenses',
  'habits',
  'habit_logs',
  'calendar_events',
  'wishlist_items',
  'goals',
  'recipes',
  'recipe_logs',
] as const

/**
 * Limpia únicamente los datos locales de un usuario específico (aislamiento de cuentas).
 */
export async function clearUserOfflineData(userId: string): Promise<void> {
  if (!userId) return
  await offlineDb.transaction('rw', offlineDb.tables, async () => {
    for (const tableName of SYNCABLE_TABLES) {
      await offlineDb.table(tableName).where('user_id').equals(userId).delete()
    }
    await offlineDb.sync_queue.where('user_id').equals(userId).delete()
    await offlineDb.sync_meta.where('user_id').equals(userId).delete()
    await offlineDb.user_session_cache.where('user_id').equals(userId).delete()
    await offlineDb.conflicts.where('user_id').equals(userId).delete()
  })
}
