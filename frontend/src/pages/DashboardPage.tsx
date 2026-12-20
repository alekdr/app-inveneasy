import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IoCheckboxOutline,
  IoFlameOutline,
  IoCalendarOutline,
  IoHeartOutline,
  IoFlagOutline,
  IoArrowForward,
  IoSearchOutline,
  IoRestaurantOutline,
  IoStatsChartOutline,
  IoChatbubbleEllipsesOutline,
} from 'react-icons/io5'
import { triggerHaptic } from '../services/capacitor'
import WeeklyWrapCard from '../components/WeeklyWrapCard'
import { useAuthStore } from '../stores/authStore'
import { getTodayQuote, QUOTES_CHANGED_EVENT } from '../services/dailyQuote'

const spaces = [
  { name: 'Estadísticas', description: 'Gastos, hábitos y prendas', path: '/stats', tag: 'Resumen', icon: <IoStatsChartOutline size={21} /> },
  { name: 'Rutinas', description: 'Tu día, paso a paso', path: '/routines', tag: 'Diario', icon: <IoCheckboxOutline size={21} /> },
  { name: 'Hábitos', description: 'Rachas y progreso medible', path: '/habits', tag: 'Enfoque', icon: <IoFlameOutline size={21} /> },
  { name: 'Calendario', description: 'Eventos, tareas y recordatorios', path: '/calendar', tag: 'Agenda', icon: <IoCalendarOutline size={21} /> },
  { name: 'Metas', description: 'Objetivos con fecha y progreso', path: '/goals', tag: 'Progreso', icon: <IoFlagOutline size={21} /> },
  { name: 'Deseos', description: 'Lo que quieres comprar después', path: '/wishlist', tag: 'Wishlist', icon: <IoHeartOutline size={21} /> },
  { name: 'Recetas', description: 'Tu recetario personal', path: '/recipes', tag: 'Cocina', icon: <IoRestaurantOutline size={21} /> },
]

export default function DashboardPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const userName = (user?.user_metadata?.display_name || user?.email?.split('@')[0] || '').split(' ')[0]
  const greeting = new Date().getHours() < 12 ? 'Buenos días' : new Date().getHours() < 19 ? 'Buenas tardes' : 'Buenas noches'
  const dateLabel = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
  const [quote, setQuote] = useState(() => getTodayQuote())

  useEffect(() => {
    const refresh = () => setQuote(getTodayQuote())
    window.addEventListener(QUOTES_CHANGED_EVENT, refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener(QUOTES_CHANGED_EVENT, refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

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

      {quote && (
        <section
          aria-label="Frase del día"
          className="glass-card relative overflow-hidden p-4 md:p-5"
        >
          <div className="flex items-start gap-3">
            <span className="aurora-icon shrink-0">
              <IoChatbubbleEllipsesOutline size={18} />
            </span>
            <div className="min-w-0">
              <p className="eyebrow">Frase del día</p>
              <p className="mt-1.5 text-sm font-semibold leading-relaxed text-[var(--text)]">
                “{quote}”
              </p>
            </div>
          </div>
        </section>
      )}

      <WeeklyWrapCard />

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
