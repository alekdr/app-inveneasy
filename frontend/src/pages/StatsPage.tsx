import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IoArrowBackOutline,
  IoFlameOutline,
  IoShirtOutline,
  IoWalletOutline,
  IoStatsChartOutline,
} from 'react-icons/io5'
import { supabase, fetchHabits } from '../services/supabase'
import { cachedRead } from '../services/offline/query-cache'
import { formatCurrency, getSavedCurrency } from '../services/currency'
import { useAuthStore } from '../stores/authStore'
import { SkeletonLoader } from '../components/SkeletonLoader'
import type { FinancialTransaction, HabitWithProgress } from '../types'

interface MonthBucket {
  key: string
  label: string
  income: number
  expense: number
}

interface HabitLogRow {
  habit_id: string
  log_date: string
  status: string
}

interface RecentItem {
  id: string
  name: string
  image_url: string | null
  updated_at: string | null
  created_at: string | null
}

function buildMonthBuckets(transactions: FinancialTransaction[]): MonthBucket[] {
  const now = new Date()
  const buckets: MonthBucket[] = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const label = new Intl.DateTimeFormat('es-CO', { month: 'short' }).format(d).replace('.', '')
    buckets.push({ key, label, income: 0, expense: 0 })
  }
  const byKey = new Map(buckets.map((b) => [b.key, b]))
  transactions.forEach((t) => {
    const key = (t.transaction_date || '').slice(0, 7)
    const bucket = byKey.get(key)
    if (!bucket) return
    const amount = Number(t.amount || 0)
    if (t.type === 'income') bucket.income += amount
    else bucket.expense += amount
  })
  return buckets
}

function shortDate(value: string | null): string {
  if (!value) return 'Sin fecha'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return 'Sin fecha'
  return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' }).format(d)
}

