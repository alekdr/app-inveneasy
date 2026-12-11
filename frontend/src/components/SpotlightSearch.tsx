import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IoSearchOutline,
  IoCloseOutline,
  IoShirtOutline,
  IoWalletOutline,
  IoFlameOutline,
  IoCheckboxOutline,
  IoCalendarOutline,
  IoStarOutline,
  IoArrowForward,
  IoAddOutline,
  IoTodayOutline,
} from 'react-icons/io5'
import { supabase } from '../services/supabase'

interface SearchResult {
  id: string
  title: string
  subtitle?: string
  section: 'armario' | 'finanzas' | 'habitos' | 'rutinas' | 'calendario' | 'deseos'
  path: string
}

interface QuickAction {
  id: string
  label: string
  hint: string
  keywords: string[]
  icon: ReactNode
  path: string
  state?: Record<string, unknown>
}

// Atajos: no solo navegar, también crear y volver al día de hoy.
const quickActions: QuickAction[] = [
  {
    id: 'today',
    label: 'Ver hoy',
    hint: 'Tu resumen del día',
    keywords: ['hoy', 'inicio', 'resumen', 'dashboard'],
    icon: <IoTodayOutline size={16} />,
    path: '/',
  },
  {
    id: 'create-expense',
    label: 'Crear gasto',
    hint: 'Nuevo movimiento en finanzas',
    keywords: ['crear', 'nuevo', 'gasto', 'gastos', 'finanzas', 'movimiento'],
    icon: <IoAddOutline size={16} />,
    path: '/finances',
    state: { create: 'transaction' },
  },
  {
    id: 'create-recipe',
    label: 'Crear receta',
    hint: 'Añade una receta nueva',
    keywords: ['crear', 'nueva', 'receta', 'recetas', 'cocina'],
    icon: <IoAddOutline size={16} />,
    path: '/recipes/new',
  },
  {
    id: 'create-habit',
    label: 'Crear hábito',
    hint: 'Empieza un hábito nuevo',
    keywords: ['crear', 'nuevo', 'habito', 'hábito', 'habitos', 'hábitos'],
    icon: <IoAddOutline size={16} />,
    path: '/habits',
    state: { create: true },
  },
  {
    id: 'create-routine',
    label: 'Crear rutina',
    hint: 'Añade una rutina diaria',
    keywords: ['crear', 'nueva', 'rutina', 'rutinas'],
    icon: <IoAddOutline size={16} />,
    path: '/routines',
    state: { create: true },
  },
  {
    id: 'create-event',
    label: 'Crear evento',
    hint: 'Agenda algo en el calendario',
    keywords: ['crear', 'nuevo', 'evento', 'calendario', 'recordatorio'],
    icon: <IoAddOutline size={16} />,
    path: '/calendar',
    state: { create: true },
  },
  {
    id: 'create-goal',
    label: 'Crear meta',
    hint: 'Ponte un objetivo con fecha',
    keywords: ['crear', 'nueva', 'meta', 'metas', 'objetivo'],
    icon: <IoAddOutline size={16} />,
    path: '/goals',
    state: { create: true },
  },
  {
    id: 'create-wish',
    label: 'Crear deseo',
    hint: 'Añade algo a tu lista de deseos',
    keywords: ['crear', 'nuevo', 'deseo', 'deseos', 'wishlist'],
    icon: <IoAddOutline size={16} />,
    path: '/wishlist',
    state: { create: true },
  },
]

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

const sectionConfig = {
  armario: { label: 'Armario', icon: <IoShirtOutline size={16} />, color: 'text-violet-600 dark:text-violet-400' },
  finanzas: { label: 'Finanzas', icon: <IoWalletOutline size={16} />, color: 'text-emerald-600 dark:text-emerald-400' },
  habitos: { label: 'Hábitos', icon: <IoFlameOutline size={16} />, color: 'text-amber-500' },
  rutinas: { label: 'Rutinas', icon: <IoCheckboxOutline size={16} />, color: 'text-sky-600 dark:text-sky-400' },
  calendario: { label: 'Calendario', icon: <IoCalendarOutline size={16} />, color: 'text-amber-600 dark:text-amber-400' },
  deseos: { label: 'Deseos', icon: <IoStarOutline size={16} />, color: 'text-yellow-500 dark:text-yellow-400' },
}

