import { Capacitor, registerPlugin } from '@capacitor/core'
import { supabase, fetchHabits } from './supabase'
import { cachedRead } from './offline/query-cache'
import { formatCurrency, getSavedCurrency } from './currency'
import type { CalendarEvent, FinancialTransaction, HabitWithProgress } from '../types'

interface HomeWidgetPlugin {
  update(options: {
    habits: string
    tasks: string
    expense: string
  }): Promise<void>
}

const HomeWidget = registerPlugin<HomeWidgetPlugin>('HomeWidget')

/**
 * Calcula el resumen de hoy y lo envía al widget de Android.
 * Si algo falla o no es Android, no hace nada.
 */
export async function updateHomeWidget(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return

    const today = new Date().toISOString().split('T')[0]
    const currency = getSavedCurrency()

    let habitsDone = 0
    let habitsTotal = 0
    try {
      const habits = ((await fetchHabits(today)) || []) as HabitWithProgress[]
      habitsTotal = habits.length
      habitsDone = habits.filter((h) => h.status === 'completed').length
    } catch {
      // sin caché de hábitos todavía
    }

    let expenseToday = 0
    try {
      const transactions = (await cachedRead<FinancialTransaction[]>(
        `dashboard:transactions:${user.id}`,
        async () => {
          const { data, error } = await supabase
            .from('financial_transactions')
            .select('*')
            .eq('user_id', user.id)
          if (error) throw error
          return (data || []) as FinancialTransaction[]
        }
      )) || []
      expenseToday = transactions
        .filter((t) => t.type === 'expense' && t.transaction_date === today)
        .reduce((sum, t) => sum + Number(t.amount || 0), 0)
    } catch {
      // sin caché de finanzas todavía
    }

    let pendingTasks = 0
    try {
      const events = (await cachedRead<CalendarEvent[]>(
        `calendar_events:${today}:${today}`,
        async () => {
          const { data, error } = await supabase
            .from('calendar_events')
            .select('*')
            .eq('user_id', user.id)
            .eq('event_date', today)
          if (error) throw error
          return (data || []) as CalendarEvent[]
        }
      )) || []
      pendingTasks = events.filter((e) => !e.is_completed).length
    } catch {
      // sin caché de calendario todavía
    }

    await HomeWidget.update({
      habits: `${habitsDone}/${habitsTotal}`,
      tasks: String(pendingTasks),
      expense: formatCurrency(expenseToday, currency),
    })
  } catch {
    // El widget es opcional; no debe romper la app.
  }
}
