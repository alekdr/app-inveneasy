import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IoSearchOutline,
  IoHomeSharp,
  IoCompassOutline,
  IoPeopleOutline,
  IoChatbubbleEllipsesOutline,
  IoAddCircleOutline,
  IoNotificationsOutline,
  IoMenuOutline,
} from 'react-icons/io5'

type SocialTab = 'explore' | 'friends' | 'messages' | 'create' | 'notifications' | 'menu'

const SOCIAL_TABS: { key: SocialTab; label: string; icon: React.ReactNode }[] = [
  { key: 'explore', label: 'Explorar', icon: <IoCompassOutline size={22} /> },
  { key: 'friends', label: 'Amigos', icon: <IoPeopleOutline size={22} /> },
  { key: 'messages', label: 'Mensajes', icon: <IoChatbubbleEllipsesOutline size={22} /> },
  { key: 'create', label: 'Crear', icon: <IoAddCircleOutline size={22} /> },
  { key: 'notifications', label: 'Alertas', icon: <IoNotificationsOutline size={22} /> },
  { key: 'menu', label: 'Menú', icon: <IoMenuOutline size={22} /> },
]

export default function SocialPage() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<SocialTab>('explore')

  const currentTab = SOCIAL_TABS.find((t) => t.key === activeTab)

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col bg-[var(--bg-main)]">
      {/* Barra superior fija y centrada estilo Facebook */}
      <header className="fixed top-0 left-0 right-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto w-full max-w-xl px-4 pt-3 pb-0">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            InvenSocial
          </h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('explore')}
              aria-label="Buscar en InvenSocial"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-700 transition hover:bg-slate-200 active:scale-95 dark:bg-slate-800 dark:text-slate-200"
            >
              <IoSearchOutline size={18} />
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="Volver al Dashboard"
              title="Volver al inicio"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-600 text-white shadow-xs transition hover:bg-violet-700 active:scale-95"
            >
              <IoHomeSharp size={18} />
            </button>
          </div>
        </div>

        {/* Navegación superior de InvenSocial */}
        <nav className="mx-auto mt-3 flex max-w-md items-center justify-around">
          {SOCIAL_TABS.map((tab) => {
            const active = activeTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                aria-label={tab.label}
                className={`flex flex-1 flex-col items-center gap-0.5 border-b-2 pb-2 transition ${
                  active
                    ? 'border-violet-600 text-violet-600 dark:border-violet-400 dark:text-violet-400'
                    : 'border-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
              >
                {tab.icon}
              </button>
            )
          })}
        </nav>
        </div>
      </header>

      {/* Contenido desplazable debajo del menú estático */}
      <main className="flex flex-1 flex-col items-center justify-center px-6 pt-28 pb-12 text-center">
        <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-3xl bg-violet-100 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300">
          {currentTab?.icon}
        </div>
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
          {currentTab?.label}
        </h2>
        <span className="mt-2 rounded-full bg-violet-100 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">
          Muy pronto
        </span>
        <p className="mt-3 max-w-xs text-xs font-medium text-slate-500 dark:text-slate-400">
          Estamos construyendo <strong>InvenSocial</strong>. Muy pronto podrás usar esta sección y volver cuando quieras al inicio tocando la casa arriba.
        </p>
      </main>
    </div>
  )
}
