import { useState, useEffect } from 'react'
import {
  IoAlertCircleOutline,
  IoColorPaletteOutline,
  IoCalendarOutline,
  IoCheckmarkCircleOutline,
  IoAddOutline,
  IoPencilSharp,
  IoTrashSharp,
  IoCloseOutline,
} from 'react-icons/io5'
import { supabase } from '../services/supabase'
import { confirmDialog } from '../stores/confirmStore'
import { toast } from 'sonner'

interface OutfitLog {
  date: string
  outfit: string
}

const OUTFIT_KEY = 'inven_outfit_calendar'

const COLOR_HEX: Record<string, string> = {
  negro: '#18181b',
  blanco: '#f4f4f5',
  azul: '#3b82f6',
  beige: '#d6c7b2',
  verde: '#10b981',
  rojo: '#ef4444',
  gris: '#9ca3af',
  rosado: '#f472b6',
  amarillo: '#facc15',
  morado: '#8b5cf6',
  naranja: '#f97316',
  café: '#92400e',
  marron: '#92400e',
}

function colorToHex(name: string) {
  const key = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return COLOR_HEX[key] || '#7c3aed'
}

interface ColorStat {
  name: string
  hex: string
  count: number
}

export default function ClosetInsights() {
  const [forgottenItems, setForgottenItems] = useState<any[]>([])
  const [outfits, setOutfits] = useState<OutfitLog[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(OUTFIT_KEY) || '[]')
    } catch {
      return []
    }
  })
  const [newOutfit, setNewOutfit] = useState('')
  const [editingDate, setEditingDate] = useState<string | null>(null)
  const [editingOutfit, setEditingOutfit] = useState('')
  const [colorStats, setColorStats] = useState<ColorStat[]>([])

  useEffect(() => {
    let active = true
    const loadForgotten = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return
        const { data } = await supabase
          .from('items')
          .select('id, name, color, updated_at, created_at')
          .eq('user_id', user.id)
          .limit(50)

        if (!active) return
        const list = data || []
        if (list.length > 0) {
          const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000
          const old = list.filter((item) => {
            const d = new Date(item.updated_at || item.created_at).getTime()
            return d < ninetyDaysAgo
          })
          setForgottenItems(old.slice(0, 4))
        } else {
          setForgottenItems([])
        }

        // Paleta real: solo colores de prendas existentes
        const counts: Record<string, number> = {}
        list.forEach((item) => {
          const c = (item.color || '').trim()
          if (c) counts[c] = (counts[c] || 0) + 1
        })
        const entries = Object.entries(counts).sort((a, b) => b[1] - a[1])
        setColorStats(
          entries.slice(0, 5).map(([name, count]) => ({
            name,
            hex: colorToHex(name),
            count,
          }))
        )
      } catch {
        // Offline fallback
      }
    }
    void loadForgotten()
    const refresh = () => { void loadForgotten() }
    window.addEventListener('inven_closet_changed', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.removeEventListener('inven_closet_changed', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])



  const handleMarkUsedToday = async (id: string) => {
    setForgottenItems((prev) => prev.filter((i) => i.id !== id))
    try {
      await supabase.from('items').update({ updated_at: new Date().toISOString() }).eq('id', id)
    } catch {
      // ignore offline
    }
    toast.success('¡Prenda marcada como usada hoy!')
  }

  const saveOutfits = (updated: OutfitLog[]) => {
    setOutfits(updated)
    try {
      localStorage.setItem(OUTFIT_KEY, JSON.stringify(updated))
    } catch {
      // sin almacenamiento local: se mantiene en memoria
    }
  }

  const handleAddOutfit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newOutfit.trim()) return
    const today = new Date().toISOString().split('T')[0]
    const updated = [{ date: today, outfit: newOutfit.trim() }, ...outfits.filter((o) => o.date !== today)].slice(0, 14)
    saveOutfits(updated)
    setNewOutfit('')
    setEditingDate(null)
    setEditingOutfit('')
    toast.success('Outfit registrado en el calendario')
  }

  const startEditOutfit = (log: OutfitLog) => {
    setEditingDate(log.date)
    setEditingOutfit(log.outfit)
  }

  const cancelEditOutfit = () => {
    setEditingDate(null)
    setEditingOutfit('')
  }

  const handleSaveEditOutfit = (e: React.FormEvent, date: string) => {
    e.preventDefault()
    const text = editingOutfit.trim()
    if (!text) return
    saveOutfits(outfits.map((o) => (o.date === date ? { ...o, outfit: text } : o)))
    cancelEditOutfit()
    toast.success('Outfit actualizado')
  }

  const handleDeleteOutfit = async (log: OutfitLog) => {
    const ok = await confirmDialog({
      title: 'Eliminar outfit',
      message: `¿Eliminar "${log.outfit}" del calendario?`,
      confirmText: 'Eliminar',
      danger: true,
    })
    if (!ok) return
    saveOutfits(outfits.filter((o) => o.date !== log.date))
    if (editingDate === log.date) cancelEditOutfit()
    toast.info('Outfit eliminado del calendario')
  }

  const totalColors = colorStats.reduce((acc, c) => acc + c.count, 0) || 1

  return (
    <div className="mt-6 flex flex-col gap-4">
      {/* 1. Detector de Prendas Olvidadas */}
      <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex items-center gap-2 mb-2">
          <IoAlertCircleOutline size={18} className="text-amber-500" />
          <h3 className="text-sm font-bold text-[var(--text)]">Detector de Prendas Olvidadas (+90 días)</h3>
        </div>
        {forgottenItems.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            ¡Excelente! No tienes prendas olvidadas con más de 90 días sin uso.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {forgottenItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-2xl bg-[var(--surface-muted)] px-3 py-2"
              >
                <span className="text-xs font-semibold text-[var(--text)] truncate">{item.name}</span>
                <button
                  type="button"
                  onClick={() => handleMarkUsedToday(item.id)}
                  className="flex items-center gap-1 rounded-xl bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-500"
                >
                  <IoCheckmarkCircleOutline size={14} />
                  Usar hoy
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. Paleta de Colores del Armario */}
      <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex items-center gap-2 mb-3">
          <IoColorPaletteOutline size={18} className="text-[var(--accent)]" />
          <h3 className="text-sm font-bold text-[var(--text)]">Paleta de Colores del Armario</h3>
        </div>
        {colorStats.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Aún no hay colores. Agrega prendas para ver tu paleta.
          </p>
        ) : (
          <>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--surface-muted)] mb-3">
              {colorStats.map((c) => (
                <div
                  key={c.name}
                  style={{ width: `${(c.count / totalColors) * 100}%`, backgroundColor: c.hex }}
                  title={`${c.name}: ${c.count}`}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-2 mb-2">
              {colorStats.map((c) => (
                <span
                  key={c.name}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text)]"
                >
                  <span className="h-2.5 w-2.5 rounded-full border border-black/10" style={{ backgroundColor: c.hex }} />
                  {c.name} ({c.count})
                </span>
              ))}
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Sugerencia: Agrega tonos <span className="font-bold text-[var(--text)]">Terracota</span> o{' '}
              <span className="font-bold text-[var(--text)]">Gris perla</span> para ampliar tus combinaciones.
            </p>
          </>
        )}
      </div>

      {/* 3. Calendario de Outfits Usados */}
      <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex items-center gap-2 mb-3">
          <IoCalendarOutline size={18} className="text-sky-500" />
          <h3 className="text-sm font-bold text-[var(--text)]">Calendario de Outfits Usados</h3>
        </div>
        <form onSubmit={handleAddOutfit} className="flex flex-col gap-2 mb-3 sm:flex-row">
          <input
            type="text"
            value={newOutfit}
            onChange={(e) => setNewOutfit(e.target.value)}
            placeholder="Ej. Camisa blanca + Jean azul + Tenis..."
            className="min-w-0 flex-1 rounded-2xl border border-[var(--line)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--text)] outline-none"
          />
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-1 rounded-2xl bg-[var(--accent)] px-3 py-2 text-xs font-bold text-white sm:w-auto"
          >
            <IoAddOutline size={16} />
            Hoy
          </button>
        </form>
        {outfits.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {outfits.map((o) =>
              editingDate === o.date ? (
                <form
                  key={o.date}
                  onSubmit={(e) => handleSaveEditOutfit(e, o.date)}
                  className="flex flex-col gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface-muted)] p-2 sm:flex-row sm:items-center"
                >
                  <input
                    type="text"
                    value={editingOutfit}
                    onChange={(e) => setEditingOutfit(e.target.value)}
                    autoFocus
                    placeholder="Describe el outfit..."
                    className="min-w-0 flex-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--text)] outline-none"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <span className="mr-auto text-[10px] text-[var(--text-muted)] sm:mr-1">{o.date}</span>
                    <button
                      type="button"
                      onClick={cancelEditOutfit}
                      className="rounded-xl border border-[var(--line)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--text-muted)]"
                    >
                      <IoCloseOutline size={14} className="inline" /> Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={!editingOutfit.trim()}
                      className="rounded-xl bg-[var(--accent)] px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
                    >
                      Guardar
                    </button>
                  </div>
                </form>
              ) : (
                <div
                  key={o.date}
                  className="flex items-center justify-between gap-2 rounded-2xl px-1 py-1.5 text-xs text-[var(--text-muted)]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-line break-words font-medium text-[var(--text)]">{o.outfit}</p>
                    <span className="text-[10px]">{o.date}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEditOutfit(o)}
                      aria-label="Editar outfit"
                      title="Editar outfit"
                      className="rounded-xl p-2 text-[var(--text-muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--accent)]"
                    >
                      <IoPencilSharp size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteOutfit(o)}
                      aria-label="Eliminar outfit"
                      title="Eliminar outfit"
                      className="rounded-xl p-2 text-[var(--text-muted)] transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    >
                      <IoTrashSharp size={14} />
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </div>
    </div>
  )
}
