import { useState } from 'react'
import { useAuthStore } from '../stores/authStore'
import { useNavigate } from 'react-router-dom'
import {
  IoEyeSharp as Eye,
  IoEyeOffSharp as EyeOff,
} from 'react-icons/io5'
import loginHero from '../assets/login-hero.jpg'

function AuthSwitch({ isLogin, onChange }: { isLogin: boolean; onChange: (login: boolean) => void }) {
  return (
    <div className="flex w-full rounded-full bg-[var(--surface-muted)] p-1">
      <button
        type="button"
        onClick={() => onChange(false)}
        aria-pressed={!isLogin}
        className={`flex-1 rounded-full py-2.5 text-xs font-bold transition ${
          !isLogin
            ? 'bg-[var(--text)] text-[var(--bg-elevated)] shadow-sm'
            : 'text-[var(--text-muted)]'
        }`}
      >
        Crear cuenta
      </button>
      <button
        type="button"
        onClick={() => onChange(true)}
        aria-pressed={isLogin}
        className={`flex-1 rounded-full py-2.5 text-xs font-bold transition ${
          isLogin
            ? 'bg-[var(--text)] text-[var(--bg-elevated)] shadow-sm'
            : 'text-[var(--text-muted)]'
        }`}
      >
        Iniciar sesión
      </button>
    </div>
  )
}

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  const { signIn, signUp, loading } = useAuthStore()
  const navigate = useNavigate()

  const changeMode = (login: boolean) => {
    setIsLogin(login)
    setError('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    try {
      if (isLogin) {
        await signIn(email, password)
      } else {
        if (!displayName.trim()) {
          setError('Escribe tu nombre para continuar.')
          return
        }
        await signUp(email, password, displayName)
      }
      navigate('/')
    } catch (err: any) {
      const msg = err?.message || ''
      if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.toLowerCase().includes('fetch')) {
        setError('No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.')
      } else if (msg.includes('Invalid login credentials')) {
        setError('Correo o contraseña incorrectos.')
      } else if (msg.includes('User already registered')) {
        setError('Este correo ya tiene una cuenta. Prueba a iniciar sesión.')
      } else if (msg.includes('Password should be at least')) {
        setError('La contraseña debe tener al menos 6 caracteres.')
      } else {
        setError(msg || 'No se pudo completar la acción. Inténtalo de nuevo.')
      }
    }
  }

  return (
    <div className="relative flex min-h-dvh items-center justify-center bg-[var(--bg-main)] px-4 py-6">
      <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-72 max-w-2xl rounded-full aurora-fill opacity-15 blur-[100px]" />

      <div className="relative w-full max-w-4xl overflow-hidden rounded-[32px] border border-[var(--line)] bg-[var(--bg-elevated)] shadow-xl md:grid md:min-h-[560px] md:grid-cols-[0.92fr_1.08fr]">

        {/* Panel ilustrado (escritorio) */}
        <div className="hidden flex-col bg-gradient-to-b from-[#cdeaf6] via-[#e8f6fb] to-[#f7fbfd] p-7 md:flex">
          <div className="flex-1 overflow-hidden rounded-3xl">
            <img
              src={loginHero}
              alt=""
              aria-hidden="true"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="pt-6">
            <h1 className="display text-3xl font-bold leading-tight text-[#1b1b20]">
              Bienvenido a
              <br />
              <span className="text-[var(--accent-deep)]">InvenEasy</span>
            </h1>
            <p className="mt-2 text-xs font-medium leading-relaxed text-[#5b5b66]">
              Tu armario, tus finanzas y tus metas en un solo lugar.
            </p>
            <div className="mt-5">
              <AuthSwitch isLogin={isLogin} onChange={changeMode} />
            </div>
          </div>
        </div>

        {/* Encabezado compacto (móvil) */}
        <div className="relative h-28 overflow-hidden md:hidden">
          <img src={loginHero} alt="" aria-hidden="true" className="h-full w-full object-cover object-[50%_35%]" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-4">
            <p className="display text-xl font-bold leading-tight text-white">
              Bienvenido a <span className="text-[#c9b8ff]">InvenEasy</span>
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-white/85">
              Tu armario, tus finanzas y tus metas en un solo lugar.
            </p>
          </div>
        </div>

        {/* Formulario */}
        <div className="flex flex-col justify-center px-6 py-5 md:px-10 md:py-10">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-4 text-center md:mb-6">
              <img
                src="/logo.png"
                alt="InvenEasy"
                className="mx-auto mb-3 h-12 w-12 rounded-[18px] object-contain md:mb-4 md:h-14 md:w-14 md:rounded-[20px]"
              />
              <h2 className="display text-2xl font-bold text-[var(--text)]">
                {isLogin ? 'Inicia sesión.' : 'Crea tu cuenta.'}
              </h2>
              <p className="mx-auto mt-1.5 max-w-[260px] text-xs font-medium leading-relaxed text-[var(--text-muted)]">
                {isLogin
                  ? 'Entra con los datos que usaste al registrarte.'
                  : 'Elige un correo y una contraseña para empezar.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 md:gap-4">
              {!isLogin && (
                <div>
                  <label htmlFor="auth-name" className="text-[11px] font-semibold text-[var(--text-muted)]">
                    Nombre
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Tu nombre"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="mt-1 w-full border-0 border-b border-[var(--line-strong)] bg-transparent px-0 py-2.5 text-sm font-medium text-[var(--text)] outline-none transition placeholder:text-[var(--text-muted)]/70 focus:border-[var(--accent)]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="text-[11px] font-semibold text-[var(--text-muted)]">
                  Correo
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="correo@ejemplo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="mt-1 w-full border-0 border-b border-[var(--line-strong)] bg-transparent px-0 py-2.5 text-sm font-medium text-[var(--text)] outline-none transition placeholder:text-[var(--text-muted)]/70 focus:border-[var(--accent)]"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="text-[11px] font-semibold text-[var(--text-muted)]">
                  Contraseña
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                    placeholder={isLogin ? 'Tu contraseña' : 'Mínimo 6 caracteres'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    className="mt-1 w-full border-0 border-b border-[var(--line-strong)] bg-transparent py-2.5 pr-10 text-sm font-medium text-[var(--text)] outline-none transition placeholder:text-[var(--text-muted)]/70 focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="pressable absolute right-0 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[var(--text-muted)]"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <p role="alert" className="rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3 py-2 text-xs font-semibold text-[var(--danger)]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="pressable mt-1 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-deep)] py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[var(--accent)] active:scale-[0.99] disabled:opacity-70"
              >
                {loading ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                ) : isLogin ? (
                  'Entrar'
                ) : (
                  'Crear cuenta'
                )}
              </button>
            </form>

            <div className="mt-5 md:hidden">
              <AuthSwitch isLogin={isLogin} onChange={changeMode} />
            </div>

            <p className="mt-4 text-center text-xs text-[var(--text-muted)]">
              {isLogin ? '¿Aún no tienes cuenta?' : '¿Ya tienes una cuenta?'}{' '}
              <button
                type="button"
                onClick={() => changeMode(!isLogin)}
                className="font-bold text-[var(--accent-deep)] hover:underline"
              >
                {isLogin ? 'Regístrate' : 'Inicia sesión'}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
