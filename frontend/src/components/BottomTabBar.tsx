import { useLayoutEffect, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import {
  IoGridOutline,
  IoShirtOutline,
  IoWalletOutline,
  IoCheckboxOutline,
  IoFlameOutline,
  IoCalendarOutline,
  IoFlagOutline,
  IoHeartOutline,
  IoRestaurantOutline,
  IoPersonOutline,
  IoArrowForward,
  IoArrowDownOutline,
  IoArrowUpOutline,
  IoStatsChartOutline,
  IoPeopleOutline,
} from 'react-icons/io5'
import Sheet from './Sheet'
import { supabase } from '../services/supabase'
import { writeOnlineOrQueue } from '../services/offline/write'
import { readCache, writeCache } from '../services/offline/query-cache'
import { triggerHaptic } from '../services/capacitor'
import { toast } from 'sonner'

const moreItems = [
  { path: '/stats', label: 'Estadísticas', hint: 'Gráficos y constancia', icon: <IoStatsChartOutline size={19} /> },
  { path: '/routines', label: 'Rutinas', hint: 'Tu día, paso a paso', icon: <IoCheckboxOutline size={19} /> },
  { path: '/habits', label: 'Hábitos', hint: 'Rachas y constancia', icon: <IoFlameOutline size={19} /> },
  { path: '/calendar', label: 'Calendario', hint: 'Agenda y recordatorios', icon: <IoCalendarOutline size={19} /> },
  { path: '/goals', label: 'Metas', hint: 'Objetivos con progreso', icon: <IoFlagOutline size={19} /> },
  { path: '/wishlist', label: 'Deseos', hint: 'Lo que quieres comprar', icon: <IoHeartOutline size={19} /> },
  { path: '/recipes', label: 'Recetas', hint: 'Tu recetario personal', icon: <IoRestaurantOutline size={19} /> },
  { path: '/settings', label: 'Perfil', hint: 'Tu cuenta y preferencias', icon: <IoPersonOutline size={19} /> },
]

export default function BottomTabBar() {
  const navigate = useNavigate()
  const location = useLocation()
  const reduceMotion = useReducedMotion()
  const [isMoreOpen, setIsMoreOpen] = useState(false)
  const [isSocialOpen, setIsSocialOpen] = useState(false)
  const pillRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Record<string, HTMLElement | null>>({})
  const [blob, setBlob] = useState({ x: 0, width: 0 })

  const activeKey = location.pathname === '/'
    ? 'inicio'
    : location.pathname.startsWith('/closet')
      ? 'armario'
      : location.pathname.startsWith('/finances')
        ? 'finanzas'
        : location.pathname.startsWith('/settings')
          ? 'mas'
          : null

  // La píldora se mide contra el contenedor real: funciona con safe areas y rotación.
  useLayoutEffect(() => {
    const pill = pillRef.current
    const tab = activeKey ? tabRefs.current[activeKey] : null
    if (!pill || !tab) return
    const update = () => {
      const p = pill.getBoundingClientRect()
      const t = tab.getBoundingClientRect()
      setBlob({ x: t.left - p.left, width: t.width })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(pill)
    return () => observer.disconnect()
  }, [activeKey])

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [type, setType] = useState<'expense' | 'income'>('expense')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('Alimentación')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanAmount = parseFloat(amount.replace(/\./g, '').replace(',', '.'))
    if (!cleanAmount || isNaN(cleanAmount) || cleanAmount <= 0) {
      setFormError('Escribe un monto mayor que cero.')
      return
    }

    setSaving(true)
    setFormError('')
    const todayStr = new Date().toISOString().split('T')[0]

    try {
      await triggerHaptic()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setFormError('Inicia sesión para registrar movimientos.')
        return
      }

      const payload = {
        user_id: user.id,
        type,
        amount: cleanAmount,
        category,
        description: description.trim() || null,
        transaction_date: todayStr,
      }

      let createdId = ''
      await writeOnlineOrQueue<unknown>({
        userId: user.id,
        table: 'financial_transactions',
        action: 'insert',
        payload,
        cacheKey: `finances:${user.id}`,
        updateCache: (cached, id) => {
          createdId = id
          return cached && Array.isArray(cached.transactions)
            ? { ...cached, transactions: [{ ...payload, id }, ...cached.transactions] }
            : cached
        },
        fallback: (id) => {
          createdId = id
          return { ...payload, id }
        },
        online: async () => {
          const { error } = await supabase.from('financial_transactions').insert(payload)
          if (error) throw error
          return true
        },
      })
      try {
        const key = `dashboard:transactions:${user.id}`
        const cached = await readCache<any[]>(key)
        const list = Array.isArray(cached) ? cached : []
        await writeCache(key, [
          ...list,
          { ...payload, id: createdId || `pending-${Date.now()}` },
        ])
      } catch {
        // la caché es opcional
      }
      toast.success(type === 'expense' ? 'Gasto registrado' : 'Ingreso registrado')

      setAmount('')
      setDescription('')
      setIsModalOpen(false)
      window.dispatchEvent(new CustomEvent('inven_transaction_created'))
    } catch (err: any) {
      setFormError(err.message || 'No se pudo guardar. Inténtalo de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    `relative z-10 flex min-h-11 min-w-[64px] flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-1.5 text-[10px] font-bold transition-colors ${
      isActive
        ? 'text-[#2a1737] dark:text-white'
        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
    }`

  const blobTransition = (stiffness: number, damping: number) =>
    reduceMotion ? { duration: 0 } : { type: 'spring' as const, stiffness, damping }

  return (
    <>
      {/* Filtro goo: fusiona la píldora con las gotas que llegan rezagadas */}
      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
        <defs>
          <filter id="gooey-tabs" x="-30%" y="-40%" width="160%" height="180%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      <nav aria-label="Navegación principal" className="safe-bottom safe-left safe-right fixed bottom-0 left-0 right-0 z-50 pointer-events-none">
        <div ref={pillRef} className="pointer-events-auto relative mx-auto flex max-w-md items-center justify-between gap-1 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] p-1.5 shadow-[0_18px_50px_-22px_rgba(0,0,0,0.85)] backdrop-blur-2xl">
          <div className="goo-layer" aria-hidden="true">
            {blob.width > 0 && (
              <>
                <motion.span
                  className="goo-blob"
                  initial={false}
                  animate={{ x: blob.x, width: blob.width }}
                  transition={blobTransition(520, 36)}
                />
                <motion.span
                  className="goo-blob goo-drop"
                  initial={false}
                  animate={{ x: blob.x + 5 }}
                  transition={blobTransition(260, 22)}
                />
                <motion.span
                  className="goo-blob goo-drop"
                  initial={false}
                  animate={{ x: blob.x - 5 }}
                  transition={blobTransition(190, 18)}
                />
              </>
            )}
          </div>

          <NavLink ref={(el) => { tabRefs.current.inicio = el }} to="/" className={tabClass}>
            <IoGridOutline size={21} aria-hidden="true" />
            <span>Inicio</span>
          </NavLink>

          <NavLink ref={(el) => { tabRefs.current.armario = el }} to="/closet" className={tabClass}>
            <IoShirtOutline size={21} aria-hidden="true" />
            <span>Armario</span>
          </NavLink>

          <button
            type="button"
            onClick={() => {
              void triggerHaptic()
              setIsSocialOpen(true)
            }}
            aria-label="Social (Muy pronto)"
            title="Social"
            className="pressable relative z-10 -mt-5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-4 border-[var(--bg-main)] aurora-fill text-white shadow-[0_12px_28px_-10px_rgba(108,76,224,0.75)]"
          >
            <IoPeopleOutline size={22} aria-hidden="true" />
          </button>

          <NavLink ref={(el) => { tabRefs.current.finanzas = el }} to="/finances" className={tabClass}>
            <IoWalletOutline size={21} aria-hidden="true" />
            <span>Finanzas</span>
          </NavLink>

          <NavLink
            ref={(el) => { tabRefs.current.mas = el }}
            to="/settings"
            className={tabClass}
            aria-label="Perfil"
          >
            <IoPersonOutline size={21} aria-hidden="true" />
            <span>Perfil</span>
          </NavLink>
        </div>
      </nav>

      {/* Todos los espacios: control y libertad para llegar a cualquier módulo */}
      <Sheet open={isSocialOpen} onClose={() => setIsSocialOpen(false)} title="Social">
        <div className="flex flex-col items-center py-8 text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300">
            <IoPeopleOutline size={28} />
          </div>
          <span className="rounded-full bg-violet-100 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">
            Muy pronto
          </span>
          <p className="mt-3 max-w-xs text-xs font-medium text-slate-500 dark:text-slate-400">
            Estamos preparando el espacio Social de InvenEasy. Muy pronto podrás compartir y conectar desde aquí.
          </p>
        </div>
      </Sheet>

      <Sheet
        open={isMoreOpen}
        onClose={() => setIsMoreOpen(false)}
        title="Todos tus espacios"
        subtitle="Elige a dónde quieres ir"
      >
        <div className="grid grid-cols-2 gap-2.5">
          {moreItems.map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => { setIsMoreOpen(false); navigate(item.path) }}
              className="pressable glass-subtle flex items-center gap-3 rounded-[22px] p-3 text-left"
            >
              <span className="aurora-icon h-10 w-10 rounded-2xl">{item.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold text-[var(--text)]">{item.label}</span>
                <span className="block truncate text-[10px] text-[var(--text-muted)]">{item.hint}</span>
              </span>
              <IoArrowForward size={13} className="shrink-0 text-[var(--text-muted)]" />
            </button>
          ))}
        </div>
      </Sheet>

      {/* Registro rápido */}
      <Sheet
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Nuevo movimiento"
        subtitle="Se guarda con la fecha de hoy"
      >
        <form onSubmit={handleSaveTransaction} className="flex flex-col gap-4">
          <div className="segmented w-full" role="group" aria-label="Tipo de movimiento">
            <button
              type="button"
              onClick={() => { triggerHaptic(); setType('expense') }}
              className={`segment flex-1 ${type === 'expense' ? '!bg-[var(--danger)] !text-white' : ''}`}
              aria-pressed={type === 'expense'}
            >
              <span className="inline-flex items-center gap-1.5"><IoArrowUpOutline size={13} /> Gasto</span>
            </button>
            <button
              type="button"
              onClick={() => { triggerHaptic(); setType('income') }}
              className={`segment flex-1 ${type === 'income' ? '!bg-[var(--success)] !text-white' : ''}`}
              aria-pressed={type === 'income'}
            >
              <span className="inline-flex items-center gap-1.5"><IoArrowDownOutline size={13} /> Ingreso</span>
            </button>
          </div>

          <div>
            <label htmlFor="quick-amount" className="eyebrow mb-1.5 block">Monto</label>
            <div className="flex items-center gap-2 rounded-[18px] border border-[var(--line-strong)] bg-[var(--surface-muted)] px-4">
              <span className="text-sm font-bold text-[var(--text-muted)]">$</span>
              <input
                id="quick-amount"
                type="number"
                inputMode="decimal"
                value={amount}
                onChange={(e) => { setAmount(e.target.value); setFormError('') }}
                placeholder="0"
                autoFocus
                className="field border-0 bg-transparent px-0 text-lg font-bold num"
              />
            </div>
          </div>

          <div>
            <label htmlFor="quick-category" className="eyebrow mb-1.5 block">Categoría</label>
            <select
              id="quick-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="field"
            >
              {type === 'expense' ? (
                <>
                  <option value="Alimentación">Alimentación</option>
                  <option value="Transporte">Transporte</option>
                  <option value="Servicios">Servicios</option>
                  <option value="Ocio">Ocio</option>
                  <option value="Ropa">Ropa</option>
                  <option value="Salud">Salud</option>
                  <option value="Hogar">Hogar</option>
                  <option value="Otros">Otros</option>
                </>
              ) : (
                <>
                  <option value="Salario">Salario</option>
                  <option value="Ventas">Ventas</option>
                  <option value="Regalo">Regalo</option>
                  <option value="Inversión">Inversión</option>
                  <option value="Otros">Otros</option>
                </>
              )}
            </select>
          </div>

          <div>
            <label htmlFor="quick-description" className="eyebrow mb-1.5 block">Descripción (opcional)</label>
            <input
              id="quick-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej. Almuerzo, Uber…"
              className="field"
            />
          </div>

          {formError && (
            <p role="alert" className="rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3 py-2 text-xs font-semibold text-[var(--danger)]">
              {formError}
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="pressable btn-secondary flex-1"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !amount}
              className="pressable btn-primary flex-1"
            >
              {saving ? (
                <><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Guardando…</>
              ) : 'Guardar'}
            </button>
          </div>
        </form>
      </Sheet>
    </>
  )
}
