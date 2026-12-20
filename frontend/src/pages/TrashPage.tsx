import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IoArrowBackSharp as ArrowLeft,
  IoRefreshSharp as Refresh,
  IoTrashSharp as Trash,
} from 'react-icons/io5'
import { toast } from 'sonner'
import { confirmDialog } from '../stores/confirmStore'
import { formatCurrency, getSavedCurrency } from '../services/currency'
import {
  emptyTrash,
  getTrashDaysLeft,
  getTrashItems,
  removeTrashItem,
  restoreTrashItem,
  type TrashItem,
} from '../services/trash'

/**
 * Papelera de 30 días: aquí se ven los elementos borrados, se restauran
 * o se borran para siempre. Las fotos se muestran como imagen y los datos
 * de texto o número se muestran tal cual (sin iconos de imagen de relleno).
 */

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value)
    if (Number.isFinite(n)) return n
  }
  return null
}

function getImage(item: TrashItem): string {
  return text(item.row.image_url)
}

/** Descripción o notas del elemento, si las tiene. */
function getDescription(item: TrashItem): string {
  const row = item.row
  return text(row.description) || text(row.notes) || text(row.note)
}

/** Campos de texto y número propios de cada sección. */
function getDetails(item: TrashItem): { label: string; value: string }[] {
  const row = item.row
  const details: { label: string; value: string }[] = []
  const currency = getSavedCurrency()
  const pushNumber = (label: string, value: unknown, money = false) => {
    const n = toNumber(value)
    if (n === null) return
    details.push({ label, value: money ? formatCurrency(n, currency) : String(n) })
  }

  switch (item.table) {
    case 'financial_transactions':
      details.push({ label: 'Tipo', value: row.type === 'expense' ? 'Gasto' : 'Ingreso' })
      pushNumber('Monto', row.amount, true)
      if (text(row.category)) details.push({ label: 'Categoría', value: text(row.category) })
      if (text(row.transaction_date)) details.push({ label: 'Fecha', value: text(row.transaction_date) })
      break
    case 'debts':
      pushNumber('Monto', row.amount, true)
      if (text(row.due_date)) details.push({ label: 'Vence', value: text(row.due_date) })
      details.push({ label: 'Estado', value: row.paid ? 'Pagada' : 'Pendiente' })
      break
    case 'wishlist_items':
      pushNumber('Precio', row.estimated_price, true)
      if (text(row.category)) details.push({ label: 'Categoría', value: text(row.category) })
      break
    case 'goals':
      if (text(row.target_date)) details.push({ label: 'Fecha objetivo', value: text(row.target_date).slice(0, 10) })
      if (text(row.category)) details.push({ label: 'Categoría', value: text(row.category) })
      pushNumber('Actual', row.current_value)
      pushNumber('Objetivo', row.target_value)
      if (text(row.unit)) details.push({ label: 'Unidad', value: text(row.unit) })
      break
    case 'recipes':
      if (text(row.category)) details.push({ label: 'Categoría', value: text(row.category) })
      if (text(row.difficulty)) details.push({ label: 'Dificultad', value: text(row.difficulty) })
      pushNumber('Porciones', row.servings)
      break
    case 'calendar_events':
      if (text(row.event_date)) details.push({ label: 'Fecha', value: text(row.event_date) })
      if (text(row.event_time)) details.push({ label: 'Hora', value: text(row.event_time).slice(0, 5) })
      if (text(row.event_type)) details.push({ label: 'Tipo', value: text(row.event_type) })
      break
    case 'routines':
      if (text(row.time_of_day)) details.push({ label: 'Hora', value: text(row.time_of_day).slice(0, 5) })
      if (text(row.frequency)) details.push({ label: 'Frecuencia', value: text(row.frequency) })
      break
    case 'habits':
      if (text(row.frequency)) details.push({ label: 'Frecuencia', value: text(row.frequency) })
      pushNumber('Meta', row.target_value)
      if (text(row.unit)) details.push({ label: 'Unidad', value: text(row.unit) })
      break
    case 'closet_items':
      break
  }
  return details
}

