import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { Outlet } from 'react-router-dom'
import {
  IoGridOutline,
  IoShirtOutline,
  IoCheckboxOutline,
  IoWalletOutline,
  IoFlameOutline,
  IoCalendarOutline,
  IoHeartOutline,
  IoFlagOutline,
  IoLogOutOutline,
  IoPersonOutline,
  IoSearchOutline,
  IoRestaurantOutline,
  IoStatsChartOutline,
} from 'react-icons/io5'
import BottomTabBar from './BottomTabBar'
import SpotlightSearch from './SpotlightSearch'
import ConfirmModal from './ConfirmModal'
import OtaUpdateModal from './OtaUpdateModal'
import SyncStatusBadge from './SyncStatusBadge'
import { confirmDialog } from '../stores/confirmStore'
import { getPendingCount } from '../services/offline'
import { useAuthStore } from '../stores/authStore'
import { Toaster, toast } from 'sonner'
import { motion } from 'motion/react'
import { useState, useEffect } from 'react'

const navItems = [
  { path: '/', label: 'Inicio', icon: <IoGridOutline size={18} /> },
  { path: '/stats', label: 'Estadísticas', icon: <IoStatsChartOutline size={18} /> },
  { path: '/closet', label: 'Armario', icon: <IoShirtOutline size={18} /> },
  { path: '/routines', label: 'Rutinas', icon: <IoCheckboxOutline size={18} /> },
  { path: '/finances', label: 'Finanzas', icon: <IoWalletOutline size={18} /> },
  { path: '/habits', label: 'Hábitos', icon: <IoFlameOutline size={18} /> },
  { path: '/calendar', label: 'Calendario', icon: <IoCalendarOutline size={18} /> },
  { path: '/goals', label: 'Metas', icon: <IoFlagOutline size={18} /> },
  { path: '/wishlist', label: 'Deseos', icon: <IoHeartOutline size={18} /> },
  { path: '/recipes', label: 'Recetas', icon: <IoRestaurantOutline size={18} /> },
  { path: '/settings', label: 'Perfil', icon: <IoPersonOutline size={18} /> },
]

