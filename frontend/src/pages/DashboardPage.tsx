import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IoShirtOutline,
  IoCheckboxOutline,
  IoWalletOutline,
  IoFlameOutline,
  IoCalendarOutline,
  IoHeartOutline,
  IoFlagOutline,
  IoArrowForward,
  IoSearchOutline,
  IoRestaurantOutline,
  IoEyeOutline,
  IoEyeOffOutline,
  IoArrowUpOutline,
  IoArrowDownOutline,
  IoStatsChartOutline,
} from 'react-icons/io5'
import { supabase } from '../services/supabase'
import { fetchHabits } from '../services/supabase'
import { triggerHaptic } from '../services/capacitor'
import { formatCurrency, getSavedCurrency } from '../services/currency'
import WeeklyWrapCard from '../components/WeeklyWrapCard'
import { SkeletonLoader } from '../components/SkeletonLoader'
import { useAuthStore } from '../stores/authStore'
import { cachedRead } from '../services/offline/query-cache'
import { updateHomeWidget } from '../services/homeWidget'
import type { HabitWithProgress, FinancialTransaction } from '../types'

const spaces = [
  { name: 'Estadísticas', description: 'Gastos, hábitos y prendas', path: '/stats', tag: 'Resumen', icon: <IoStatsChartOutline size={21} /> },
  { name: 'Armario', description: 'Prendas, calzado y accesorios', path: '/closet', tag: 'Colección', icon: <IoShirtOutline size={21} /> },
  { name: 'Rutinas', description: 'Tu día, paso a paso', path: '/routines', tag: 'Diario', icon: <IoCheckboxOutline size={21} /> },
  { name: 'Finanzas', description: 'Ingresos, gastos y presupuestos', path: '/finances', tag: 'Orden', icon: <IoWalletOutline size={21} /> },
  { name: 'Hábitos', description: 'Rachas y progreso medible', path: '/habits', tag: 'Enfoque', icon: <IoFlameOutline size={21} /> },
  { name: 'Calendario', description: 'Eventos, tareas y recordatorios', path: '/calendar', tag: 'Agenda', icon: <IoCalendarOutline size={21} /> },
  { name: 'Metas', description: 'Objetivos con fecha y progreso', path: '/goals', tag: 'Progreso', icon: <IoFlagOutline size={21} /> },
  { name: 'Deseos', description: 'Lo que quieres comprar después', path: '/wishlist', tag: 'Wishlist', icon: <IoHeartOutline size={21} /> },
  { name: 'Recetas', description: 'Tu recetario personal', path: '/recipes', tag: 'Cocina', icon: <IoRestaurantOutline size={21} /> },
]

type Period = 7 | 30 | 90

function compact(value: number) {
  return new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 0 }).format(value)
}

/** Serie acumulada real a partir de las transacciones del usuario. */
function buildSeries(transactions: FinancialTransaction[], days: number) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const buckets = Array.from({ length: 12 }, () => 0)

  transactions.forEach((t) => {
    const date = new Date(`${t.transaction_date}T00:00:00`)
    if (Number.isNaN(date.getTime())) return
    const diff = Math.floor((today.getTime() - date.getTime()) / 86400000)
    if (diff < 0 || diff >= days) return
    const index = buckets.length - 1 - Math.floor((diff / days) * buckets.length)
    const amount = Number(t.amount || 0)
    buckets[Math.min(buckets.length - 1, Math.max(0, index))] += t.type === 'income' ? amount : -amount
  })

  let running = 0
  const cumulative = buckets.map((v) => (running += v))
  const min = Math.min(...cumulative, 0)
  const shifted = cumulative.map((v) => v - min)
  const max = Math.max(...shifted, 1)
  const points = shifted.map((v, i) => ({
    x: (i / (shifted.length - 1)) * 100,
    y: 100 - (v / max) * 74 - 13,
    value: v + min,
  }))
  return { points, min, max }
}

