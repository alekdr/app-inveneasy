import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { useAuthStore } from './stores/authStore'
import { initCapgo } from './services/capgo'
import { initPushNotifications, syncScheduledReminders } from './services/notifications'

// Layout
import AppLayout from './components/AppLayout'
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

function App() {
  const initialize = useAuthStore((s) => s.initialize)
  const initialized = useAuthStore((s) => s.initialized)
  const user = useAuthStore((s) => s.user)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    initialize()
    initCapgo()
  }, [initialize])

  // Notificaciones: registrar push y reprogramar recordatorios al iniciar sesión
  useEffect(() => {
    if (!user) return
    const run = async () => {
      await initPushNotifications()
      await syncScheduledReminders()
    }
    run()
  }, [user])

  if (!initialized) {
    // Pantalla de inicio con animación de entrada del logo y nombre
    return (
      <div
        role="status"
        aria-live="polite"
        className="app-background relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-[var(--bg-main)]"
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 30% -20%, rgba(108, 76, 224, 0.16), transparent 55%),' +
              'radial-gradient(ellipse at 70% 85%, rgba(130, 101, 239, 0.12), transparent 55%)',
          }}
        />

        <div className="relative z-10 flex max-w-md flex-col items-center gap-4 px-4">
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.84, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={
              reduceMotion
                ? { duration: 0.15 }
                : { duration: 0.55, ease: [0.23, 1, 0.32, 1] }
            }
          >
            <img
              src="/logo.png"
              alt="InvenEasy"
              className="h-24 w-24 object-contain drop-shadow-sm md:h-28 md:w-28"
            />
          </motion.div>

          <motion.div
            className="text-center"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              reduceMotion
                ? { duration: 0.15 }
                : { delay: 0.12, duration: 0.45, ease: [0.23, 1, 0.32, 1] }
            }
          >
            <p className="display text-xl font-bold text-[var(--text)] md:text-2xl">
              InvenEasy
            </p>
            <p className="mt-1 text-xs font-medium text-[var(--text-muted)] md:text-sm">
              Tu organizador personal
            </p>
          </motion.div>
        </div>
      </div>
    )
  }

  // Ya está inicializada, renderizar la aplicación normal
  return (
    <BrowserRouter>
      <UpdateBanner />
      <Routes>
        {/* Auth (sin layout) */}
        <Route path="/auth" element={!user ? <AuthPage /> : <Navigate to="/" />} />

        {/* App principal (con layout + tab bar) */}
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          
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
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App