export default function StatsPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const currency = getSavedCurrency()
  const money = (value: number) => formatCurrency(value, currency)

  const [loading, setLoading] = useState(true)
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([])
  const [habits, setHabits] = useState<HabitWithProgress[]>([])
  const [habitLogs, setHabitLogs] = useState<HabitLogRow[]>([])
  const [recentItems, setRecentItems] = useState<RecentItem[]>([])

  useEffect(() => {
    let active = true
    const today = new Date().toISOString().split('T')[0]
    const now = new Date()
    const since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29)
    const sinceStr = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, '0')}-${String(since.getDate()).padStart(2, '0')}`

    const load = async () => {
      if (!user?.id) {
        if (active) setLoading(false)
        return
      }
      try {
        const [trans, habitsData, logs, items] = await Promise.allSettled([
          cachedRead<FinancialTransaction[]>(`dashboard:transactions:${user.id}`, async () => {
            const { data, error } = await supabase
              .from('financial_transactions')
              .select('*')
              .eq('user_id', user.id)
            if (error) throw error
            return (data || []) as FinancialTransaction[]
          }),
          fetchHabits(today),
          cachedRead<HabitLogRow[]>(`habit_logs:30d:${today}`, async () => {
            const { data, error } = await supabase
              .from('habit_logs')
              .select('habit_id, log_date, status')
              .eq('user_id', user.id)
              .gte('log_date', sinceStr)
              .lte('log_date', today)
            if (error) throw error
            return (data || []) as HabitLogRow[]
          }),
          cachedRead<RecentItem[]>(`closet_items:recent:${user.id}`, async () => {
            const { data, error } = await supabase
              .from('closet_items')
              .select('id, name, image_url, updated_at, created_at')
              .eq('user_id', user.id)
              .order('updated_at', { ascending: false })
              .limit(8)
            if (error) throw error
            return (data || []) as RecentItem[]
          }),
        ])

        if (!active) return
        if (trans.status === 'fulfilled') setTransactions(trans.value || [])
        if (habitsData.status === 'fulfilled') setHabits((habitsData.value || []) as HabitWithProgress[])
        if (logs.status === 'fulfilled') setHabitLogs(logs.value || [])
        if (items.status === 'fulfilled') setRecentItems(items.value || [])
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [user?.id])

  const months = useMemo(() => buildMonthBuckets(transactions), [transactions])
  const maxMonthValue = useMemo(
    () => Math.max(1, ...months.flatMap((m) => [m.income, m.expense])),
    [months]
  )
  const totalExpense = months.reduce((sum, m) => sum + m.expense, 0)

  const habitStats = useMemo(() => {
    const completedByHabit = new Map<string, Set<string>>()
    habitLogs.forEach((log) => {
      if (log.status !== 'completed') return
      if (!completedByHabit.has(log.habit_id)) completedByHabit.set(log.habit_id, new Set())
      completedByHabit.get(log.habit_id)!.add(log.log_date)
    })
    return habits.map((habit) => {
      const days = completedByHabit.get(habit.id)?.size || 0
      const percent = Math.min(100, Math.round((days / 30) * 100))
      return { ...habit, completedDays: days, percent }
    })
  }, [habits, habitLogs])

  const avgHabitPercent = useMemo(() => {
    if (habitStats.length === 0) return 0
    return Math.round(habitStats.reduce((sum, h) => sum + h.percent, 0) / habitStats.length)
  }, [habitStats])

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="pressable rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-2.5 text-[var(--text-muted)]"
          aria-label="Volver al inicio"
        >
          <IoArrowBackOutline size={18} />
        </button>
        <div>
          <p className="eyebrow flex items-center gap-1.5">
            <IoStatsChartOutline size={13} className="text-[var(--accent)]" /> Resumen
          </p>
          <h1 className="display mt-0.5 text-[24px] font-bold text-[var(--text)] md:text-3xl">
            Estadísticas
          </h1>
        </div>
      </div>

      {/* Gastos por mes */}
      <section className="glass-card p-5" aria-label="Gastos por mes">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IoWalletOutline size={18} className="text-[var(--accent)]" />
            <h2 className="text-sm font-bold text-[var(--text)]">Gastos por mes</h2>
          </div>
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">Últimos 6 meses</span>
        </div>

        {loading ? (
          <SkeletonLoader type="card" height={176} className="mt-4 rounded-2xl" />
        ) : totalExpense === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-[var(--line-strong)] p-5 text-center text-xs font-semibold text-[var(--text-muted)]">
            Aún no hay gastos registrados en este periodo.
          </p>
        ) : (
          <>
            <div className="mt-2 flex items-center gap-3 text-[11px] font-semibold text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--danger)]" /> Gastos
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--success)]" /> Ingresos
              </span>
            </div>
            <div className="mt-4 flex h-44 items-end justify-between gap-2 sm:gap-4">
              {months.map((m) => (
                <div key={m.key} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                  <div className="flex h-36 w-full items-end justify-center gap-1.5">
                    <div
                      className="w-1/3 max-w-5 rounded-t-md bg-[var(--danger)]/80 transition-all"
                      style={{ height: `${Math.max(2, (m.expense / maxMonthValue) * 100)}%` }}
                      title={`Gastos ${m.label}: ${money(m.expense)}`}
                    />
                    <div
                      className="w-1/3 max-w-5 rounded-t-md bg-[var(--success)]/80 transition-all"
                      style={{ height: `${Math.max(2, (m.income / maxMonthValue) * 100)}%` }}
                      title={`Ingresos ${m.label}: ${money(m.income)}`}
                    />
                  </div>
                  <span className="text-[10px] font-bold capitalize text-[var(--text-muted)]">{m.label}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-[var(--line)] pt-3 text-xs">
              <span className="font-semibold text-[var(--text-muted)]">Gasto total del periodo</span>
              <span className="num font-bold text-[var(--text)]">{money(totalExpense)}</span>
            </div>
          </>
        )}
      </section>

      {/* Constancia de hábitos */}
      <section className="glass-card p-5" aria-label="Constancia de hábitos">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IoFlameOutline size={18} className="text-amber-500" />
            <h2 className="text-sm font-bold text-[var(--text)]">Constancia de hábitos</h2>
          </div>
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">Últimos 30 días</span>
        </div>

        {loading ? (
          <SkeletonLoader type="list" height={64} className="mt-4 rounded-2xl" />
        ) : habitStats.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-[var(--line-strong)] p-5 text-center text-xs font-semibold text-[var(--text-muted)]">
            Crea hábitos para ver aquí tu constancia.
          </p>
        ) : (
          <>
            <div className="mt-4 flex items-center gap-4">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-[8px] border-[var(--accent-soft)]">
                <span className="num text-lg font-bold text-[var(--text)]">{avgHabitPercent}%</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                Promedio de cumplimiento de tus hábitos activos en los últimos 30 días.
              </p>
            </div>
            <div className="mt-4 flex flex-col gap-3">
              {habitStats.map((h) => (
                <div key={h.id} className="rounded-2xl bg-[var(--surface-muted)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-[var(--text)]">{h.name}</span>
                    <span className="shrink-0 text-[11px] font-bold text-[var(--text-muted)]">
                      {h.completedDays}/30 días · {h.percent}%
                    </span>
                  </div>
                  <div className="progress-track mt-2">
                    <div className="progress-fill" style={{ width: `${h.percent}%` }} />
                  </div>
                  <p className="mt-1.5 text-[10px] font-semibold text-[var(--text-muted)]">
                    Racha actual: {h.current_streak || 0} {h.current_streak === 1 ? 'día' : 'días'} · Mejor: {h.best_streak || 0}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Prendas más usadas */}
      <section className="glass-card p-5" aria-label="Prendas más usadas">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IoShirtOutline size={18} className="text-[var(--accent)]" />
            <h2 className="text-sm font-bold text-[var(--text)]">Prendas más usadas</h2>
          </div>
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">Uso reciente</span>
        </div>

        {loading ? (
          <SkeletonLoader type="list" height={64} className="mt-4 rounded-2xl" />
        ) : recentItems.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-[var(--line-strong)] p-5 text-center text-xs font-semibold text-[var(--text-muted)]">
            Aún no tienes prendas agregadas al armario.
          </p>
        ) : (
          <div className="mt-4 flex flex-col gap-2">
            {recentItems.slice(0, 5).map((item, index) => (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-2xl bg-[var(--surface-muted)] p-2.5"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[11px] font-bold text-[var(--accent)]">
                  {index + 1}
                </span>
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    loading="lazy"
                    className="h-11 w-11 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface)] text-xs font-bold text-[var(--text-muted)]">
                    {item.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[var(--text)]">{item.name}</p>
                  <p className="text-[10px] font-semibold text-[var(--text-muted)]">
                    Último uso: {shortDate(item.updated_at || item.created_at)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
