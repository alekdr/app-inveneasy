/**
 * Identidad local del último usuario con sesión.
 *
 * Sirve para dos cosas en modo sin conexión:
 * 1. Responder "quién soy" sin llamar a la red.
 * 2. Separar la caché de cada cuenta en el mismo teléfono (multiusuario).
 */

const STORAGE_KEY = 'inveneasy:last-user-id'

export function getCachedUserId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function setCachedUserId(userId: string | null): void {
  try {
    if (userId) localStorage.setItem(STORAGE_KEY, userId)
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // sin almacenamiento local: la app sigue funcionando
  }
}

export function clearCachedUserId(): void {
  setCachedUserId(null)
}
