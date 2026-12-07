import { offlineDb } from './database'
import type { ConflictRecord, OfflineEntityMeta } from './types'

export type ConflictPolicy = 'server-wins' | 'client-wins' | 'last-write-wins'

/**
 * Resuelve conflictos entre un registro local y uno del servidor usando
 * `version` y `updated_at` (Last-Write-Wins cuando es seguro).
 */
export function resolveLastWriteWins(
  local: OfflineEntityMeta,
  server: OfflineEntityMeta
): { winner: 'local' | 'server'; record: OfflineEntityMeta } {
  const localVersion = Number(local.version ?? 0)
  const serverVersion = Number(server.version ?? 0)

  if (serverVersion > localVersion && !local._dirty) {
    return { winner: 'server', record: { ...server, _dirty: 0 } }
  }

  const localTs = local.updated_at ? Date.parse(local.updated_at) : 0
  const serverTs = server.updated_at ? Date.parse(server.updated_at) : 0

  if (localTs > serverTs) {
    return { winner: 'local', record: local }
  }
  return { winner: 'server', record: { ...server, _dirty: 0 } }
}

export async function recordConflict(
  userId: string,
  table: string,
  recordId: string,
  localData: Record<string, unknown>,
  serverData: Record<string, unknown>
): Promise<ConflictRecord> {
  const conflict: ConflictRecord = {
    id: `${table}:${recordId}:${Date.now()}`,
    user_id: userId,
    table,
    record_id: recordId,
    local_data: localData,
    server_data: serverData,
    resolved: false,
    created_at: new Date().toISOString(),
  }
  await offlineDb.conflicts.put(conflict)
  return conflict
}

export async function getUnresolvedConflicts(userId: string): Promise<ConflictRecord[]> {
  if (!userId) return []
  return offlineDb.conflicts
    .where('user_id')
    .equals(userId)
    .filter((c) => !c.resolved)
    .toArray()
}
