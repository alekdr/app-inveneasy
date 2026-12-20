import { create } from 'zustand'
import { supabase } from '../services/supabase'
import { clearQueryCache } from '../services/offline/query-cache'
import {
  clearCachedUserId,
  getCachedUserId,
  setCachedUserId,
} from '../services/offline/user-scope'
import type { User, Session } from '@supabase/supabase-js'
import type { UserProfile } from '../types'

interface AuthState {
  user: User | null
  session: Session | null
  profile: UserProfile | null
  loading: boolean
  initialized: boolean

  // Actions
  initialize: () => Promise<void>
  signUp: (email: string, password: string, displayName: string) => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  session: null,
  profile: null,
  loading: false,
  initialized: false,

  initialize: async () => {
    const cachedId = getCachedUserId()
    try {
      // Si la red no responde, no se espera más de 3 segundos para abrir la app.
      const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000))
      const result = await Promise.race([
        supabase.auth.getSession().catch(() => null),
        timeout,
      ])
      const session = result?.data?.session ?? null

      if (session?.user) {
        setCachedUserId(session.user.id)
        set({ user: session.user, session, initialized: true })
      } else if (cachedId) {
        // Sin conexión (o token sin renovar) se entra con la última cuenta recordada.
        set({ user: { id: cachedId } as User, session: null, initialized: true })
      } else {
        set({ initialized: true })
      }

      // Listener para cambios de auth (login, logout, token refresh)
      supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT') {
          clearCachedUserId()
          set({ user: null, session: null, profile: null })
          return
        }
        if (session?.user) {
          setCachedUserId(session.user.id)
          set({ user: session.user, session })
          return
        }
        // Sin sesión de red pero con cuenta recordada: se mantiene la sesión local.
        const remembered = getCachedUserId()
        if (remembered) {
          set({ user: { id: remembered } as User, session: null })
        } else {
          set({ user: null, session: null })
        }
      })
    } catch (error) {
      console.error('Error inicializando auth:', error)
      // Sin conexión: se entra con la última cuenta recordada.
      const remembered = getCachedUserId()
      set({
        user: remembered ? ({ id: remembered } as User) : null,
        initialized: true,
      })
    }
  },

  signUp: async (email, password, displayName) => {
    set({ loading: true })
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName },
        },
      })
      if (error) throw error
      if (data.user) setCachedUserId(data.user.id)
      set({ user: data.user, session: data.session })
    } finally {
      set({ loading: false })
    }
  },

  signIn: async (email, password) => {
    set({ loading: true })
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (error) throw error
      if (data.user) setCachedUserId(data.user.id)
      set({ user: data.user, session: data.session })
    } finally {
      set({ loading: false })
    }
  },

  signOut: async () => {
    try {
      await supabase.auth.signOut()
    } catch {
      // Sin conexión el cierre local sigue adelante.
    }
    // Borra las lecturas guardadas para que otro usuario no vea datos ajenos.
    try {
      await clearQueryCache()
    } catch {
      // ignore
    }
    clearCachedUserId()
    set({ user: null, session: null, profile: null })
  },
}))
