import {
  supabase,
  fetchCategories,
  fetchSubcategories,
  fetchCalendarEvents,
  fetchHabits,
  fetchRecipes,
  fetchRecipesStats,
  fetchWishlist,
} from '../supabase'
import { writeCache } from './query-cache'

/**
 * Guarda una copia de las secciones principales mientras hay internet.
 * Así el modo sin conexión muestra datos aunque la pantalla no se haya abierto
 * todavía en este teléfono.
 */
export async function warmOfflineCache(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return

  const today = new Date().toISOString().split('T')[0]
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const firstDay = `${now.getFullYear()}-${month}-01`
  const lastDayNum = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const lastDay = `${now.getFullYear()}-${month}-${String(lastDayNum).padStart(2, '0')}`

  const tasks: Array<() => Promise<unknown>> = [
    async () => {
      const categories = await fetchCategories()
      for (const category of categories ?? []) {
        await fetchSubcategories(category.id)
      }
    },
    () => fetchWishlist(),
    () => fetchHabits(today),
    () => fetchRecipes(),
    () => fetchRecipesStats(),
    () => fetchCalendarEvents(firstDay, lastDay),
    async () => {
      const { data, error } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', user.id)
        .order('is_completed', { ascending: true })
        .order('target_date', { ascending: true })
      if (error) throw error
      await writeCache(`goals:${user.id}`, data ?? [])
    },
    async () => {
      const [routinesRes, logsRes, historyRes] = await Promise.all([
        supabase
          .from('routines')
          .select('*')
          .eq('user_id', user.id)
          .eq('is_active', true)
          .order('created_at', { ascending: true }),
        supabase
          .from('routine_logs')
          .select('*')
          .eq('user_id', user.id)
          .eq('log_date', today),
        supabase
          .from('routine_logs')
          .select('log_date, status')
          .eq('user_id', user.id)
          .eq('status', 'completed'),
      ])
      if (routinesRes.error) throw routinesRes.error
      if (logsRes.error) throw logsRes.error
      await writeCache(`routines:${user.id}:${today}`, {
        userRoutines: routinesRes.data ?? [],
        logs: logsRes.data ?? [],
        allLogs: historyRes.data ?? [],
      })
    },
  ]

  for (const task of tasks) {
    try {
      await task()
    } catch {
      // Sin red o sin datos: se sigue con la siguiente sección.
    }
  }
}
