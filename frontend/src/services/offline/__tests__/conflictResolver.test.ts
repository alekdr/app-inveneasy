import { describe, it, expect, vi } from 'vitest'
import { resolveLastWriteWins } from '../conflict-resolver'

vi.mock('../database', () => ({
  offlineDb: {
    sync_queue: {
      where: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      get: vi.fn(),
    },
    conflicts: {
      put: vi.fn(),
      where: vi.fn(),
    },
  },
}))

describe('conflict-resolver', () => {
  it('prefiere el servidor si tiene mayor versión y no hay cambios locales sucios', () => {
    const res = resolveLastWriteWins(
      { id: '1', version: 1, updated_at: '2026-12-01T10:00:00Z', _dirty: 0 },
      { id: '1', version: 2, updated_at: '2026-12-01T10:05:00Z' }
    )
    expect(res.winner).toBe('server')
    expect(res.record.version).toBe(2)
  })

  it('conserva el cambio local si su updated_at es más reciente', () => {
    const res = resolveLastWriteWins(
      { id: '1', version: 2, updated_at: '2026-12-01T12:00:00Z', _dirty: 1 },
      { id: '1', version: 2, updated_at: '2026-12-01T11:00:00Z' }
    )
    expect(res.winner).toBe('local')
  })

  it('prefiere el servidor si su updated_at es más reciente', () => {
    const res = resolveLastWriteWins(
      { id: '1', version: 1, updated_at: '2026-12-01T09:00:00Z', _dirty: 1 },
      { id: '1', version: 1, updated_at: '2026-12-01T10:00:00Z' }
    )
    expect(res.winner).toBe('server')
    expect(res.record._dirty).toBe(0)
  })
})