function linePath(points: { x: number; y: number }[]) {
  return points.reduce((path, point, i) => {
    if (i === 0) return `M ${point.x} ${point.y}`
    const prev = points[i - 1]
    const cx = (prev.x + point.x) / 2
    return `${path} C ${cx} ${prev.y}, ${cx} ${point.y}, ${point.x} ${point.y}`
  }, '')
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const currency = getSavedCurrency()
  const money = (value: number) => formatCurrency(value, currency)
  const todayStr = new Date().toISOString().split('T')[0]
  const [period, setPeriod] = useState<Period>(30)
  const [showBalance, setShowBalance] = useState(true)
  const [loading, setLoading] = useState(true)

  const [habits, setHabits] = useState<HabitWithProgress[]>([])
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([])
  const [balance, setBalance] = useState<number>(0)
  const [todayExpense, setTodayExpense] = useState<number>(0)

  useEffect(() => {
    let active = true
    const loadTodayStats = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user || !active) return

        const hbData = await fetchHabits(todayStr)
        if (active) setHabits(hbData || [])

        const trans = await cachedRead(`dashboard:transactions:${user.id}`, async () => {
          const { data } = await supabase
            .from('financial_transactions')
            .select('*')
            .eq('user_id', user.id)
          return data || []
        })

        if (trans && active) {
          const typed = trans as FinancialTransaction[]
          setTransactions(typed)
          const inc = typed.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0)
          const exp = typed.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0)
          setBalance(inc - exp)
          setTodayExpense(
            typed.filter((t) => t.type === 'expense' && t.transaction_date === todayStr)
              .reduce((s, t) => s + Number(t.amount || 0), 0)
          )
        }
      } catch {
        // La UI muestra el estado vacío / sin conexión en lugar de cifras falsas
      } finally {
        if (active) setLoading(false)
        void updateHomeWidget()
      }
    }
    loadTodayStats()
    return () => { active = false }
  }, [todayStr])

  const periodStats = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const inPeriod = transactions.filter((t) => {
      const date = new Date(`${t.transaction_date}T00:00:00`)
      const diff = Math.floor((today.getTime() - date.getTime()) / 86400000)
      return diff >= 0 && diff < period
    })
    const income = inPeriod.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0)
    const expense = inPeriod.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0)
    return { income, expense, net: income - expense, count: inPeriod.length }
  }, [transactions, period])

  const series = useMemo(() => buildSeries(transactions, period), [transactions, period])
  const path = linePath(series.points)
  const areaPath = `${path} L 100 100 L 0 100 Z`
  const last = series.points[series.points.length - 1]

  const completedHabits = habits.filter((h) => h.status === 'completed').length
  const habitPercent = habits.length > 0 ? Math.round((completedHabits / habits.length) * 100) : 0
  const userName = (user?.user_metadata?.display_name || user?.email?.split('@')[0] || '').split(' ')[0]
  const greeting = new Date().getHours() < 12 ? 'Buenos días' : new Date().getHours() < 19 ? 'Buenas tardes' : 'Buenas noches'
  const dateLabel = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      {/* Encabezado */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow capitalize">{dateLabel}</p>
          <h1 className="display mt-1 text-[26px] font-bold text-[var(--text)] md:text-3xl">
            {greeting}{userName ? `, ${userName}` : ''}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">Aquí está tu orden de hoy.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            triggerHaptic()
            window.dispatchEvent(new CustomEvent('inven_open_spotlight'))
          }}
          className="pressable flex shrink-0 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-xs font-bold text-[var(--text-muted)] backdrop-blur-xl"
          aria-label="Buscar en InvenEasy"
        >
          <IoSearchOutline size={17} />
          <span className="hidden sm:inline">Buscar</span>
        </button>
      </div>

      {/* HERO AURORA */}
      <section className="aurora-card p-5 md:p-7" aria-label="Resumen de tus finanzas">
        <div className="relative z-10">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/75">Saldo disponible</span>
              <div className="segmented shrink-0" role="group" aria-label="Periodo del gráfico">
                {([7, 30, 90] as Period[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriod(p)}
                    className="segment"
                    data-active={period === p}
                    aria-pressed={period === p}
                  >
                    {p}D
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2.5">
              <p className="num whitespace-nowrap text-[30px] font-bold leading-none text-white sm:text-[38px] md:text-[44px]">
                {showBalance ? money(balance) : '••••••••'}
              </p>
              <button
                type="button"
                onClick={() => { triggerHaptic(); setShowBalance((v) => !v) }}
                className="pressable shrink-0 rounded-full bg-white/20 p-2 text-white"
                aria-label={showBalance ? 'Ocultar saldo' : 'Mostrar saldo'}
                aria-pressed={!showBalance}
              >
                {showBalance ? <IoEyeOutline size={17} /> : <IoEyeOffOutline size={17} />}
              </button>
            </div>
          </div>

          {/* Gráfico */}
          <div className="relative mt-5 h-36 w-full md:h-44">
            {loading ? (
              <div
                role="status"
                aria-label="Cargando tu actividad"
                className="flex h-full w-full flex-col justify-between rounded-2xl border border-white/20 bg-white/10 p-4"
              >
                <div className="h-5 w-24 rounded-full bg-white/20 animate-pulse" />
                <div className="h-16 w-full rounded-xl bg-white/15 animate-pulse" />
              </div>
            ) : periodStats.count > 0 ? (
              <>
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible" aria-hidden="true">
                  <defs>
                    <linearGradient id="auroraLine" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#fff" stopOpacity="0.85" />
                      <stop offset="100%" stopColor="#fff" stopOpacity="1" />
                    </linearGradient>
                    <linearGradient id="auroraArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#fff" stopOpacity="0.26" />
                      <stop offset="100%" stopColor="#fff" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={areaPath} fill="url(#auroraArea)" />
                  <path d={path} fill="none" stroke="url(#auroraLine)" strokeWidth="0.9" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                </svg>
                <div
                  className="absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#7c5cc4] text-white shadow-lg"
                  style={{ left: `${last.x}%`, top: `${last.y}%` }}
                >
                  <IoArrowUpOutline size={13} />
                </div>
                <div className="absolute left-0 top-0 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-sm">
                  {compact(series.max)} · {period} días
                </div>
              </>
            ) : (
              <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-white/30 text-center text-xs font-semibold text-white/80">
                Tus movimientos aparecerán aquí
              </div>
            )}
          </div>

          {/* Métricas del periodo */}
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/20 pt-4">
            <div>
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white/70"><IoArrowDownOutline size={12} /> Ingresos</p>
              <p className="num mt-1 truncate text-sm font-bold text-white">{showBalance ? money(periodStats.income) : '••••'}</p>
            </div>
            <div>
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white/70"><IoArrowUpOutline size={12} /> Gastos</p>
              <p className="num mt-1 truncate text-sm font-bold text-white">{showBalance ? money(periodStats.expense) : '••••'}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">Ahorro</p>
              <p className="num mt-1 truncate text-sm font-bold text-white">{showBalance ? money(periodStats.net) : '••••'}</p>
            </div>
          </div>
        </div>
      </section>

      <WeeklyWrapCard />

      {/* Resumen de hoy */}
      <section aria-label="Resumen de hoy" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {loading ? (
          <>
            <SkeletonLoader type="card" height={134} />
            <SkeletonLoader type="card" height={134} />
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => { triggerHaptic(); navigate('/habits') }}
              className="pressable glass-card hover-lift p-5 text-left"
            >
              <div className="flex items-center justify-between">
                <span className="eyebrow flex items-center gap-1.5"><IoFlameOutline size={14} className="text-[var(--accent)]" /> Hábitos de hoy</span>
                <span className="num text-xs font-bold text-[var(--text)]">{completedHabits}/{habits.length}</span>
              </div>
              <p className="num mt-3 text-2xl font-bold text-[var(--text)]">{habitPercent}<span className="text-base text-[var(--text-muted)]">%</span></p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">{habits.length - completedHabits} pendientes</p>
              <div className="progress-track mt-3"><div className="progress-fill" style={{ width: `${habitPercent}%` }} /></div>
            </button>

            <button
              type="button"
              onClick={() => { triggerHaptic(); navigate('/finances') }}
              className="pressable glass-card hover-lift p-5 text-left"
            >
              <div className="flex items-center justify-between">
                <span className="eyebrow flex items-center gap-1.5"><IoWalletOutline size={14} className="text-[var(--accent)]" /> Gasto de hoy</span>
                <span className="text-[10px] font-bold text-[var(--text-muted)]">HOY</span>
              </div>
              <p className="num mt-3 text-2xl font-bold text-[var(--text)]">{money(todayExpense)}</p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">Saldo disponible: {showBalance ? money(balance) : '••••'}</p>
              <div className="mt-3 flex items-center gap-1 text-[11px] font-bold text-[var(--accent)]">
                Ver finanzas <IoArrowForward size={12} />
              </div>
            </button>
          </>
        )}
      </section>

      {/* Espacios */}
      <section aria-label="Espacios de InvenEasy">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="eyebrow">Espacios</h2>
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">{spaces.length} módulos</span>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {spaces.map((space) => (
            <button
              key={space.name}
              type="button"
              onClick={() => { triggerHaptic(); navigate(space.path) }}
              className="pressable glass-card hover-lift group flex flex-col items-start p-4 text-left md:p-5"
            >
              <div className="flex w-full items-start justify-between gap-2">
                <span className="aurora-icon">{space.icon}</span>
                <span className="rounded-full border border-[var(--line)] bg-[var(--surface-muted)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {space.tag}
                </span>
              </div>
              <h3 className="mt-4 text-sm font-bold text-[var(--text)]">{space.name}</h3>
              <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">{space.description}</p>
              <span className="mt-4 flex items-center gap-1 text-[11px] font-bold text-[var(--accent)]">
                Entrar <IoArrowForward size={12} className="transition-transform group-hover:translate-x-1" />
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