export default function AppLayout() {
  const { user, signOut } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [isSpotlightOpen, setIsSpotlightOpen] = useState(false)
  const initials = (user?.user_metadata?.display_name || user?.email || 'U').charAt(0).toUpperCase()
  const avatarUrl = (user?.user_metadata?.avatar_url as string | undefined) || ''

  // Atajo de teclado (Cmd+K / Ctrl+K) y evento personalizado
  useEffect(() => {
    const handleOpen = () => setIsSpotlightOpen(true)
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setIsSpotlightOpen((prev) => !prev)
      }
    }
    window.addEventListener('inven_open_spotlight', handleOpen)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('inven_open_spotlight', handleOpen)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const handleSignOut = async () => {
    const pendingCount = user?.id ? await getPendingCount(user.id) : 0
    const ok = await confirmDialog({
      title: 'Cerrar sesión',
      message:
        pendingCount > 0
          ? `Tienes ${pendingCount} cambio${pendingCount === 1 ? '' : 's'} pendiente${pendingCount === 1 ? '' : 's'} sin sincronizar. Si cierras sesión ahora podrían no subirse hasta que vuelvas a entrar.`
          : '¿Cerramos la sesión? Tus datos siguen guardados en este dispositivo.',
      confirmText: 'Cerrar sesión',
      danger: true,
    })
    if (!ok) return
    await signOut()
    toast.success('Sesión finalizada')
    navigate('/auth')
  }

  return (
    <div className="app-background flex min-h-dvh w-full max-w-full overflow-x-hidden text-[var(--text)] transition-colors">
      <Toaster
        position="bottom-center"
        offset={{ bottom: 108 }}
        mobileOffset={{ bottom: 108 }}
        richColors
        theme={localStorage.getItem('inven_theme') !== 'light' ? 'dark' : 'light'}
        toastOptions={{
          style: {
            borderRadius: '20px',
            border: '1px solid var(--line-strong)',
            background: 'var(--bg-elevated)',
            color: 'var(--text)',
            boxShadow: '0 20px 45px -15px rgba(0, 0, 0, 0.55)',
            backdropFilter: 'blur(16px)',
            padding: '12px 16px',
            fontSize: '13px',
            fontWeight: 600,
          },
        }}
      />

      <a href="#main-content" className="skip-link">Saltar al contenido</a>

      {/* ============================ SIDEBAR (desktop) ============================ */}
      <aside className="relative z-20 hidden md:flex md:w-64 lg:w-72 flex-col justify-between border-r border-[var(--line)] bg-[var(--surface)] p-5 backdrop-blur-2xl sticky top-0 h-dvh">
        <div className="flex flex-col gap-8">
          <div className="flex items-center gap-3 px-1">
            <div className="aurora-icon h-9 w-9 rounded-[14px] text-sm font-black tracking-tight">i</div>
            <div className="min-w-0 flex-1">
              <h1 className="display truncate text-base font-bold text-[var(--text)]">InvenEasy</h1>
              <p className="eyebrow mt-0.5">Personal vault</p>
            </div>
            <button
              onClick={() => setIsSpotlightOpen(true)}
              className="pressable rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-2 text-[var(--text-muted)] hover:text-[var(--text)]"
              aria-label="Buscar en InvenEasy (Ctrl+K)"
              title="Buscar (⌘K / Ctrl+K)"
            >
              <IoSearchOutline size={16} />
            </button>
          </div>

          <nav className="flex flex-col gap-1" aria-label="Navegación lateral">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={`pressable relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                    isActive ? 'text-[var(--text)]' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="active-pill-desktop"
                      transition={{ type: 'spring', bounce: 0.16, duration: 0.45 }}
                      className="absolute inset-0 -z-10 rounded-2xl border border-[rgba(108,76,224,0.18)] bg-[var(--accent-soft)]"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-3">
                    <span className={isActive ? 'text-[var(--accent)]' : ''}>{item.icon}</span>
                    {item.label}
                  </span>
                  {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />}
                </NavLink>
              )
            })}
          </nav>
        </div>

        <div className="rounded-[22px] border border-[var(--line)] bg-[var(--surface-muted)] p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt=""
                  className="h-9 w-9 shrink-0 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full aurora-fill text-xs font-black text-white">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[var(--text)]">
                  {user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'Invitado'}
                </p>
                <p className="truncate text-[10px] text-[var(--text-muted)]">{user?.email || 'Sin sesión'}</p>
              </div>
            </div>
            <button
              onClick={handleSignOut}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="pressable rounded-xl p-2 text-[var(--text-muted)] hover:text-[var(--danger)]"
            >
              <IoLogOutOutline size={18} />
            </button>
          </div>
        </div>
      </aside>

      {/* ============================ CONTENEDOR PRINCIPAL ============================ */}
      <div className="relative z-10 flex flex-1 flex-col min-w-0">
        <div
          className="pointer-events-none fixed top-0 left-0 right-0 z-40 flex justify-end bg-gradient-to-b from-[var(--bg-main)] via-[var(--bg-main)]/85 to-transparent px-4 pb-4 backdrop-blur-xl md:left-64 lg:left-72 md:px-8 lg:px-12"
          style={{ paddingTop: 'max(var(--sat), 28px)' }}
        >
          <div className="pointer-events-auto max-w-6xl w-full mx-auto flex justify-end">
            {!location.pathname.startsWith('/social') && <SyncStatusBadge />}
          </div>
        </div>
        <main
          id="main-content"
          tabIndex={-1}
          className="pb-safe-tabbar flex-1 px-4 pb-3 md:px-8 md:pb-5 lg:px-12 max-w-6xl w-full mx-auto min-w-0"
          style={{ paddingTop: 'calc(max(var(--sat), 28px) + 2.75rem)' }}
        >
          <Outlet />
        </main>

        {!location.pathname.startsWith('/social') && (
          <div className="md:hidden"><BottomTabBar /></div>
        )}
      </div>

      <SpotlightSearch isOpen={isSpotlightOpen} onClose={() => setIsSpotlightOpen(false)} />
      <ConfirmModal />
      <OtaUpdateModal />
    </div>
  )
}
