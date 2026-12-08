import { useEffect } from 'react'
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'motion/react'
import { IoCloseOutline } from 'react-icons/io5'

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: React.ReactNode
}

/** Bottom sheet con gesto real desde el tirador, cierre por velocidad y Escape. */
export default function Sheet({ open, onClose, title, subtitle, children }: SheetProps) {
  const dragControls = useDragControls()
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <motion.div
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.12 : 0.2, ease: 'easeOut' }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="relative z-10 w-full max-w-md rounded-[30px] border border-[var(--line-strong)] bg-[var(--bg-elevated)] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)]"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 16 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 16 }}
            transition={
              reduceMotion
                ? { duration: 0.12 }
                : { type: 'spring', duration: 0.42, bounce: 0.14 }
            }
            drag={reduceMotion ? false : 'y'}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.45 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 520) onClose()
            }}
          >
            {/* Tirador: única zona de arrastre, no interfiere con formularios ni scroll */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="flex touch-none justify-center py-3"
              aria-hidden="true"
            >
              <div className="h-1.5 w-11 rounded-full bg-[var(--line-strong)]" />
            </div>

            <div className="flex items-start justify-between gap-3 px-5 pb-3">
              <div className="min-w-0">
                <h2 className="display text-lg font-bold text-[var(--text)]">{title}</h2>
                {subtitle && <p className="mt-0.5 text-xs text-[var(--text-muted)]">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="pressable shrink-0 rounded-full border border-[var(--line)] bg-[var(--surface-muted)] p-2 text-[var(--text-muted)]"
                aria-label="Cerrar"
              >
                <IoCloseOutline size={17} />
              </button>
            </div>

            <div className="safe-bottom max-h-[72dvh] overflow-y-auto overscroll-contain px-5 pb-6">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
