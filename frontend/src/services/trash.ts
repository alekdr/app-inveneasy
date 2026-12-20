// Papelera local de 30 días: guarda una copia de lo borrado antes de quitarlo de Supabase.
// Sin conexión, el borrado se encola y la copia se guarda igual para poder restaurar.
import { supabase } from './supabase'
import { offlineDb } from './offline/database'
import { enqueueOperation } from './offline/sync-queue'
import { refreshPendingCount } from './offline/sync-engine'
import {
  isNetworkError,
  markNetworkFailure,
  markNetworkSuccess,
} from './offline/query-cache'
import { getCachedUserId } from './offline/user-scope'

export type TrashTable =
  | 'financial_transactions'
  | 'debts'
  | 'routines'
  | 'habits'
  | 'goals'
  | 'wishlist_items'
  | 'recipes'
  | 'calendar_events'
  | 'closet_items'

export interface TrashItem {
  key: string
  table: TrashTable
  label: string
  section: string
  row: Record<string, unknown>
  deleted_at: string
}

const STORAGE_KEY = 'inven_trash'
export const TRASH_DAYS = 30
const MAX_AGE_MS = TRASH_DAYS * 24 * 60 * 60 * 1000

const SECTION_LABEL: Record<TrashTable, string> = {
  financial_transactions: 'Finanzas',
  debts: 'Deudas',
  routines: 'Rutinas',
  habits: 'Hábitos',
  goals: 'Metas',
  wishlist_items: 'Deseos',
  recipes: 'Recetas',
  calendar_events: 'Calendario',
  closet_items: 'Armario',
}

function readAll(): TrashItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeAll(items: TrashItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch (err) {
    console.warn('No se pudo guardar la papelera:', err)
  }
}

function buildLabel(table: TrashTable, row: Record<string, unknown>): string {
  const text = (value: unknown) => (typeof value === 'string' ? value : '')
  switch (table) {
    case 'financial_transactions':
      return `${row.type === 'expense' ? 'Gasto' : 'Ingreso'} · ${text(row.description) || text(row.category) || 'Movimiento'}`
    case 'debts':
      return `Deuda · ${text(row.creditor) || 'Sin nombre'}`
    default:
      return text(row.title) || text(row.name) || 'Elemento'
  }
}

