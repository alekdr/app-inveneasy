import {
  IoCloudDoneOutline,
  IoCloudOfflineOutline,
  IoCloudUploadOutline,
  IoAlertCircleOutline,
  IoSyncOutline,
} from 'react-icons/io5'
import { useSyncStatus } from '../hooks/useSyncStatus'

/**
 * Indicador discreto de conectividad y estado de sincronización.
 */
export default function SyncStatusBadge() {
  const { status, pendingCount, triggerSync } = useSyncStatus()

  const config = (() => {
    switch (status) {
      case 'offline':
        return {
          label: pendingCount > 0 ? `Sin conexión (${pendingCount})` : 'Sin conexión',
          icon: <IoCloudOfflineOutline size={13} />,
          cls: 'border-amber-300/60 bg-amber-50/80 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300',
        }
      case 'syncing':
        return {
          label: 'Sincronizando…',
          icon: <IoSyncOutline size={13} className="animate-spin" />,
          cls: 'border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent)]',
        }
      case 'pending':
        return {
          label: `${pendingCount} pendiente${pendingCount === 1 ? '' : 's'}`,
          icon: <IoCloudUploadOutline size={13} />,
          cls: 'border-amber-300/60 bg-amber-50/80 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300',
        }
      case 'error':
        return {
          label: 'Error al sincronizar',
          icon: <IoAlertCircleOutline size={13} />,
          cls: 'border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]',
        }
      case 'synced':
      case 'online':
      default:
        return {
          label: 'Sincronizado',
          icon: <IoCloudDoneOutline size={13} />,
          cls: 'border-[var(--line)] bg-[var(--surface-muted)] text-[var(--text-muted)]',
        }
    }
  })()

  return (
    <button
      type="button"
      onClick={() => {
        if (status !== 'offline' && status !== 'syncing') {
          void triggerSync()
        }
      }}
      title={config.label}
      aria-label={`Estado de sincronización: ${config.label}`}
      className={`pressable inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold transition-colors ${config.cls}`}
    >
      {config.icon}
      <span>{config.label}</span>
    </button>
  )
}
