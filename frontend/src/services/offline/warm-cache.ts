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
import { fetchCategoryBudgets, fetchFixedExpenses } from '../finances'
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
      // Logs de hábitos de los últimos 30 días (para Estadísticas).
      const since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29)
      const sinceStr = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, '0')}-${String(since.getDate()).padStart(2, '0')}`
      const { data, error } = await supabase
        .from('habit_logs')
        .select('habit_id, log_date, status')
        .eq('user_id', user.id)
        .gte('log_date', sinceStr)
        .lte('log_date', today)
      if (error) throw error
      await writeCache(`habit_logs:30d:${today}`, data ?? [])
    },
    async () => {
      // Prendas con uso más reciente (para Estadísticas).
      const { data, error } = await supabase
        .from('closet_items')
        .select('id, name, image_url, updated_at, created_at')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(8)
      if (error) throw error
      await writeCache(`closet_items:recent:${user.id}`, data ?? [])
    },
    async () => {
      // Finanzas: una sola copia con sus seis listas.
      const [trans, shops, savs, dbs, budgets, fixed] = await Promise.all([
        supabase
          .from('financial_transactions')
          .select('*')
          .eq('user_id', user.id)
          .order('transaction_date', { ascending: false }),
        supabase
          .from('shopping_items')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('savings')
          .select('*')
          .eq('user_id', user.id)
          .order('saving_date', { ascending: false }),
        supabase
          .from('debts')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
        fetchCategoryBudgets(),
        fetchFixedExpenses(),
      ])
      if (trans.error) throw trans.error
      if (shops.error) throw shops.error
      if (savs.error) throw savs.error
      if (dbs.error) throw dbs.error
      const transactions = trans.data ?? []
      await writeCache(`finances:${user.id}`, {
        transactions,
        shopping: shops.data ?? [],
        savings: savs.data ?? [],
        debts: dbs.data ?? [],
        budgets: budgets ?? [],
        fixed: fixed ?? [],
      })
      await writeCache(`dashboard:transactions:${user.id}`, transactions)
    },
    async () => {
      const { data, error } = await supabase
        .from('recipe_logs')
        .select('*')
        .eq('user_id', user.id)
        .order('cooked_date', { ascending: false })
        .limit(50)
      if (error) throw error
      await writeCache('recipe_logs:all', data ?? [])
    },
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
