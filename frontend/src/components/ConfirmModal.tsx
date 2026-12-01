import { useEffect, useRef } from 'react'
import { IoAlertCircleOutline, IoTrashOutline } from 'react-icons/io5'
import { useConfirmStore } from '../stores/confirmStore'
import { triggerHaptic } from '../services/capacitor'

export default function ConfirmModal() {
  const { isOpen, options, confirm, cancel } = useConfirmStore()
  const cancelRef = useRef<HTMLButtonElement>(null)

  const handleConfirm = async () => {
    await triggerHaptic()
    confirm()
  }

  const handleCancel = async () => {
    await triggerHaptic()
    cancel()
  }

  // Prevención de errores: Escape siempre cancela y el foco empieza en la opción segura.
  useEffect(() => {
    if (!isOpen) return
    cancelRef.current?.focus()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, cancel])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={handleCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        className="w-full max-w-sm rounded-[30px] border border-[var(--line-strong)] bg-[var(--bg-elevated)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center text-center">
          <div
            className={`aurora-icon h-14 w-14 ${options.danger ? '!bg-[var(--danger)]' : ''}`}
          >
            {options.danger ? <IoTrashOutline size={26} /> : <IoAlertCircleOutline size={26} />}
          </div>

          <h3 id="confirm-title" className="display mt-4 text-lg font-bold text-[var(--text)]">
            {options.title}
          </h3>

          <p id="confirm-message" className="mt-2 text-xs font-medium leading-relaxed text-[var(--text-muted)]">
            {options.message}
          </p>
        </div>

        <div className="mt-6 flex gap-2.5">
          <button
            ref={cancelRef}
            type="button"
            onClick={handleCancel}
            className="pressable btn-secondary flex-1"
          >
            {options.cancelText || 'Cancelar'}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className={`pressable btn-primary flex-1 ${options.danger ? 'btn-danger' : ''}`}
          >
            {options.confirmText || 'Aceptar'}
          </button>
        </div>
      </div>
    </div>
  )
}
