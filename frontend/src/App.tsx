import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { SplashScreen } from '@capacitor/splash-screen'
import { App as CapacitorApp } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { useAuthStore } from './stores/authStore'
import { initOtaKit } from './services/otakit'
import { syncQuotesFromUser } from './services/dailyQuote'
import { supabase } from './services/supabase'
import { initPushNotifications, syncScheduledReminders } from './services/notifications'
import { flushPendingDeletes } from './services/api'
import { setSyncUser } from './services/offline'
import { ensureDefaultCloset } from './services/defaultCloset'
import { warmOfflineCache } from './services/offline/warm-cache'
import { syncOfflineQueue } from './services/offlineSync'
import { updateHomeWidget } from './services/homeWidget'
import { handleAuthDeepLink } from './services/authLinks'

// Layout
import AppLayout from './components/AppLayout'
import BackButtonHandler from './components/BackButtonHandler'
import LaunchSplash from './components/LaunchSplash'
import UpdateBanner from './components/UpdateBanner'

// Pages (lazy-loaded para carga inicial rápida)
import DashboardPage from './pages/DashboardPage'
import AuthPage from './pages/AuthPage'
const ClosetPage = lazy(() => import('./pages/ClosetPage'))
const SubcategoriesPage = lazy(() => import('./pages/SubcategoriesPage'))
const ItemsPage = lazy(() => import('./pages/ItemsPage'))
const RoutinesPage = lazy(() => import('./pages/RoutinesPage'))
const FinancesPage = lazy(() => import('./pages/FinancesPage'))
const HabitsPage = lazy(() => import('./pages/HabitsPage'))
const CalendarPage = lazy(() => import('./pages/CalendarPage'))
const WishlistPage = lazy(() => import('./pages/WishlistPage'))
const GoalsPage = lazy(() => import('./pages/GoalsPage'))
const RecipesPage = lazy(() => import('./pages/RecipesPage'))
const RecipeDetailPage = lazy(() => import('./pages/RecipeDetailPage'))
const RecipeFormPage = lazy(() => import('./pages/RecipeFormPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const TrashPage = lazy(() => import('./pages/TrashPage'))
const QuotesPage = lazy(() => import('./pages/QuotesPage'))
const StatsPage = lazy(() => import('./pages/StatsPage'))
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'))
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'))

// Recibe la vuelta de Google y del enlace de recuperación por correo (Android).
function AuthDeepLinkHandler() {
  const navigate = useNavigate()
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    let active = true
    const process = async (url?: string | null) => {
      if (!url) return
      const kind = await handleAuthDeepLink(url)
      if (!active || !kind) return
      Browser.close().catch(() => {})
      navigate(kind === 'reset' ? '/reset-password' : '/', { replace: true })
    }
    void CapacitorApp.getLaunchUrl().then((res) => process(res?.url))
    const listener = CapacitorApp.addListener('appUrlOpen', (event) => {
      void process(event.url)
    })
    return () => {
      active = false
      void listener.then((handle) => handle.remove())
    }
  }, [navigate])
  return null
}

