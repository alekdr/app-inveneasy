import { motion, useReducedMotion } from 'motion/react'
import { IoCheckmarkCircleOutline, IoCloseOutline, IoArrowForwardOutline } from 'react-icons/io5'
import type { Goal } from '../types'

interface GoalCompleteCardProps {
  goal: Goal
  onClose: () => void
  onOpen: () => void
}

const CONFETTI = [
  { left: '8%', top: '18%', rotate: 18 },
  { left: '22%', top: '72%', rotate: -24 },
  { left: '41%', top: '12%', rotate: 42 },
  { left: '58%', top: '80%', rotate: -12 },
  { left: '74%', top: '22%', rotate: 30 },
  { left: '88%', top: '64%', rotate: -36 },
]

/** Celebración rara: sólo aparece cuando una meta acaba de completarse. */
export default function GoalCompleteCard({ goal, onClose, onOpen }: GoalCompleteCardProps) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.section
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0.12 : 0.28, ease: [0.23, 1, 0.32, 1] }}
      className="aurora-card relative overflow-hidden p-5 md:p-6"
    >
      {CONFETTI.map((dot, i) => (
        <motion.span
          key={i}
          aria-hidden="true"
          className="goal-confetti"
          style={{ left: dot.left, top: dot.top, rotate: dot.rotate }}
          initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.4 }}
          animate={{ opacity: 0.85, scale: 1 }}
          transition={
            reduceMotion
              ? { duration: 0.12 }
              : { delay: 0.03 * i, type: 'spring', duration: 0.45, bounce: 0.2 }
          }
        />
      ))}

      <div className="relative z-10 flex items-start gap-4">
        <motion.div
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/25 text-white"
          initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={reduceMotion ? { duration: 0.12 } : { type: 'spring', duration: 0.5, bounce: 0.25 }}
        >
          <IoCheckmarkCircleOutline size={28} />
        </motion.div>

        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/80">Meta completada</p>
          <h3 className="display mt-1 text-lg font-bold text-white">¡Lo lograste!</h3>
          <p className="mt-1 truncate text-xs font-semibold text-white/90">“{goal.title}”</p>
          <p className="mt-0.5 text-[11px] text-white/75">
            {goal.completed_date
              ? new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long' }).format(new Date(goal.completed_date))
              : 'Hoy'}
          </p>

          <div className="mt-4 flex items-center gap-2">
            <button type="button" onClick={onOpen} className="goal-cta pressable inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[11px] font-bold text-[#2a1737]">
              Ver meta <IoArrowForwardOutline size={13} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="goal-card-close pressable inline-flex items-center gap-1 rounded-full border border-white/35 px-3 py-2 text-[11px] font-bold text-white"
            >
              <IoCloseOutline size={13} /> Cerrar
            </button>
          </div>
        </div>
      </div>
    </motion.section>
  )
}
