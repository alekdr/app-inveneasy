import { useEffect, useState } from 'react'
import {
  getSyncSnapshot,
  runSync,
  subscribeSyncStatus,
  type SyncStatusSnapshot,
} from '../services/offline'

export function useSyncStatus() {
  const [snapshot, setSnapshot] = useState<SyncStatusSnapshot>(() => getSyncSnapshot())

  useEffect(() => {
    return subscribeSyncStatus(setSnapshot)
  }, [])

  return {
    ...snapshot,
    triggerSync: () => runSync(),
  }
}
