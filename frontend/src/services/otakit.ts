import { Capacitor } from '@capacitor/core'
import {
  OtaKit,
  type BundleInfo,
  type LatestVersion,
  type UpdateFailedEvent,
} from '@otakit/capacitor-updater'
import { notifyUpdateReady } from './notifications'

export type OtaUpdateStatus =
  | 'idle'
  | 'checking'
  | 'no_update'
  | 'available'
  | 'downloading'
  | 'ready'
  | 'applying'
  | 'restarting'
  | 'applied'
  | 'download_error'
  | 'apply_error'
  | 'rollback'

export interface OtaUpdateSnapshot {
  status: OtaUpdateStatus
  currentVersion: string | null
  stagedBundle: BundleInfo | null
  availableVersion: LatestVersion | null
  errorMessage: string | null
  dismissedForSession: boolean
}

type OtaListener = (snapshot: OtaUpdateSnapshot) => void

let initialized = false
let readyNotified = false
let activeDownloadVersion: string | null = null

let state: OtaUpdateSnapshot = {
  status: 'idle',
  currentVersion: null,
  stagedBundle: null,
  availableVersion: null,
  errorMessage: null,
  dismissedForSession: false,
}

const listeners = new Set<OtaListener>()

function emit() {
  const copy = { ...state }
  listeners.forEach((cb) => {
    try {
      cb(copy)
    } catch {
      // ignore
    }
  })
}

function setState(patch: Partial<OtaUpdateSnapshot>) {
  state = { ...state, ...patch }
  emit()
}

export function getOtaSnapshot(): OtaUpdateSnapshot {
  return { ...state }
}

export function subscribeOtaStatus(listener: OtaListener): () => void {
  listeners.add(listener)
  listener(getOtaSnapshot())
  return () => listeners.delete(listener)
}

export function dismissUpdateForSession(): void {
  setState({ dismissedForSession: true })
}

export async function checkAndDownloadUpdate(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  if (state.status === 'checking' || state.status === 'downloading' || state.status === 'applying') {
    return
  }

  setState({ status: 'checking', errorMessage: null })
  try {
    const checkRes = await OtaKit.check()
    if (checkRes.kind === 'no_update') {
      setState({ status: 'no_update', availableVersion: null })
      return
    }

    if (checkRes.kind === 'already_staged') {
      const currentState = await OtaKit.getState()
      setState({
        status: 'ready',
        stagedBundle: currentState.staged,
        availableVersion: checkRes.latest,
      })
      void notifyUpdateReady(checkRes.latest.version)
      return
    }

    const latest = checkRes.latest
    if (activeDownloadVersion === latest.version) return
    activeDownloadVersion = latest.version

    setState({ status: 'downloading', availableVersion: latest })
    const dlRes = await OtaKit.download()
    activeDownloadVersion = null

    if (dlRes.kind === 'staged') {
      setState({
        status: 'ready',
        stagedBundle: dlRes.bundle,
        dismissedForSession: false,
      })
      void notifyUpdateReady(dlRes.bundle.version)
    } else {
      setState({ status: 'no_update' })
    }
  } catch (err) {
    activeDownloadVersion = null
    setState({
      status: 'download_error',
      errorMessage: err instanceof Error ? err.message : 'Error al comprobar actualizaciones',
    })
  }
}

export async function applyStagedUpdate(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  setState({ status: 'applying', errorMessage: null })
  try {
    setState({ status: 'restarting' })
    await OtaKit.apply()
  } catch (err) {
    setState({
      status: 'apply_error',
      errorMessage: err instanceof Error ? err.message : 'No se pudo aplicar la actualización',
    })
  }
}

export async function setOtaChannel(channel: 'production' | 'beta' | null): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  await OtaKit.setChannel({ channel })
}

export async function getOtaChannel(): Promise<string> {
  if (!Capacitor.isNativePlatform()) return 'production'
  const info = await OtaKit.getChannel()
  return info.channel ?? 'production'
}

/**
 * Inicializa OtaKit:
 * 1. Adjunta listeners reales de ciclo de vida.
 * 2. Confirma el arranque exitoso con `notifyAppReady()` una sola vez.
 * 3. Reconcilia estado staged o rollbacks previos.
 * 4. Comprueba y descarga actualizaciones en segundo plano sin interrumpir al usuario.
 */
export async function initOtaKit(): Promise<void> {
  if (!Capacitor.isNativePlatform() || initialized) return
  initialized = true

  try {
    await OtaKit.addListener('updateAvailable', (latest: LatestVersion) => {
      setState({ status: 'available', availableVersion: latest })
    })

    await OtaKit.addListener('updateStaged', ({ bundle }) => {
      setState({
        status: 'ready',
        stagedBundle: bundle,
        dismissedForSession: false,
      })
      void notifyUpdateReady(bundle.version)
    })

    await OtaKit.addListener('updateApplied', ({ bundle }) => {
      setState({
        status: 'applied',
        currentVersion: bundle.version,
        stagedBundle: null,
      })
    })

    await OtaKit.addListener('downloadFailed', (ev: UpdateFailedEvent) => {
      activeDownloadVersion = null
      setState({
        status: 'download_error',
        errorMessage: ev.reason,
      })
    })

    await OtaKit.addListener('rollback', (ev: UpdateFailedEvent) => {
      setState({
        status: 'rollback',
        errorMessage: `Se revirtió la versión ${ev.version}: ${ev.reason}`,
      })
    })

    if (!readyNotified) {
      readyNotified = true
      await OtaKit.notifyAppReady()
    }

    const [currentState, lastFailure] = await Promise.all([
      OtaKit.getState(),
      OtaKit.getLastFailure(),
    ])

    setState({
      currentVersion: currentState.current?.version ?? null,
      stagedBundle: currentState.staged,
      status: currentState.staged ? 'ready' : lastFailure ? 'rollback' : 'idle',
      errorMessage: lastFailure ? `Reversión previa (${lastFailure.version})` : null,
    })

    if (!currentState.staged) {
      void checkAndDownloadUpdate()
    }
  } catch (err) {
    console.warn('⚠️ [OtaKit] Error inicializando OtaKit:', err)
  }
}
