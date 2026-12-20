import { Capacitor, registerPlugin } from '@capacitor/core'
import { supabase } from './supabase'
import { getTodayQuote } from './dailyQuote'

interface HomeWidgetPlugin {
  update(options: { quote: string }): Promise<void>
  consumeAction(): Promise<{ action: string | null }>
}

const HomeWidget = registerPlugin<HomeWidgetPlugin>('HomeWidget')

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

    await HomeWidget.update({ quote: getTodayQuote() })
  } catch {
    // El widget es opcional; no debe romper la app.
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
