import { useState } from 'react'
import {
  IoSnowOutline,
  IoTrophyOutline,
  IoRibbonOutline,
  IoCheckmarkCircleOutline,
} from 'react-icons/io5'
import { toast } from 'sonner'

const FREEZE_KEY = 'inven_streak_freeze_month'
const CHALLENGES_KEY = 'inven_weekly_challenges'

interface Challenge {
  id: string
  title: string
  days: number
  badge: string
}

const DEFAULT_CHALLENGES: Challenge[] = [
  { id: 'no_delivery', title: '0 domicilios (7 días)', days: 0, badge: '🥗 Chef en Casa' },
  { id: 'water_2l', title: '2L de agua diarios', days: 0, badge: '💧 Hidratación Pro' },
  { id: 'read_15', title: 'Leer 15 min al día', days: 0, badge: '📚 Mente Activa' },
]

export default function HabitsInsights({ maxStreak = 0 }: { maxStreak?: number }) {
  const currentMonth = new Date().toISOString().slice(0, 7)
  const [freezeUsed, setFreezeUsed] = useState(
    () => localStorage.getItem(FREEZE_KEY) === currentMonth
  )
  const [challenges, setChallenges] = useState<Challenge[]>(() => {
    try {
      const saved = localStorage.getItem(CHALLENGES_KEY)
      return saved ? JSON.parse(saved) : DEFAULT_CHALLENGES
    } catch {
      return DEFAULT_CHALLENGES
    }
  })

  const handleUseFreeze = () => {
    if (freezeUsed) return
    localStorage.setItem(FREEZE_KEY, currentMonth)
    setFreezeUsed(true)
    toast.success('❄️ Comodín activado: tu racha está protegida por hoy')
  }

  const handleAdvanceChallenge = (id: string) => {
    const updated = challenges.map((c) => {
      if (c.id !== id) return c
      const nextDays = Math.min(7, c.days + 1)
      if (nextDays === 7 && c.days < 7) {
        toast.success(`🏆 ¡Medalla desbloqueada: ${c.badge}!`)
      }
      return { ...c, days: nextDays }
    })
    setChallenges(updated)
    localStorage.setItem(CHALLENGES_KEY, JSON.stringify(updated))
  }

  return (
    <div className="mt-6 flex flex-col gap-4">
      {/* 1. Modo No Romper la Cadena (Comodín) */}
      <div className="flex items-center justify-between gap-3 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400">
            <IoSnowOutline size={20} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[var(--text)]">Comodín "Día Congelado"</h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              {freezeUsed
                ? 'Ya usaste tu comodín mensual. Se recarga el próximo mes.'
                : 'Tienes 1 comodín disponible este mes para proteger tu racha.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={freezeUsed}
          onClick={handleUseFreeze}
          className={`shrink-0 rounded-2xl px-3.5 py-2 text-xs font-bold transition ${
            freezeUsed
              ? 'bg-[var(--surface-muted)] text-[var(--text-muted)] opacity-60'
              : 'bg-sky-500 text-white hover:bg-sky-600'
          }`}
        >
          {freezeUsed ? 'Usado' : 'Congelar hoy'}
        </button>
      </div>

      {/* 2. Micro-retos Semanales */}
      <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex items-center gap-2 mb-3">
          <IoRibbonOutline size={18} className="text-[var(--accent)]" />
          <h3 className="text-sm font-bold text-[var(--text)]">Micro-retos Semanales</h3>
        </div>
        <div className="flex flex-col gap-3">
          {challenges.map((c) => {
            const completed = c.days >= 7
            return (
              <div key={c.id} className="rounded-2xl bg-[var(--surface-muted)] p-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div>
                    <p className="text-xs font-bold text-[var(--text)]">{c.title}</p>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      {completed ? `Desbloqueada: ${c.badge}` : `${c.days}/7 días completados`}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={completed}
                    onClick={() => handleAdvanceChallenge(c.id)}
                    className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold ${
                      completed
                        ? 'bg-emerald-500/20 text-emerald-500'
                        : 'bg-[var(--accent)] text-white'
                    }`}
                  >
                    <IoCheckmarkCircleOutline size={14} />
                    {completed ? 'Completado' : '+1 día'}
                  </button>
                </div>
                <div className="h-1.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      completed ? 'bg-emerald-500' : 'bg-[var(--accent)]'
                    }`}
                    style={{ width: `${(c.days / 7) * 100}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* 3. Historial de Récords Personales */}
      <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex items-center gap-2 mb-3">
          <IoTrophyOutline size={18} className="text-amber-500" />
          <h3 className="text-sm font-bold text-[var(--text)]">Récords Personales</h3>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
            <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Racha Máx.</p>
            <p className="mt-1 text-base font-extrabold text-amber-500">{maxStreak}d</p>
          </div>
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
            <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Retos</p>
            <p className="mt-1 text-base font-extrabold text-emerald-500">
              {challenges.filter((c) => c.days >= 7).length}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
            <p className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Comodín</p>
            <p className="mt-1 text-base font-extrabold text-sky-400">{freezeUsed ? '0' : '1'}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