/** Elementos de la papelera, sin los que ya pasaron de 30 días. */
export function getTrashItems(): TrashItem[] {
  const now = Date.now()
  const all = readAll()
  const alive = all.filter((item) => {
    const time = new Date(item.deleted_at).getTime()
    return Number.isFinite(time) && now - time < MAX_AGE_MS
  })
  if (alive.length !== all.length) writeAll(alive)
  return alive.sort(
    (a, b) => new Date(b.deleted_at).getTime() - new Date(a.deleted_at).getTime()
  )
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Busca una copia del registro en la caché local de lecturas. */
async function findRowInCaches(id: string): Promise<Record<string, unknown> | undefined> {
  try {
    const rows = await offlineDb.query_cache.toArray()
    for (const entry of rows) {
      const data = entry.data
      const lists: unknown[][] = []
      if (Array.isArray(data)) lists.push(data)
      else if (isPlainObject(data)) {
        for (const value of Object.values(data)) {
          if (Array.isArray(value)) lists.push(value)
        }
      }
      for (const list of lists) {
        const found = list.find((item) => isPlainObject(item) && item.id === id)
        if (isPlainObject(found)) return found
      }
    }
  } catch {
    // sin caché: no hay copia para restaurar
  }
  return undefined
}

function cacheKeyMatchesTable(table: TrashTable, key: string): boolean {
  switch (table) {
    case 'financial_transactions':
      return key.startsWith('finances:') || key.startsWith('dashboard:transactions:')
    case 'debts':
      return key.startsWith('finances:')
    case 'routines':
      return key.startsWith('routines:')
    case 'habits':
      return key.startsWith('habits:')
    case 'goals':
      return key.startsWith('goals:')
    case 'wishlist_items':
      return key === 'wishlist'
    case 'recipes':
      return key.startsWith('recipes:')
    case 'calendar_events':
      return key.startsWith('calendar_events:')
    case 'closet_items':
      return key.startsWith('closet_items:')
  }
}

function stripUserPrefix(key: string): string {
  return key.replace(/^u:[^:]+:/, '')
}

/** Ajusta las copias locales cuando se borra o se restaura un registro. */
async function patchCaches(
  table: TrashTable,
  apply: (key: string, list: Record<string, unknown>[]) => Record<string, unknown>[] | undefined
): Promise<void> {
  try {
    const entries = await offlineDb.query_cache.toArray()
    for (const entry of entries) {
      const key = stripUserPrefix(entry.key)
      if (!cacheKeyMatchesTable(table, key)) continue
      const data = entry.data
      if (Array.isArray(data)) {
        const next = apply(key, data.filter(isPlainObject))
        if (next) {
          await offlineDb.query_cache.put({ ...entry, data: next, updated_at: new Date().toISOString() })
        }
        continue
      }
      if (!isPlainObject(data)) continue

      // finances guarda varias listas dentro de un objeto.
      if (key.startsWith('finances:')) {
        const field =
          table === 'financial_transactions'
            ? 'transactions'
            : table === 'debts'
              ? 'debts'
              : null
        if (field && Array.isArray(data[field])) {
          const next = apply(`${key}:${field}`, (data[field] as unknown[]).filter(isPlainObject))
          if (next) {
            await offlineDb.query_cache.put({
              ...entry,
              data: { ...data, [field]: next },
              updated_at: new Date().toISOString(),
            })
          }
        }
        continue
      }

      if (key.startsWith('routines:') && Array.isArray(data.userRoutines)) {
        const next = apply(`${key}:userRoutines`, (data.userRoutines as unknown[]).filter(isPlainObject))
        if (next) {
          await offlineDb.query_cache.put({
            ...entry,
            data: { ...data, userRoutines: next },
            updated_at: new Date().toISOString(),
          })
        }
      }
    }
  } catch {
    // la caché es opcional; la cola y la papelera ya quedaron guardadas
  }
}

async function removeRowFromCaches(table: TrashTable, id: string): Promise<void> {
  await patchCaches(table, (_key, list) => list.filter((row) => row.id !== id))
}

async function addRowToCaches(table: TrashTable, row: Record<string, unknown>): Promise<void> {
  await patchCaches(table, (key, list) => {
    if (list.some((item) => item.id === row.id)) return undefined
    if (key.startsWith('routines:')) {
      return key.endsWith(':userRoutines') ? [row, ...list] : undefined
    }
    if (key.startsWith('finances:')) {
      const isTarget =
        (table === 'financial_transactions' && key.endsWith(':transactions')) ||
        (table === 'debts' && key.endsWith(':debts'))
      return isTarget ? [row, ...list] : undefined
    }
    if (key.startsWith('dashboard:transactions:')) {
      return table === 'financial_transactions' ? [row, ...list] : undefined
    }
    if (key.startsWith('recipes:')) {
      return key === 'recipes:{}' ? [row, ...list] : undefined
    }
    return [row, ...list]
  })
}

/** Borra de Supabase y deja una copia recuperable durante 30 días. */
export async function trashAndDelete(
  table: TrashTable,
  id: string,
  knownRow?: Record<string, unknown>
): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Inicia sesión para borrar')

  let row: Record<string, unknown> | undefined = knownRow

  try {
    if (!row) {
      const { data: found, error: readError } = await supabase
        .from(table)
        .select('*')
        .eq('id', id)
        .eq('user_id', user.id)
        .maybeSingle()
      if (readError) throw readError
      row = (found as Record<string, unknown> | null) ?? undefined
    }

    const { error } = await supabase
      .from(table)
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)
    if (error) throw error
    markNetworkSuccess()
  } catch (err) {
    if (!isNetworkError(err)) throw err

    markNetworkFailure()
    await enqueueOperation({
      user_id: user.id,
      table,
      record_id: id,
      action: 'delete',
      payload: { id },
    })
    await refreshPendingCount(user.id)
    if (!row) row = await findRowInCaches(id)
    await removeRowFromCaches(table, id)
    if (!row) return
  }

  await removeRowFromCaches(table, id)
  if (!row) return
  const savedRow = row

  const items = readAll().filter(
    (item) => !(item.table === table && item.row.id === id)
  )
  items.push({
    key: `${table}:${id}`,
    table,
    label: buildLabel(table, savedRow),
    section: SECTION_LABEL[table],
    row: savedRow,
    deleted_at: new Date().toISOString(),
  })
  writeAll(items)
}

/** Vuelve a crear el registro con sus datos originales. */
export async function restoreTrashItem(key: string): Promise<void> {
  const items = readAll()
  const item = items.find((entry) => entry.key === key)
  if (!item) throw new Error('El elemento ya no está en la papelera')

  try {
    const { error } = await supabase.from(item.table).insert(item.row)
    if (error) throw error
    markNetworkSuccess()
    await addRowToCaches(item.table, item.row)
  } catch (err) {
    if (!isNetworkError(err)) throw err

    markNetworkFailure()
    const userId =
      (typeof item.row.user_id === 'string' && item.row.user_id) ||
      getCachedUserId() ||
      ''
    if (!userId) throw err

    const recordId = typeof item.row.id === 'string' ? item.row.id : undefined
    await enqueueOperation({
      user_id: userId,
      table: item.table,
      record_id: recordId,
      action: 'insert',
      payload: item.row,
    })
    await refreshPendingCount(userId)
    await addRowToCaches(item.table, item.row)
  }

  writeAll(items.filter((entry) => entry.key !== key))
}

export function removeTrashItem(key: string): void {
  writeAll(readAll().filter((entry) => entry.key !== key))
}

export function emptyTrash(): void {
  writeAll([])
}

export function getTrashDaysLeft(item: TrashItem): number {
  const elapsed = Date.now() - new Date(item.deleted_at).getTime()
  return Math.max(0, TRASH_DAYS - Math.floor(elapsed / (24 * 60 * 60 * 1000)))
}
