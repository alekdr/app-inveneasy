// Exporta todo: datos de la cuenta, preferencias y fotos dentro de un ZIP.
import { supabase } from './supabase'
import { createZip, type ZipFile } from './zip'

const TABLES = [
  'closet_categories',
  'closet_subcategories',
  'closet_items',
  'routines',
  'routine_logs',
  'financial_transactions',
  'shopping_items',
  'savings',
  'debts',
  'category_budgets',
  'fixed_expenses',
  'habits',
  'habit_logs',
  'calendar_events',
  'wishlist_items',
  'goals',
  'recipes',
  'recipe_logs',
] as const

const IMAGE_FIELDS: { table: string; field: string }[] = [
  { table: 'closet_items', field: 'image_url' },
  { table: 'closet_categories', field: 'icon_url' },
  { table: 'closet_subcategories', field: 'icon_url' },
  { table: 'wishlist_items', field: 'image_url' },
  { table: 'recipes', field: 'image_url' },
]

function extensionFor(blob: Blob, url: string): string {
  if (blob.type.includes('png')) return '.png'
  if (blob.type.includes('webp')) return '.webp'
  if (blob.type.includes('gif')) return '.gif'
  const match = url.split('?')[0].match(/\.(jpe?g|png|webp|gif)$/i)
  return match ? `.${match[1].toLowerCase().replace('jpeg', 'jpg')}` : '.jpg'
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Junta los datos de la cuenta, las preferencias locales y todas las fotos.
 * Devuelve cuántos archivos de foto entraron en el ZIP.
 */
export async function exportEverythingZip(
  onProgress?: (message: string) => void
): Promise<{ photos: number }> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Inicia sesión para exportar')

  const data: Record<string, Record<string, unknown>[]> = {}
  for (const table of TABLES) {
    onProgress?.(`Leyendo ${table}…`)
    const { data: rows, error } = await supabase
      .from(table)
      .select('*')
      .eq('user_id', user.id)
    if (error) {
      console.warn(`No se pudo leer ${table}:`, error.message)
      continue
    }
    data[table] = (rows ?? []) as Record<string, unknown>[]
  }

  const encoder = new TextEncoder()
  const files: ZipFile[] = []
  let photos = 0

  for (const { table, field } of IMAGE_FIELDS) {
    const rows = data[table] ?? []
    for (const row of rows) {
      const url = row[field]
      if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) continue
      onProgress?.(`Descargando fotos… (${photos + 1})`)
      try {
        const res = await fetch(url)
        if (!res.ok) continue
        const blob = await res.blob()
        const name = `fotos/${table}/${row.id}${extensionFor(blob, url)}`
        files.push({ name, data: new Uint8Array(await blob.arrayBuffer()) })
        row[field] = name
        photos += 1
      } catch (err) {
        console.warn(`No se pudo descargar la foto ${url}:`, err)
      }
    }
  }

  const preferences: Record<string, string | null> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key && key.startsWith('inven_') && key !== 'inven_trash') {
      preferences[key] = localStorage.getItem(key)
    }
  }

  const payload = {
    app: 'InvenEasy',
    exported_at: new Date().toISOString(),
    cuenta: { id: user.id, email: user.email },
    fotos: photos,
    preferencias: preferences,
    datos: data,
  }

  files.unshift({
    name: 'datos.json',
    data: encoder.encode(JSON.stringify(payload, null, 2)),
  })
  files.push({
    name: 'LEEME.txt',
    data: encoder.encode(
      'Copia completa de InvenEasy.\n\n' +
        'datos.json: todos tus registros y preferencias.\n' +
        'fotos/: las imágenes que tenías en la nube.\n\n' +
        'La papelera de 30 días no entra en esta copia.\n'
    ),
  })

  onProgress?.('Creando el archivo…')
  const zip = createZip(files)
  const date = new Date().toISOString().split('T')[0]
  downloadBlob(zip, `InvenEasy_Completo_${date}.zip`)
  return { photos }
}
