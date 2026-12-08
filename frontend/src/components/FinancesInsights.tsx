import { useState } from 'react'
import {
  IoCafeOutline,
  IoTrendingUpOutline,
  IoRepeatOutline,
  IoEyeOutline,
  IoEyeOffOutline,
  IoDownloadOutline,
  IoPrintOutline,
  IoAddOutline,
  IoTrashOutline,
  IoWarningOutline,
} from 'react-icons/io5'
import { toast } from 'sonner'

interface Transaction {
  id: string
  type: 'income' | 'expense'
  amount: number
  category: string
  description?: string | null
  transaction_date: string
}

interface Subscription {
  id: string
  name: string
  amount: number
  nextDate: string
}

interface FinancesInsightsProps {
  transactions: Transaction[]
  balance: number
  formatAmount: (n: number) => string
  privacyMode: boolean
  onTogglePrivacy: () => void
}

const SUBS_KEY = 'inven_subscriptions'

export default function FinancesInsights({
  transactions,
  balance,
  formatAmount,
  privacyMode,
  onTogglePrivacy,
}: FinancesInsightsProps) {
  const [subs, setSubs] = useState<Subscription[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(SUBS_KEY) || '[]')
    } catch {
      return []
    }
  })
  const [subName, setSubName] = useState('')
  const [subAmount, setSubAmount] = useState('')
  const [subDate, setSubDate] = useState('')

  const mask = (val: string) => (privacyMode ? '••••••' : val)

  // 1. Detector de Gastos Hormiga (<= 35,000 COP)
  const now = new Date()
  const currentMonth = now.toISOString().slice(0, 7)
  const monthExpenses = transactions.filter(
    (t) => t.type === 'expense' && t.transaction_date?.startsWith(currentMonth)
  )
  const antExpenses = monthExpenses.filter((t) => Number(t.amount) <= 35000)
  const antTotalMonth = antExpenses.reduce((acc, t) => acc + Number(t.amount), 0)
  const antTotalYear = antTotalMonth * 12

  // 2. Proyección de Fin de Mes
  const dayOfMonth = Math.max(1, now.getDate())
  const totalMonthSpent = monthExpenses.reduce((acc, t) => acc + Number(t.amount), 0)
  const dailyAvg = totalMonthSpent / dayOfMonth
  const remainingDays = Math.max(0, 30 - dayOfMonth)
  const projectedBalance = balance - dailyAvg * remainingDays

  // 3. Suscripciones
  const handleAddSub = (e: React.FormEvent) => {
    e.preventDefault()
    if (!subName.trim() || !subAmount || !subDate) return
    const next: Subscription[] = [
      ...subs,
      { id: crypto.randomUUID(), name: subName.trim(), amount: Number(subAmount), nextDate: subDate },
    ]
    setSubs(next)
    localStorage.setItem(SUBS_KEY, JSON.stringify(next))
    setSubName('')
    setSubAmount('')
    setSubDate('')
    toast.success('Suscripción guardada')
  }

  const handleDeleteSub = (id: string) => {
    const next = subs.filter((s) => s.id !== id)
    setSubs(next)
    localStorage.setItem(SUBS_KEY, JSON.stringify(next))
  }

  const isWithin48h = (dateStr: string) => {
    const diff = new Date(dateStr).getTime() - Date.now()
    return diff >= -86400000 && diff <= 48 * 3600 * 1000
  }

  // 4. Semáforo por categoría (top 3 categorías del mes vs límite referencial 500k)
  const catTotals: Record<string, number> = {}
  monthExpenses.forEach((t) => {
    catTotals[t.category] = (catTotals[t.category] || 0) + Number(t.amount)
  })
  const topCats = Object.entries(catTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)

  // 5. Exportación CSV / Excel
  const handleExportCSV = () => {
    const headers = ['Fecha,Tipo,Categoría,Descripción,Monto']
    const rows = transactions.map(
      (t) =>
        `${t.transaction_date},${t.type === 'income' ? 'Ingreso' : 'Gasto'},"${t.category}","${(
          t.description || ''
        ).replace(/"/g, '""')}",${t.amount}`
    )
    const blob = new Blob(['\uFEFF' + [headers, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `InvenEasy_Finanzas_${currentMonth}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Reporte CSV/Excel descargado')
  }

  return (
    <div className="mt-5 flex flex-col gap-4">
      {/* Barra rápida: Modo Privacidad + Exportar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-3.5">
        <button
          type="button"
          onClick={onTogglePrivacy}
          className="flex items-center gap-2 rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2 text-xs font-bold text-[var(--text)]"
        >
          {privacyMode ? <IoEyeOffOutline size={16} /> : <IoEyeOutline size={16} />}
          {privacyMode ? 'Mostrar saldos' : 'Modo Privacidad'}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 rounded-2xl bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-500"
          >
            <IoDownloadOutline size={15} />
            CSV / Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-2xl bg-[var(--accent-soft)] px-3 py-2 text-xs font-bold text-[var(--accent)]"
          >
            <IoPrintOutline size={15} />
            PDF
          </button>
        </div>
      </div>

      {/* Gastos Hormiga + Proyección Fin de Mes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="flex items-center gap-2 mb-1.5">
            <IoCafeOutline size={18} className="text-amber-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Gastos Hormiga ({antExpenses.length})
            </h3>
          </div>
          <p className="text-lg font-extrabold text-[var(--text)]">{mask(formatAmount(antTotalMonth))} / mes</p>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            Proyección anual: <span className="font-bold text-amber-500">{mask(formatAmount(antTotalYear))}</span>
          </p>
        </div>

        <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="flex items-center gap-2 mb-1.5">
            <IoTrendingUpOutline size={18} className="text-sky-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Proyección Día 30
            </h3>
          </div>
          <p className={`text-lg font-extrabold ${projectedBalance >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
            {mask(formatAmount(projectedBalance))}
          </p>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            Ritmo diario: {mask(formatAmount(dailyAvg))} / día
          </p>
        </div>
      </div>

      {/* Semáforo de Presupuestos */}
      {topCats.length > 0 && (
        <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <h3 className="text-sm font-bold text-[var(--text)] mb-3">Semáforo de Gastos del Mes</h3>
          <div className="flex flex-col gap-3">
            {topCats.map(([cat, total]) => {
              const refLimit = 500000
              const pct = Math.min(100, Math.round((total / refLimit) * 100))
              const color =
                pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-emerald-500'
              return (
                <div key={cat}>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-[var(--text)] flex items-center gap-1.5">
                      {cat}
                      {pct >= 85 && <IoWarningOutline className="text-rose-500" size={14} />}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      {mask(formatAmount(total))} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Suscripciones y Cobros Recurrentes */}
      <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex items-center gap-2 mb-3">
          <IoRepeatOutline size={18} className="text-[var(--accent)]" />
          <h3 className="text-sm font-bold text-[var(--text)]">Suscripciones y Cobros Recurrentes</h3>
        </div>
        <form onSubmit={handleAddSub} className="grid grid-cols-1 sm:grid-cols-4 gap-2 mb-3">
          <input
            type="text"
            value={subName}
            onChange={(e) => setSubName(e.target.value)}
            placeholder="Ej. Netflix, Gym"
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--text)] outline-none"
          />
          <input
            type="number"
            value={subAmount}
            onChange={(e) => setSubAmount(e.target.value)}
            placeholder="Monto"
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--text)] outline-none"
          />
          <input
            type="date"
            value={subDate}
            onChange={(e) => setSubDate(e.target.value)}
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--text)] outline-none"
          />
          <button
            type="submit"
            className="flex items-center justify-center gap-1 rounded-2xl bg-[var(--accent)] px-3 py-2 text-xs font-bold text-white"
          >
            <IoAddOutline size={16} />
            Agregar
          </button>
        </form>
        {subs.length > 0 && (
          <div className="flex flex-col gap-2">
            {subs.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-2xl bg-[var(--surface-muted)] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-bold text-[var(--text)] flex items-center gap-1.5">
                    {s.name}
                    {isWithin48h(s.nextDate) && (
                      <span className="rounded-lg bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-500">
                        ¡Cobra pronto!
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)]">Próximo cobro: {s.nextDate}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[var(--text)]">{mask(formatAmount(s.amount))}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteSub(s.id)}
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <IoTrashOutline size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