export default function TrashPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState<TrashItem[]>(() => getTrashItems())
  const [busyKey, setBusyKey] = useState<string | null>(null)

  const refresh = () => setItems(getTrashItems())

  const handleRestore = async (key: string) => {
    setBusyKey(key)
    try {
      await restoreTrashItem(key)
      refresh()
      toast.success('Elemento restaurado')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo restaurar')
    } finally {
      setBusyKey(null)
    }
  }

  const handleRemoveOne = async (item: TrashItem) => {
    const ok = await confirmDialog({
      title: 'Borrar para siempre',
      message: `"${item.label}" no se podrá recuperar. ¿Continuar?`,
      confirmText: 'Borrar',
      danger: true,
    })
    if (!ok) return
    removeTrashItem(item.key)
    refresh()
    toast.info('Elemento borrado para siempre')
  }

  const handleEmpty = async () => {
    const ok = await confirmDialog({
      title: 'Vaciar papelera',
      message: 'Se borrarán todos los elementos para siempre. ¿Continuar?',
      confirmText: 'Vaciar',
      danger: true,
    })
    if (!ok) return
    emptyTrash()
    refresh()
    toast.info('Papelera vaciada')
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-slate-700 shadow-xs transition hover:bg-slate-50 active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          aria-label="Volver"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Papelera
          </h2>
          <p className="text-xs font-medium text-slate-400">
            Lo borrado se guarda {30} días y se puede recuperar
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white/50 p-12 text-center dark:border-slate-800 dark:bg-slate-900/40">
          <Trash size={36} className="mx-auto mb-2 text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
            La papelera está vacía
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Cuando borres algo, aparecerá aquí.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const imageUrl = getImage(item)
              const description = getDescription(item)
              const details = getDetails(item)
              const daysLeft = getTrashDaysLeft(item)
              return (
                <div
                  key={item.key}
                  className="flex flex-col overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  {imageUrl ? (
                    <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-[#fbfaf8] dark:bg-slate-800">
                      <img
                        src={imageUrl}
                        alt={item.label}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                      <span className="absolute left-2 top-2 rounded-lg bg-black/60 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                        {item.section}
                      </span>
                    </div>
                  ) : null}

                  <div className="flex flex-1 flex-col gap-2 p-3.5">
                    <div className="min-w-0">
                      {!imageUrl && (
                        <span className="mb-1.5 inline-block rounded-lg bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                          {item.section}
                        </span>
                      )}
                      <p className="whitespace-pre-line break-words text-xs font-bold text-slate-800 dark:text-slate-100">
                        {item.label}
                      </p>
                      {description && (
                        <p className="mt-1 whitespace-pre-line break-words text-[11px] font-medium leading-relaxed text-slate-500 dark:text-slate-400">
                          {description}
                        </p>
                      )}
                      {details.length > 0 && (
                        <dl className="mt-2 flex flex-col gap-0.5">
                          {details.map((d) => (
                            <div key={d.label} className="flex items-start justify-between gap-2 text-[10px]">
                              <dt className="text-slate-400 dark:text-slate-500">{d.label}</dt>
                              <dd className="text-right font-semibold text-slate-700 dark:text-slate-200 break-words">
                                {d.value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      )}
                      <p className="mt-1 text-[10px] font-medium text-slate-400">
                        {daysLeft === 0
                          ? 'Se borra hoy'
                          : `${daysLeft} día${daysLeft === 1 ? '' : 's'} restante${daysLeft === 1 ? '' : 's'}`}
                      </p>
                    </div>

                    <div className="mt-auto flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleRestore(item.key)}
                        disabled={busyKey === item.key}
                        className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-violet-200 bg-white py-2 text-[10px] font-bold text-violet-700 transition hover:bg-violet-50 disabled:opacity-60 dark:border-violet-800/60 dark:bg-slate-900 dark:text-violet-300"
                      >
                        <Refresh size={12} />
                        {busyKey === item.key ? 'Restaurando…' : 'Restaurar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveOne(item)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 text-rose-500 transition hover:bg-rose-50 dark:border-rose-900/40 dark:hover:bg-rose-950/30"
                        aria-label="Borrar para siempre"
                        title="Borrar para siempre"
                      >
                        <Trash size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          <button
            type="button"
            onClick={handleEmpty}
            className="rounded-2xl border border-rose-200 py-3 text-xs font-bold text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/40 dark:text-rose-400 dark:hover:bg-rose-950/20"
          >
            Vaciar papelera
          </button>
        </>
      )}
    </div>
  )
}
