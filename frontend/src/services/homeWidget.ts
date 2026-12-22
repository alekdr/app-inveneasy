import { Capacitor, registerPlugin } from '@capacitor/core'
import { supabase } from './supabase'
import { getTodayQuote } from './dailyQuote'

interface HomeWidgetPlugin {
  update(options: {
    quote: string
    accessToken?: string
    refreshToken?: string
    userId?: string
    supabaseUrl?: string
    supabaseAnonKey?: string
  }): Promise<void>
  clearSession(): Promise<void>
  setEnabled(options: { enabled: boolean }): Promise<void>
  isEnabled(): Promise<{ enabled: boolean }>
  consumeAction(): Promise<{ action: string | null }>
}

const HomeWidget = registerPlugin<HomeWidgetPlugin>('HomeWidget')

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || 'https://wpanurtrwzenzembfivt.supabase.co'
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_kKQoyKCvm_GUNUMdbpI2MA_Zb3FKR24'

/**
 * Envía la frase del día al widget de Android (y a su notificación).
 * Si algo falla o no es Android, no hace nada.
 */
export async function updateHomeWidget(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return

    const { data } = await supabase.auth.getSession()
    const session = data.session
    await HomeWidget.update({
      quote: getTodayQuote(),
      accessToken: session?.access_token,
      refreshToken: session?.refresh_token,
      userId: user.id,
      supabaseUrl,
      supabaseAnonKey,
    })
  } catch {
    // El widget es opcional; no debe romper la app.
  }
}

/** Borra la sesión guardada para el cuadro rápido del widget al cerrar sesión. */
export async function clearHomeWidgetSession(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    await HomeWidget.clearSession()
  } catch {
    // Sin plugin nativo: no hace nada.
  }
}

/** Activa o desactiva el widget de inicio y su notificación fija. */
export async function setHomeWidgetEnabled(enabled: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  await HomeWidget.setEnabled({ enabled })
}

/** Indica si el widget está activado (por defecto sí). */
export async function isHomeWidgetEnabled(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true
  try {
    const { enabled } = await HomeWidget.isEnabled()
    return enabled !== false
  } catch {
    return true
  }
}

/**
 * Acción pendiente cuando el usuario toca "Gasto" o "Ingreso" en el widget.
 */
export async function consumeHomeWidgetAction(): Promise<'expense' | 'income' | null> {
  if (!Capacitor.isNativePlatform()) return null
  try {
    const { action } = await HomeWidget.consumeAction()
    if (action === 'expense' || action === 'income') return action
    return null
  } catch {
    return null
  }
}
