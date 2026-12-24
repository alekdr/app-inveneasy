import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Pencil,
  Plus,
  Trash,
  MessageSquareText,
  Check,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { confirmDialog } from '../stores/confirmStore'
import {
  addQuote,
  getQuotes,
  removeQuote,
  updateQuote,
} from '../services/dailyQuote'
import { updateHomeWidget } from '../services/homeWidget'

export default function QuotesPage() {
  const navigate = useNavigate()
  const [quotes, setQuotes] = useState<string[]>(() => getQuotes())
  const [newQuote, setNewQuote] = useState('')
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editingText, setEditingText] = useState('')

  const refreshWidget = () => {
    void updateHomeWidget()
  }

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newQuote.trim()) return
    setQuotes(addQuote(newQuote))
    setNewQuote('')
    refreshWidget()
    toast.success('Frase añadida')
  }

  const startEdit = (index: number) => {
    setEditingIndex(index)
    setEditingText(quotes[index])
  }

  const cancelEdit = () => {
    setEditingIndex(null)
    setEditingText('')
  }

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingIndex === null || !editingText.trim()) return
    setQuotes(updateQuote(editingIndex, editingText))
    cancelEdit()
    refreshWidget()
    toast.success('Frase actualizada')
  }

  const handleDelete = async (index: number) => {
    const ok = await confirmDialog({
      title: 'Eliminar frase',
      message: `¿Eliminar "${quotes[index]}"?`,
      confirmText: 'Eliminar',
      danger: true,
    })
    if (!ok) return
    setQuotes(removeQuote(index))
    if (editingIndex === index) cancelEdit()
    refreshWidget()
    toast.info('Frase eliminada')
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
            Frase del día
          </h2>
          <p className="text-xs font-medium text-slate-400">
            Se muestra una distinta cada día en tu inicio y en el widget
          </p>
        </div>
      </div>

      <form
        onSubmit={handleAdd}
        className="flex flex-col gap-2 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row"
      >
        <input
          type="text"
          value={newQuote}
          onChange={(e) => setNewQuote(e.target.value)}
          placeholder="Escribe una frase nueva..."
          maxLength={160}
          className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold outline-none focus:border-violet-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        <button
          type="submit"
          disabled={!newQuote.trim()}
          className="inline-flex shrink-0 items-center justify-center gap-1 rounded-2xl bg-violet-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-violet-700 disabled:opacity-50"
        >
          <Plus size={15} /> Añadir
        </button>
      </form>

      {quotes.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white/50 p-12 text-center dark:border-slate-800 dark:bg-slate-900/40">
          <MessageSquareText size={36} className="mx-auto mb-2 text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
            Aún no tienes frases
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Añade frases arriba para verlas en tu inicio.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {quotes.map((quote, index) =>
            editingIndex === index ? (
              <form
                key={index}
                onSubmit={handleSaveEdit}
                className="flex flex-col gap-2 rounded-2xl border border-violet-200 bg-white p-3 dark:border-violet-800/60 dark:bg-slate-900 sm:flex-row sm:items-center"
              >
                <input
                  type="text"
                  value={editingText}
                  onChange={(e) => setEditingText(e.target.value)}
                  autoFocus
                  maxLength={160}
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-violet-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    aria-label="Cancelar"
                  >
                    <X size={14} />
                  </button>
                  <button
                    type="submit"
                    disabled={!editingText.trim()}
                    className="flex h-8 items-center gap-1 rounded-xl bg-violet-600 px-3 text-[11px] font-bold text-white transition hover:bg-violet-700 disabled:opacity-50"
                  >
                    <Check size={14} /> Guardar
                  </button>
                </div>
              </form>
            ) : (
              <div
                key={index}
                className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-[11px] font-extrabold text-violet-700 dark:bg-violet-950/40 dark:text-violet-300">
                  {index + 1}
                </span>
                <p className="min-w-0 flex-1 whitespace-pre-line break-words text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {quote}
                </p>
                <button
                  type="button"
                  onClick={() => startEdit(index)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-violet-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  aria-label="Editar frase"
                >
                  <Pencil size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(index)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-rose-200 text-rose-500 transition hover:bg-rose-50 dark:border-rose-900/40 dark:hover:bg-rose-950/30"
                  aria-label="Eliminar frase"
                >
                  <Trash size={13} />
                </button>
              </div>
            )
          )}
        </div>
      )}
    </div>
  )
}
