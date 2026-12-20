import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { GrowthLoader } from './GrowthLoader'

interface LaunchSplashProps {
  ready: boolean
}

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1]

/**
 * Pantalla de carga inicial inspirada en la animación de lanzamiento de Deliveroo:
 * 1) Aparece únicamente el logo centrado.
 * 2) El logo se desliza hacia la izquierda mientras el nombre "InvenEasy" emerge
 *    desde detrás del logo de izquierda a derecha.
 * 3) Se desvanece suavemente para revelar la app cuando termina de inicializar.
 */
export default function LaunchSplash({ ready }: LaunchSplashProps) {
  const reduceMotion = useReducedMotion()
  const [revealWordmark, setRevealWordmark] = useState(Boolean(reduceMotion))
  const [minDurationDone, setMinDurationDone] = useState(false)

  useEffect(() => {
    if (reduceMotion) {
      const doneTimer = window.setTimeout(() => setMinDurationDone(true), 350)
      return () => window.clearTimeout(doneTimer)
    }

    const revealTimer = window.setTimeout(() => setRevealWordmark(true), 360)
    // 3 palabras del loader (2 s cada una) antes de mostrar el dashboard.
    const doneTimer = window.setTimeout(() => setMinDurationDone(true), 6200)

    return () => {
      window.clearTimeout(revealTimer)
      window.clearTimeout(doneTimer)
    }
  }, [reduceMotion])

  const visible = !(ready && minDurationDone)

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-live="polite"
          aria-label="Cargando InvenEasy"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: reduceMotion ? 1 : 1.03 }}
          transition={{ duration: reduceMotion ? 0.15 : 0.32, ease: EASE_OUT }}
          className="fixed inset-0 z-[120] flex min-h-dvh w-full items-center justify-center overflow-hidden select-none"
          style={{
            background:
              'linear-gradient(172deg, #351468 0%, #5827b6 50%, #6c4ce0 100%)',
          }}
        >
          {/* Resplandor sutil central */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(167, 139, 255, 0.28), transparent 62%)',
            }}
          />

          {/* Lockup centrado: logo solo → se desliza a la izquierda y revela "InvenEasy" */}
          <div className="relative z-10 flex flex-col items-center justify-center px-6">
            <div className="flex items-center justify-center">
              <motion.div
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.68 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={
                  reduceMotion
                    ? { duration: 0.18 }
                    : { duration: 0.34, ease: EASE_OUT }
                }
                className="relative z-10 shrink-0"
              >
                <img
                  src="/logo.png"
                  alt="InvenEasy"
                  className="h-16 w-16 rounded-full object-contain drop-shadow-[0_10px_28px_rgba(18,6,42,0.38)] sm:h-20 sm:w-20"
                />
              </motion.div>

              <motion.div
                initial={
                  reduceMotion
                    ? { width: 'auto', marginLeft: 14, opacity: 1 }
                    : { width: 0, marginLeft: 0, opacity: 0 }
                }
                animate={
                  revealWordmark
                    ? { width: 'auto', marginLeft: 14, opacity: 1 }
                    : { width: 0, marginLeft: 0, opacity: 0 }
                }
                transition={
                  reduceMotion
                    ? { duration: 0.15 }
                    : { duration: 0.54, ease: EASE_OUT }
                }
                className="overflow-hidden"
              >
                <motion.div
                  initial={
                    reduceMotion
                      ? { clipPath: 'inset(0 0% 0 0)', x: 0 }
                      : { clipPath: 'inset(0 100% 0 0)', x: -16 }
                  }
                  animate={
                    revealWordmark
                      ? { clipPath: 'inset(0 0% 0 0)', x: 0 }
                      : { clipPath: 'inset(0 100% 0 0)', x: -16 }
                  }
                  transition={
                    reduceMotion
                      ? { duration: 0.15 }
                      : { duration: 0.54, ease: EASE_OUT }
                  }
                  className="whitespace-nowrap py-1 pr-1"
                >
                  <span className="display inline-block text-[30px] font-bold tracking-[-0.04em] text-white sm:text-[36px]">
                    Inven<span className="font-semibold text-[#e6dcff]">Easy</span>
                  </span>
                </motion.div>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={revealWordmark ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
              transition={
                reduceMotion
                  ? { duration: 0.15 }
                  : { delay: 0.25, duration: 0.35, ease: EASE_OUT }
              }
              className="mt-6 flex items-center justify-center"
            >
              <GrowthLoader className="text-[17px] sm:text-[20px]" aria-hidden="true" />
          </motion.div>
        </div>
        </motion.div>
  )
}
    </AnimatePresence >
  )
}
