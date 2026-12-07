import { useEffect, useState } from 'react'
import { IoCloudDownloadOutline, IoRefreshOutline } from 'react-icons/io5'
import {
  applyStagedUpdate,
  dismissUpdateForSession,
  getOtaSnapshot,
  subscribeOtaStatus,
  type OtaUpdateSnapshot,
} from '../services/otakit'

export default function OtaUpdateModal() {
  const [snapshot, setSnapshot] = useState<OtaUpdateSnapshot>(() => getOtaSnapshot())

  useEffect(() => {
    return subscribeOtaStatus(setSnapshot)
  }, [])

  const isVisible =
    (snapshot.status === 'ready' ||
      snapshot.status === 'applying' ||
      snapshot.status === 'restarting' ||
      snapshot.status === 'apply_error') &&
    !snapshot.dismissedForSession &&
    Boolean(snapshot.stagedBundle)

  if (!isVisible || !snapshot.stagedBundle) return null

  const version = snapshot.stagedBundle.version
  const notes = snapshot.stagedBundle.notes?.trim()
  const isBusy = snapshot.status === 'applying' || snapshot.status === 'restarting'

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-black/55 p-4 backdrop-blur-xs sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ota-update-title"
    >
      <div className="glass-card w-full max-w-sm border border-[var(--line-strong)] bg-[var(--bg-elevated)] p-6 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="aurora-icon h-11 w-11 rounded-2xl">
            <IoCloudDownloadOutline size={22} />
          </div>
          <div>
            <h2 id="ota-update-title" className="display text-base font-bold text-[var(--text)]">
              ¡Hay una nueva actualización disponible!
            </h2>
            <p className="mt-0.5 text-xs font-semibold text-[var(--accent)]">
              Versión: {version}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--surface-muted)] p-3.5 text-xs text-[var(--text-muted)]">
          <p className="mb-1.5 font-bold text-[var(--text)]">Novedades:</p>
          {notes ? (
            <p className="whitespace-pre-line leading-relaxed">{notes}</p>
          ) : (
            <ul className="list-disc space-y-1 pl-4">
              <li>Mejoras de rendimiento.</li>
              <li>Corrección de errores.</li>
              <li>Nuevas funcionalidades.</li>
            </ul>
          )}
        </div>

        {snapshot.status === 'apply_error' && snapshot.errorMessage && (
          <p role="alert" className="mt-3 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3 py-2 text-xs font-semibold text-[var(--danger)]">
            {snapshot.errorMessage}
          </p>
        )}

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            disabled={isBusy}
            onClick={dismissUpdateForSession}
            className="pressable btn-secondary flex-1 py-2.5 text-xs"
          >
            Más tarde
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void applyStagedUpdate()}
            className="pressable btn-primary flex-1 py-2.5 text-xs"
          >
            {isBusy ? (
              <>
                <IoRefreshOutline size={14} className="animate-spin" />
                {snapshot.status === 'restarting' ? 'Reiniciando…' : 'Aplicando…'}
              </>
            ) : (
              'Actualizar ahora'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
