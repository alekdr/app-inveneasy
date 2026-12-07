type NetworkListener = (online: boolean) => void
type ResumeListener = () => void

let currentOnline = typeof navigator !== 'undefined' ? navigator.onLine : true
const networkListeners = new Set<NetworkListener>()
const resumeListeners = new Set<ResumeListener>()
let initialized = false

function notifyNetwork(online: boolean) {
  if (currentOnline === online) return
  currentOnline = online
  networkListeners.forEach((cb) => {
    try {
      cb(online)
    } catch {
      // ignore listener errors
    }
  })
}

function notifyResume() {
  resumeListeners.forEach((cb) => {
    try {
      cb()
    } catch {
      // ignore listener errors
    }
  })
}

export function getOnlineStatus(): boolean {
  return currentOnline
}

export function subscribeNetworkStatus(listener: NetworkListener): () => void {
  networkListeners.add(listener)
  return () => networkListeners.delete(listener)
}

export function subscribeAppResume(listener: ResumeListener): () => void {
  resumeListeners.add(listener)
  return () => resumeListeners.delete(listener)
}

/**
 * Inicializa detección de red compatible con Web y Capacitor (Android/iOS).
 * Escucha eventos `online`/`offline`, `visibilitychange` y `focus`.
 */
export function initNetworkMonitor(): void {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  currentOnline = typeof navigator !== 'undefined' ? navigator.onLine : true

  window.addEventListener('online', () => notifyNetwork(true))
  window.addEventListener('offline', () => notifyNetwork(false))

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      notifyNetwork(typeof navigator !== 'undefined' ? navigator.onLine : true)
      notifyResume()
    }
  })

  window.addEventListener('focus', () => {
    notifyNetwork(typeof navigator !== 'undefined' ? navigator.onLine : true)
  })
}
