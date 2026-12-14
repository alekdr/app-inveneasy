import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IoArrowBackSharp as ArrowLeft,
  IoImageSharp as Gallery,
  IoRefreshSharp as Refresh,
  IoTrashSharp as Trash,
} from 'react-icons/io5'
import { toast } from 'sonner'
import { confirmDialog } from '../stores/confirmStore'
import {
  emptyTrash,
  getTrashDaysLeft,
  getTrashItems,
  removeTrashItem,
  restoreTrashItem,
  type TrashItem,
} from '../services/trash'

/**
 * Papelera de 30 días: aquí se ven los elementos borrados (con su foto),
 * se restauran o se borran para siempre.
 */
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
            Cuando borres algo, aparecerá aquí con su foto.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((item) => {
              const imageUrl = typeof item.row.image_url === 'string' ? item.row.image_url : ''
              const daysLeft = getTrashDaysLeft(item)
              return (
                <div
                  key={item.key}
                  className="flex flex-col overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-[#fbfaf8] dark:bg-slate-800">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={item.label}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <Gallery size={32} className="text-slate-300 dark:text-slate-600" />
                    )}
                    <span className="absolute left-2 top-2 rounded-lg bg-black/60 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                      {item.section}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-2 p-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                        {item.label}
                      </p>
                      <p className="text-[10px] font-medium text-slate-400">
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
