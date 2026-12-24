import { Capacitor } from '@capacitor/core'
import { supabase } from './supabase'

export type AuthDeepLinkKind = 'login' | 'reset'

/** URL a la que vuelve Supabase después de Google o después del correo de recuperación. */
export function authRedirectUrl(kind: 'oauth' | 'recovery'): string {
  if (Capacitor.isNativePlatform()) {
    return kind === 'oauth'
      ? 'com.inven.easy://auth-callback'
      : 'com.inven.easy://reset-password'
  }
  return kind === 'oauth'
    ? `${window.location.origin}/`
    : `${window.location.origin}/reset-password`
}

/**
 * Procesa el enlace que abre la app después de Google o del correo de recuperación.
 * Devuelve 'login' o 'reset' si la sesión quedó lista, o null si no aplica.
 */
export async function handleAuthDeepLink(url: string): Promise<AuthDeepLinkKind | null> {
  if (!url || !url.startsWith('com.inven.easy://')) return null

  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }

  const kind: AuthDeepLinkKind = parsed.hostname === 'reset-password' ? 'reset' : 'login'

  // El usuario canceló en Google o el enlace trajo un error.
  if (parsed.searchParams.get('error')) return 'login'

  const code = parsed.searchParams.get('code')
  const hash = new URLSearchParams(parsed.hash.replace(/^#/, ''))
  const accessToken = hash.get('access_token')
  const refreshToken = hash.get('refresh_token')

  try {
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code)
      if (error) throw error
    } else if (accessToken && refreshToken) {
      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      })
      if (error) throw error
    } else {
      return null
    }
    return kind
  } catch (err) {
    console.warn('No se pudo completar el enlace de acceso:', err)
    return null
  }
}
