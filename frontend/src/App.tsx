import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import { Capacitor } from '@capacitor/core'
import { SplashScreen } from '@capacitor/splash-screen'
import { useAuthStore } from './stores/authStore'
import { initOtaKit } from './services/otakit'
import { initPushNotifications, syncScheduledReminders } from './services/notifications'
import { flushPendingDeletes } from './services/api'
import { setSyncUser } from './services/offline'
import { ensureDefaultCloset } from './services/defaultCloset'
import { warmOfflineCache } from './services/offline/warm-cache'
import { syncOfflineQueue } from './services/offlineSync'
import { updateHomeWidget, consumeHomeWidgetAction } from './services/homeWidget'

// Layout
import AppLayout from './components/AppLayout'
import BackButtonHandler from './components/BackButtonHandler'
import LaunchSplash from './components/LaunchSplash'
import UpdateBanner from './components/UpdateBanner'

// Pages
import DashboardPage from './pages/DashboardPage'
import AuthPage from './pages/AuthPage'
import ClosetPage from './pages/ClosetPage'
import SubcategoriesPage from './pages/SubcategoriesPage'
import ItemsPage from './pages/ItemsPage'
import RoutinesPage from './pages/RoutinesPage'
import FinancesPage from './pages/FinancesPage'
import HabitsPage from './pages/HabitsPage'
import CalendarPage from './pages/CalendarPage'
import WishlistPage from './pages/WishlistPage'
import GoalsPage from './pages/GoalsPage'
import RecipesPage from './pages/RecipesPage'
import RecipeDetailPage from './pages/RecipeDetailPage'
import RecipeFormPage from './pages/RecipeFormPage'
import SettingsPage from './pages/SettingsPage'
import TrashPage from './pages/TrashPage'
import QuotesPage from './pages/QuotesPage'
import StatsPage from './pages/StatsPage'

// Recibe la acción de los botones Gasto / Ingreso del widget de Android.
function WidgetActionHandler() {
  const navigate = useNavigate()
  useEffect(() => {
    const check = async () => {
      const action = await consumeHomeWidgetAction()
      if (action) {
        navigate('/finances', { state: { create: 'transaction', type: action } })
      }
    }
    void check()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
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
      // Actualiza el widget de Android con el resumen de hoy.
      await updateHomeWidget()
    }
    run()

    const refreshWidget = () => {
      void updateHomeWidget()
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshWidget()
    }
    window.addEventListener('inven_transaction_created', refreshWidget)
    window.addEventListener('inven_widget_refresh', refreshWidget)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('inven_transaction_created', refreshWidget)
      window.removeEventListener('inven_widget_refresh', refreshWidget)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [user])

  return (
    <>
      <LaunchSplash ready={initialized} />
      {initialized && (
        <BrowserRouter>
          <BackButtonHandler />
          <WidgetActionHandler />
          <UpdateBanner />
          <Routes>
            {/* Auth (sin layout) */}
            <Route path="/auth" element={!user ? <AuthPage /> : <Navigate to="/" />} />

            {/* App principal (con layout + tab bar). Sin sesión no se entra. */}
            <Route element={user ? <AppLayout /> : <Navigate to="/auth" replace />}>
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
        </BrowserRouter>
      )}
    </>
  )
}

export default App