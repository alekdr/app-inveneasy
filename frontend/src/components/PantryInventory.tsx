import { useState } from 'react'
import { IoNutritionOutline, IoAddOutline, IoOpenOutline } from 'react-icons/io5'

const PANTRY_KEY = 'inven_pantry_ingredients'
const DEFAULT_PANTRY = ['Huevos', 'Arroz', 'Pasta', 'Pollo', 'Tomate', 'Cebolla', 'Ajo', 'Queso', 'Leche']

export default function PantryInventory({
  onFilterByPantry,
}: {
  onFilterByPantry?: (ingredients: string[]) => void
}) {
  const [selected, setSelected] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(PANTRY_KEY) || '["Huevos","Arroz","Pasta"]')
    } catch {
      return ['Huevos', 'Arroz', 'Pasta']
    }
  })
  const [customIng, setCustomIng] = useState('')
  const [allIngredients, setAllIngredients] = useState<string[]>(() => {
    const merged = Array.from(new Set([...DEFAULT_PANTRY, ...selected]))
    return merged
  })

  const toggleIngredient = (ing: string) => {
    const next = selected.includes(ing) ? selected.filter((i) => i !== ing) : [...selected, ing]
    setSelected(next)
    localStorage.setItem(PANTRY_KEY, JSON.stringify(next))
    onFilterByPantry?.(next)
  }

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = customIng.trim()
    if (!clean) return
    if (!allIngredients.includes(clean)) {
      setAllIngredients((prev) => [...prev, clean])
    }
    if (!selected.includes(clean)) {
      const next = [...selected, clean]
      setSelected(next)
      localStorage.setItem(PANTRY_KEY, JSON.stringify(next))
      onFilterByPantry?.(next)
    }
    setCustomIng('')
  }

  return (
    <div className="mb-4 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <IoNutritionOutline size={18} className="text-emerald-500" />
          <h3 className="text-sm font-bold text-[var(--text)]">Inventario de Despensa / Nevera</h3>
        </div>
        <a
          href="https://copykat.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent)]"
        >
          CopyKat.com <IoOpenOutline size={12} />
        </a>
      </div>

      <p className="text-[11px] text-[var(--text-muted)] mb-2.5">
        Marca los ingredientes que tienes en casa ({selected.length} seleccionados):
      </p>

      <div className="flex flex-wrap gap-1.5 mb-3">
        {allIngredients.map((ing) => {
          const active = selected.includes(ing)
          return (
            <button
              key={ing}
              type="button"
              onClick={() => toggleIngredient(ing)}
              className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
                active
                  ? 'bg-emerald-500 text-white'
                  : 'border border-[var(--line)] bg-[var(--surface-muted)] text-[var(--text-muted)]'
              }`}
            >
              {active ? '✓ ' : ''}{ing}
            </button>
          )
        })}
      </div>

      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          type="text"
          value={customIng}
          onChange={(e) => setCustomIng(e.target.value)}
          placeholder="Agregar ingrediente (ej. Aguacate)..."
          className="flex-1 rounded-2xl border border-[var(--line)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--text)] outline-none"
        />
        <button
          type="submit"
          className="flex items-center gap-1 rounded-2xl bg-[var(--accent)] px-3 py-2 text-xs font-bold text-white"
        >
          <IoAddOutline size={15} />
          Añadir
        </button>
      </form>
    </div>
  )
}