interface SpotlightSearchProps {
  isOpen: boolean
  onClose: () => void
}

export default function SpotlightSearch({ isOpen, onClose }: SpotlightSearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100)
      setQuery('')
      setResults([])
    }
  }, [isOpen])

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  const performSearch = useCallback(async (term: string) => {
    if (!term || term.length < 1) {
      setResults([])
      return
    }

    setLoading(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const searchTerm = `%${term}%`
      const allResults: SearchResult[] = []

      // 1. Buscar en closet_items (armario)
      const { data: items } = await supabase
        .from('closet_items')
        .select('id, name, brand')
        .eq('user_id', user.id)
        .or(`name.ilike.${searchTerm},brand.ilike.${searchTerm}`)
        .limit(5)

      if (items) {
        items.forEach((item: any) => {
          allResults.push({
            id: `item-${item.id}`,
            title: item.name,
            subtitle: item.brand || undefined,
            section: 'armario',
            path: '/closet',
          })
        })
      }

      // 2. Buscar en financial_transactions (finanzas)
      const { data: txs } = await supabase
        .from('financial_transactions')
        .select('id, description, category, amount, type')
        .eq('user_id', user.id)
        .or(`description.ilike.${searchTerm},category.ilike.${searchTerm}`)
        .limit(5)

      if (txs) {
        txs.forEach((tx: any) => {
          allResults.push({
            id: `tx-${tx.id}`,
            title: tx.description || tx.category,
            subtitle: `${tx.type === 'expense' ? 'Gasto' : 'Ingreso'} · ${tx.category}`,
            section: 'finanzas',
            path: '/finances',
          })
        })
      }

      // 3. Buscar en habits (hábitos)
      const { data: habits } = await supabase
        .from('habits')
        .select('id, name, category')
        .eq('user_id', user.id)
        .ilike('name', searchTerm)
        .limit(5)

      if (habits) {
        habits.forEach((h: any) => {
          allResults.push({
            id: `habit-${h.id}`,
            title: h.name,
            subtitle: h.category || undefined,
            section: 'habitos',
            path: '/habits',
          })
        })
      }

      // 4. Buscar en routines (rutinas)
      const { data: routines } = await supabase
        .from('routines')
        .select('id, title, category')
        .eq('user_id', user.id)
        .ilike('title', searchTerm)
        .limit(5)

      if (routines) {
        routines.forEach((r: any) => {
          allResults.push({
            id: `routine-${r.id}`,
            title: r.title,
            subtitle: r.category || undefined,
            section: 'rutinas',
            path: '/routines',
          })
        })
      }

      // 5. Buscar en calendar_events (calendario)
      const { data: events } = await supabase
        .from('calendar_events')
        .select('id, title, description, event_date')
        .eq('user_id', user.id)
        .or(`title.ilike.${searchTerm},description.ilike.${searchTerm}`)
        .limit(5)

      if (events) {
        events.forEach((e: any) => {
          allResults.push({
            id: `event-${e.id}`,
            title: e.title,
            subtitle: e.description ? `Fecha: ${e.event_date}` : undefined,
            section: 'calendario',
            path: '/calendar',
          })
        })
      }

      // 6. Buscar en wishlist_items (deseos)
      const { data: wishlist } = await supabase
        .from('wishlist_items')
        .select('id, title, category, is_purchased')
        .eq('user_id', user.id)
        .or(`title.ilike.${searchTerm},category.ilike.${searchTerm}`)
        .limit(5)

      if (wishlist) {
        wishlist.forEach((w: any) => {
          allResults.push({
            id: `wish-${w.id}`,
            title: w.title,
            subtitle: w.category || (w.is_purchased ? 'Comprado' : undefined),
            section: 'deseos',
            path: '/wishlist',
          })
        })
      }

      setResults(allResults)
    } catch (err) {
      console.error('Search error:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  // Debounced search - 300ms after user stops typing
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined
    if (query.length > 0) {
      timeoutId = setTimeout(() => performSearch(query), 300)
    } else {
      setResults([])
    }
    return () => {
      if (timeoutId) clearTimeout(timeoutId)
    }
  }, [query, performSearch])

  const handleResultClick = (result: SearchResult) => {
    navigate(result.path)
    onClose()
  }

  const handleActionClick = (action: QuickAction) => {
    navigate(action.path, action.state ? { state: action.state } : undefined)
    onClose()
  }

  const normalizedQuery = normalizeText(query.trim())
  const visibleActions = normalizedQuery
    ? quickActions.filter(
        (action) =>
          normalizeText(action.label).includes(normalizedQuery) ||
          action.keywords.some((word) => normalizeText(word).startsWith(normalizedQuery))
      )
    : quickActions

  if (!isOpen) return null

  // Group results by section
  const grouped = results.reduce<Record<string, SearchResult[]>>((acc, r) => {
    if (!acc[r.section]) acc[r.section] = []
    acc[r.section].push(r)
    return acc
  }, {})

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-black/70 p-4 pt-16 backdrop-blur-sm sm:pt-24" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Buscar en InvenEasy"
        className="w-full max-w-lg overflow-hidden rounded-[28px] border border-[var(--line-strong)] bg-[var(--bg-elevated)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-[var(--line)] px-5 py-4">
          <IoSearchOutline size={20} className="shrink-0 text-[var(--accent)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Busca prendas, gastos, hábitos, recetas…"
            className="flex-1 bg-transparent text-sm font-medium text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
          />
          {query && (
            <button type="button" onClick={() => { setQuery(''); setResults([]) }} className="pressable rounded-lg p-1 text-[var(--text-muted)]" aria-label="Limpiar búsqueda">
              <IoCloseOutline size={18} />
            </button>
          )}
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto">
          {loading && (
            <div className="flex items-center justify-center py-8" role="status" aria-label="Buscando">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--accent)]/30 border-t-[var(--accent)]" />
            </div>
          )}

          {!loading && results.length === 0 && query.trim().length > 0 && (
            <div className="flex flex-col items-center py-10 text-center">
              <IoSearchOutline size={32} className="mb-2 text-[var(--text-muted)]" />
              <p className="text-xs font-bold text-[var(--text)]">Sin resultados para "{query}"</p>
              <p className="mt-1 text-[10px] text-[var(--text-muted)]">Prueba con otra palabra o revisa la ortografía</p>
            </div>
          )}

          {!loading && visibleActions.length > 0 && (
            <div>
              <div className="flex items-center gap-2 bg-[var(--surface-muted)] px-5 py-2.5">
                <span className="text-[var(--accent)]"><IoAddOutline size={16} /></span>
                <span className="eyebrow">Atajos</span>
              </div>
              {visibleActions.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => handleActionClick(action)}
                  className="pressable flex w-full items-center justify-between border-b border-[var(--line)] px-5 py-3 text-left hover:bg-[var(--surface-muted)]"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="shrink-0 text-[var(--accent)]">{action.icon}</span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[var(--text)]">{action.label}</p>
                      <p className="truncate text-[10px] font-medium text-[var(--text-muted)]">{action.hint}</p>
                    </div>
                  </div>
                  <IoArrowForward size={14} className="ml-2 shrink-0 text-[var(--text-muted)]" />
                </button>
              ))}
            </div>
          )}

          {!loading && Object.entries(grouped).map(([section, items]) => {
            const config = sectionConfig[section as keyof typeof sectionConfig]
            return (
              <div key={section}>
                <div className="flex items-center gap-2 bg-[var(--surface-muted)] px-5 py-2.5">
                  <span className="text-[var(--accent)]">{config.icon}</span>
                  <span className="eyebrow">{config.label}</span>
                </div>
                {items.map((result) => (
                  <button
                    key={result.id}
                    type="button"
                    onClick={() => handleResultClick(result)}
                    className="pressable flex w-full items-center justify-between border-b border-[var(--line)] px-5 py-3 text-left hover:bg-[var(--surface-muted)]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[var(--text)]">{result.title}</p>
                      {result.subtitle && (
                        <p className="truncate text-[10px] font-medium text-[var(--text-muted)]">{result.subtitle}</p>
                      )}
                    </div>
                    <IoArrowForward size={14} className="ml-2 shrink-0 text-[var(--text-muted)]" />
                  </button>
                ))}
              </div>
            )
          })}

          {!loading && query.trim().length === 0 && (
            <div className="flex flex-col items-center px-5 py-6 text-center">
              <IoSearchOutline size={28} className="mb-2 text-[var(--text-muted)]" />
              <p className="text-xs font-medium text-[var(--text-muted)]">Escribe para buscar en todos tus espacios</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}