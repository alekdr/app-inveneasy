// Papelera local de 30 días: guarda una copia de lo borrado antes de quitarlo de Supabase.
import { supabase } from './supabase'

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
      return `${row.type === 'expense' ? 'Gasto' : 'Ingreso'} · ${text(row.description) || text(row.category)}`
    case 'debts':
      return `Deuda · ${text(row.creditor)}`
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

/** Borra de Supabase y deja una copia recuperable durante 30 días. */
export async function trashAndDelete(table: TrashTable, id: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Inicia sesión para borrar')

  const { data: row, error: readError } = await supabase
    .from(table)
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle()
  if (readError) throw readError

  const { error } = await supabase
    .from(table)
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)
  if (error) throw error

  if (!row) return

  const items = readAll().filter(
    (item) => !(item.table === table && item.row.id === id)
  )
  items.push({
    key: `${table}:${id}`,
    table,
    label: buildLabel(table, row),
    section: SECTION_LABEL[table],
    row,
    deleted_at: new Date().toISOString(),
  })
  writeAll(items)
}

/** Vuelve a crear el registro con sus datos originales. */
export async function restoreTrashItem(key: string): Promise<void> {
  const items = readAll()
  const item = items.find((entry) => entry.key === key)
  if (!item) throw new Error('El elemento ya no está en la papelera')

  const { error } = await supabase.from(item.table).insert(item.row)
  if (error) throw error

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
