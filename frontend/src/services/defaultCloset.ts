// Categorías y subcategorías por defecto del armario (según el README).
// Cada usuario nuevo recibe su propia copia; no se comparten entre cuentas.
import { supabase } from './supabase'

export interface DefaultClosetCategory {
  name: string
  subcategories: string[]
}

export const DEFAULT_CLOSET: DefaultClosetCategory[] = [
  {
    name: 'Ropa',
    subcategories: ['Pantalones', 'Interiores', 'Torso'],
  },
  {
    name: 'Aseo',
    subcategories: ['Pies', 'Boca', 'Cuerpo', 'Cabello', 'Cara'],
  },
  {
    name: 'Calzado',
    subcategories: ['Deportivos', 'Formales', 'Descanso', 'Medias'],
  },
  {
    name: 'Accesorios',
    subcategories: [
      'Estilo personal',
      'Cabeza',
      'Ojo y cara',
      'Tecnología',
      'Bolsillo',
      'Funcionales',
    ],
  },
]

let seeding: Promise<boolean> | null = null

/**
 * Crea las categorías y subcategorías por defecto solo si el usuario todavía
 * no tiene ninguna. Es seguro llamarla en cada inicio de sesión.
 */
export function ensureDefaultCloset(): Promise<boolean> {
  if (!seeding) {
    seeding = seed().finally(() => {
      seeding = null
    })
  }
  return seeding
}

async function seed(): Promise<boolean> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return false

  const { count, error: countError } = await supabase
    .from('closet_categories')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)

  if (countError) throw countError
  if ((count ?? 0) > 0) return false

  for (let index = 0; index < DEFAULT_CLOSET.length; index++) {
    const category = DEFAULT_CLOSET[index]
    const { data: created, error } = await supabase
      .from('closet_categories')
      .insert({
        user_id: user.id,
        name: category.name,
        sort_order: index,
      })
      .select('id')
      .single()

    if (error) throw error
    if (!created) continue

    const { error: subError } = await supabase.from('closet_subcategories').insert(
      category.subcategories.map((name, subIndex) => ({
        category_id: created.id,
        user_id: user.id,
        name,
        sort_order: subIndex,
      }))
    )
    if (subError) throw subError
  }

  return true
}
