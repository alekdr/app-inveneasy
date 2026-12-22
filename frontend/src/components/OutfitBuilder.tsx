import { useEffect, useState } from 'react'
import { supabase } from '../services/supabase'
import { toast } from 'sonner'
import {
  IoShirtOutline,
  IoSparklesSharp,
  IoTrashSharp,
  IoCheckmarkCircle,
  IoCalendarOutline,
  IoCloseCircleSharp,
} from 'react-icons/io5'

export interface ClosetItemLite {
  id: string
  name: string
  image_url: string | null
  categoryName?: string
}

export type SlotKey = 'top' | 'bottom' | 'outer' | 'shoes' | 'accessory'

const SLOTS: { key: SlotKey; label: string }[] = [
  { key: 'top', label: 'Superior (Top)' },
  { key: 'bottom', label: 'Inferior (Bottom)' },
  { key: 'outer', label: 'Abrigo / Capa' },
  { key: 'shoes', label: 'Calzado' },
  { key: 'accessory', label: 'Accesorios' },
]

const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

export interface SavedOutfit {
  id: string
  name: string
  occasion: string
  season: string
  slots: Partial<Record<SlotKey, ClosetItemLite>>
}

export default function OutfitBuilder() {
  const [items, setItems] = useState<ClosetItemLite[]>([])
  const [loadingItems, setLoadingItems] = useState(true)
  const [activeSlot, setActiveSlot] = useState<SlotKey | null>(null)
  const [search, setSearch] = useState('')

  const [slots, setSlots] = useState<Partial<Record<SlotKey, ClosetItemLite>>>({})
  const [outfitName, setOutfitName] = useState('')
  const [occasion, setOccasion] = useState('Casual')
  const [season, setSeason] = useState('Todo el año')

  const [outfits, setOutfits] = useState<SavedOutfit[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('inven_saved_outfits') || '[]')
    } catch {
      return []
    }
  })

  const [weeklyPlan, setWeeklyPlan] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem('inven_weekly_outfits') || '{}')
    } catch {
      return {}
    }
  })

  // Maleta de viaje (Packing List)
  const [tripDays, setTripDays] = useState(3)
  const [tripClimate, setTripClimate] = useState<'Calor' | 'Frío' | 'Templado'>('Templado')
  const [packingList, setPackingList] = useState<{ label: string; checked: boolean }[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('inven_packing_list') || '[]')
    } catch {
      return []
    }
  })

  const generatePackingList = () => {
    const baseItems: string[] = [
      `${tripDays} mudas de ropa interior`,
      `${tripDays} pares de medias`,
      '1 pijama',
      'Kit de aseo personal',
      'Cargador de celular',
    ]
    if (tripClimate === 'Frío') {
      baseItems.push('1 abrigo o chaqueta gruesa', '1 buzo térmico')
    } else if (tripClimate === 'Calor') {
      baseItems.push('Bloqueador solar', 'Gafas de sol', '1 gorra o sombrero')
    }
    const matchingOutfits = outfits.filter(
      (o) => o.season === 'Todo el año' || o.season === tripClimate
    )
    const chosenOutfits = (matchingOutfits.length > 0 ? matchingOutfits : outfits).slice(0, tripDays)
    chosenOutfits.forEach((o) => {
      const names = Object.values(o.slots)
        .filter(Boolean)
        .map((it) => it!.name)
      if (names.length > 0) {
        baseItems.push(`Outfit "${o.name}": ${names.join(' + ')}`)
      }
    })
    const next = baseItems.map((label) => ({ label, checked: false }))
    setPackingList(next)
    localStorage.setItem('inven_packing_list', JSON.stringify(next))
    toast.success('Maleta de viaje generada')
  }

  useEffect(() => {
    const load = async () => {
      setLoadingItems(true)
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return
        const { data } = await supabase
          .from('closet_items')
          .select('id, name, image_url')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
        setItems((data || []) as ClosetItemLite[])
      } finally {
        setLoadingItems(false)
      }
    }
    void load()
  }, [])

  const saveOutfits = (next: SavedOutfit[]) => {
    setOutfits(next)
    localStorage.setItem('inven_saved_outfits', JSON.stringify(next))
  }

  const handleSaveOutfit = () => {
    const selectedCount = Object.values(slots).filter(Boolean).length
    if (selectedCount === 0) {
      toast.error('Selecciona al menos una prenda para armar el outfit')
      return
    }
    const newOutfit: SavedOutfit = {
      id: `${Date.now()}`,
      name: outfitName.trim() || `Outfit ${outfits.length + 1}`,
      occasion,
      season,
      slots,
    }
    saveOutfits([newOutfit, ...outfits])
    setOutfitName('')
    setSlots({})
    toast.success('Outfit guardado en tu colección')
  }

  const handleDeleteOutfit = (id: string) => {
    saveOutfits(outfits.filter((o) => o.id !== id))
    toast.success('Outfit eliminado')
  }

  const handleWearOutfitToday = (outfit: SavedOutfit) => {
    try {
      const counts: Record<string, number> = JSON.parse(
        localStorage.getItem('inven_closet_wear_counts') || '{}'
      )
      Object.values(outfit.slots).forEach((item) => {
        if (item?.id) {
          counts[item.id] = (counts[item.id] || 0) + 1
        }
      })
      localStorage.setItem('inven_closet_wear_counts', JSON.stringify(counts))
      toast.success(`¡Usando "${outfit.name}" hoy! Se sumó +1 uso a cada prenda.`)
    } catch {
      toast.error('No se pudo registrar el uso')
    }
  }

  const assignDay = (day: string, outfitId: string) => {
    const next = { ...weeklyPlan, [day]: outfitId }
    setWeeklyPlan(next)
    localStorage.setItem('inven_weekly_outfits', JSON.stringify(next))
  }

  const filteredItems = items.filter((it) =>
    it.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="flex flex-col gap-5">
      {/* Canvas estilo Acloset */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900 dark:text-white">
              <IoSparklesSharp className="text-violet-600" size={16} />
              Armador de Outfits
            </h3>
            <p className="text-[11px] text-slate-400">
              Toca cada espacio para elegir prendas de tu clóset
            </p>
          </div>
          {Object.keys(slots).length > 0 && (
            <button
              type="button"
              onClick={() => setSlots({})}
              className="text-[11px] font-bold text-slate-400 hover:text-slate-600"
            >
              Limpiar
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {SLOTS.map((slot) => {
            const chosen = slots[slot.key]
            return (
              <div
                key={slot.key}
                onClick={() => setActiveSlot(slot.key)}
                className="relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-3 text-center transition hover:border-violet-400 hover:bg-violet-50/30 dark:border-slate-700 dark:bg-slate-800/40"
              >
                {chosen ? (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        const next = { ...slots }
                        delete next[slot.key]
                        setSlots(next)
                      }}
                      className="absolute right-1.5 top-1.5 text-slate-400 hover:text-rose-500"
                      aria-label="Quitar prenda"
                    >
                      <IoCloseCircleSharp size={18} />
                    </button>
                    {chosen.image_url ? (
                      <img
                        src={chosen.image_url}
                        alt={chosen.name}
                        className="h-16 w-16 rounded-xl object-cover"
                      />
                    ) : (
                      <IoShirtOutline size={28} className="text-violet-500" />
                    )}
                    <p className="mt-1.5 w-full truncate text-[11px] font-bold text-slate-800 dark:text-slate-100">
                      {chosen.name}
                    </p>
                  </>
                ) : (
                  <>
                    <IoShirtOutline size={22} className="text-slate-400" />
                    <span className="mt-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {slot.label}
                    </span>
                  </>
                )}
              </div>
            )
          })}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <input
            type="text"
            placeholder="Nombre del outfit (ej. Oficina)"
            value={outfitName}
            onChange={(e) => setOutfitName(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-violet-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <select
            value={occasion}
            onChange={(e) => setOccasion(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="Casual">Ocasión: Casual</option>
            <option value="Trabajo">Ocasión: Trabajo</option>
            <option value="Fiesta">Ocasión: Fiesta</option>
            <option value="Deporte">Ocasión: Deporte</option>
          </select>
          <select
            value={season}
            onChange={(e) => setSeason(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="Todo el año">Todo el año</option>
            <option value="Calor">Clima cálido</option>
            <option value="Frío">Clima frío</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleSaveOutfit}
          className="mt-3 w-full rounded-2xl bg-violet-600 py-2.5 text-xs font-bold text-white transition hover:bg-violet-700 active:scale-[0.99]"
        >
          Guardar Outfit
        </button>
      </div>

      {/* Planificador semanal */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
          <IoCalendarOutline size={15} />
          Planificador de la semana
        </h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {DAYS.map((day) => (
            <div
              key={day}
              className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/50"
            >
              <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200 w-9">
                {day}
              </span>
              <select
                value={weeklyPlan[day] || ''}
                onChange={(e) => assignDay(day, e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="">Sin asignar</option>
                {outfits.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>

      {/* Maleta de viaje (Packing List) */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-400">
          Maleta de viaje (Packing List)
        </h3>
        <p className="mb-3 text-[11px] text-slate-400">
          Genera tu lista automática según los días, clima y tus propios outfits.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">Días</label>
            <input
              type="number"
              min={1}
              max={30}
              value={tripDays}
              onChange={(e) => setTripDays(Math.max(1, Number(e.target.value) || 1))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">Clima</label>
            <select
              value={tripClimate}
              onChange={(e: any) => setTripClimate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="Templado">Templado</option>
              <option value="Calor">Calor</option>
              <option value="Frío">Frío</option>
            </select>
          </div>
        </div>
        <button
          type="button"
          onClick={generatePackingList}
          className="mt-3 w-full rounded-2xl bg-slate-900 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900"
        >
          Generar lista de maleta
        </button>

        {packingList.length > 0 && (
          <div className="mt-3 flex flex-col gap-1.5">
            {packingList.map((item, idx) => (
              <label
                key={idx}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 dark:bg-slate-800/50 dark:text-slate-200"
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => {
                    const next = packingList.map((x, i) =>
                      i === idx ? { ...x, checked: !x.checked } : x
                    )
                    setPackingList(next)
                    localStorage.setItem('inven_packing_list', JSON.stringify(next))
                  }}
                  className="h-4 w-4 rounded accent-violet-600"
                />
                <span className={item.checked ? 'line-through opacity-50' : ''}>{item.label}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Outfits guardados */}
      {outfits.length > 0 && (
        <div className="flex flex-col gap-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Mis Outfits ({outfits.length})
          </h3>
          {outfits.map((o) => (
            <div
              key={o.id}
              className="flex flex-col gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">{o.name}</p>
                  <p className="text-[10px] font-semibold text-slate-400">
                    {o.occasion} • {o.season}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleWearOutfitToday(o)}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300"
                  >
                    <IoCheckmarkCircle size={13} /> Usar hoy
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteOutfit(o.id)}
                    className="flex h-7 w-7 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Eliminar outfit"
                  >
                    <IoTrashSharp size={14} />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(o.slots).map(([k, item]) =>
                  item ? (
                    <div
                      key={k}
                      className="flex items-center gap-1.5 rounded-xl bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {item.image_url && (
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="h-5 w-5 rounded-md object-cover"
                        />
                      )}
                      <span>{item.name}</span>
                    </div>
                  ) : null
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal selector de prenda */}
      {activeSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="flex max-h-[80vh] w-full max-w-md flex-col rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Elegir prenda ({SLOTS.find((s) => s.key === activeSlot)?.label})
              </h4>
              <button
                type="button"
                onClick={() => setActiveSlot(null)}
                className="text-xs font-bold text-slate-400 hover:text-slate-600"
              >
                Cerrar
              </button>
            </div>
            <input
              type="text"
              placeholder="Buscar prenda..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="mb-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2 overflow-y-auto pr-1">
              {loadingItems ? (
                <p className="col-span-2 py-6 text-center text-xs text-slate-400">
                  Cargando prendas…
                </p>
              ) : filteredItems.length === 0 ? (
                <p className="col-span-2 py-6 text-center text-xs text-slate-400">
                  No hay prendas disponibles.
                </p>
              ) : (
                filteredItems.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => {
                      setSlots({ ...slots, [activeSlot]: it })
                      setActiveSlot(null)
                      setSearch('')
                    }}
                    className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-slate-50/50 p-2.5 text-center transition hover:border-violet-400 dark:border-slate-700 dark:bg-slate-800/50"
                  >
                    {it.image_url ? (
                      <img
                        src={it.image_url}
                        alt={it.name}
                        className="h-20 w-full rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-20 w-full items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                        <IoShirtOutline size={24} className="text-slate-400" />
                      </div>
                    )}
                    <span className="mt-1.5 w-full truncate text-[11px] font-bold text-slate-800 dark:text-slate-100">
                      {it.name}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