function App() {
  const initialize = useAuthStore((s) => s.initialize)
  const initialized = useAuthStore((s) => s.initialized)
  const user = useAuthStore((s) => s.user)

  useEffect(() => {
    initialize()
    void initOtaKit()
    if (Capacitor.isNativePlatform()) {
      SplashScreen.hide().catch(() => {})
    }
  }, [initialize])



  // Notificaciones y usuario de sincronización offline
  useEffect(() => {
    void setSyncUser(user?.id ?? null)
    if (!user) return
    const run = async () => {
      await initPushNotifications()
      await syncScheduledReminders()
      await flushPendingDeletes()
      // Cada cuenta recibe sus categorías por defecto la primera vez.
      try {
        await ensureDefaultCloset()
      } catch (err) {
        console.warn('No se pudieron crear las categorías por defecto:', err)
      }
      // Sube los cambios que quedaron pendientes de otra sesión sin conexión.
      try {
        await syncOfflineQueue()
      } catch (err) {
        console.warn('No se pudieron sincronizar los cambios pendientes:', err)
      }
      // Copia local de todas las secciones para poder usarlas sin conexión.
      await warmOfflineCache()
      await updateHomeWidget()
    }
    run()

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void updateHomeWidget()
        if (navigator.onLine !== false) {
          void supabase.auth.refreshSession().catch(() => {})
        }
      }
    }
    syncQuotesFromUser(user)
    if (user && navigator.onLine !== false) {
      void supabase.auth.refreshSession().catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [user])

  const [privacyBlurActive, setPrivacyBlurActive] = useState(false)

  useEffect(() => {
    const updatePrivacyBlur = () => {
      const enabled = localStorage.getItem('inven_privacy_blur') === 'true'
      setPrivacyBlurActive(enabled && document.hidden)
    }
    const onBlur = () => {
      if (localStorage.getItem('inven_privacy_blur') === 'true') {
        setPrivacyBlurActive(true)
      }
    }
    const onFocus = () => setPrivacyBlurActive(false)
    document.addEventListener('visibilitychange', updatePrivacyBlur)
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onFocus)
    return () => {
      document.removeEventListener('visibilitychange', updatePrivacyBlur)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  return (
    <>
      {privacyBlurActive && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-2xl transition-opacity"
        />
      )}
      <LaunchSplash ready={initialized} />
      {initialized && (
        <BrowserRouter>
          <BackButtonHandler />
          <AuthDeepLinkHandler />
          <UpdateBanner />
          <Suspense fallback={null}>
          <Routes>
            {/* Auth (sin layout) */}
            <Route path="/auth" element={!user ? <AuthPage /> : <Navigate to="/" />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route
              path="/onboarding"
              element={user ? <OnboardingPage /> : <Navigate to="/auth" replace />}
            />

            {/* App principal (con layout + tab bar). Sin sesión no se entra. */}
            <Route
              element={
                !user ? (
                  <Navigate to="/auth" replace />
                ) : !user.user_metadata?.onboarding_completed &&
                  localStorage.getItem(`inven_onboarding_done_${user.id}`) !== 'true' &&
                  !user.user_metadata?.display_name &&
                  !(
                    user.user_metadata?.first_name &&
                    user.user_metadata?.last_name &&
                    user.user_metadata?.username &&
                    user.user_metadata?.birth_date &&
                    user.user_metadata?.gender
                  ) ? (
                  <Navigate to="/onboarding" replace />
                ) : (
                  <AppLayout />
                )
              }
            >
              <Route path="/" element={<DashboardPage />} />
              <Route path="/stats" element={<StatsPage />} />

              {/* Flujo Armario */}
              <Route path="/closet" element={<ClosetPage />} />
              <Route path="/closet/:categoryId" element={<SubcategoriesPage />} />
              <Route path="/closet/:categoryId/:subId" element={<ItemsPage />} />

              {/* Rutinas Diarias */}
              <Route path="/routines" element={<RoutinesPage />} />

              {/* Finanzas */}
              <Route path="/finances" element={<FinancesPage />} />

              {/* Hábitos y Calendario */}
              <Route path="/habits" element={<HabitsPage />} />
              <Route path="/calendar" element={<CalendarPage />} />

              {/* Lista de Deseos (Wishlist) */}
              <Route path="/wishlist" element={<WishlistPage />} />

              {/* Recetas */}
              <Route path="/recipes" element={<RecipesPage />} />
              <Route path="/recipes/new" element={<RecipeFormPage />} />
              <Route path="/recipes/:id" element={<RecipeDetailPage />} />
              <Route path="/recipes/:id/edit" element={<RecipeFormPage />} />

              {/* Metas y Control */}
              <Route path="/goals" element={<GoalsPage />} />

              {/* Configuración */}
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/trash" element={<TrashPage />} />
              <Route path="/quotes" element={<QuotesPage />} />
            </Route>
          </Routes>
          </Suspense>
        </BrowserRouter>
      )}
    </>
  )
}

export default App