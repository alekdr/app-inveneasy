import { useState } from 'react'
import { useAuthStore } from '../stores/authStore'
import { useNavigate } from 'react-router-dom'
import {
  IoEyeSharp as Eye,
  IoEyeOffSharp as EyeOff,
  IoLogInSharp as LogIn,
  IoPersonAddSharp as UserPlus,
  IoSparklesOutline,
} from 'react-icons/io5'

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  const { signIn, signUp, loading } = useAuthStore()
  const navigate = useNavigate()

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
    <div className="relative flex min-h-[82dvh] flex-col items-center justify-center px-4 py-8">
      <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-64 max-w-md rounded-full aurora-fill opacity-20 blur-[90px]" />

      <div className="relative w-full max-w-sm">
        <div className="mb-7 text-center">
          <div className="aurora-icon mx-auto mb-4 h-14 w-14 rounded-[20px] text-xl font-black">i</div>
          <h1 className="display text-3xl font-bold text-[var(--text)]">InvenEasy</h1>
          <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Orden y crecimiento personal</p>
        </div>

        <div className="glass-card p-6 md:p-7">
          <div className="mb-5 flex items-center gap-2">
            <IoSparklesOutline size={16} className="text-[var(--accent)]" />
            <h2 className="display text-lg font-bold text-[var(--text)]">
              {isLogin ? 'Iniciar sesión' : 'Crear cuenta'}
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            {!isLogin && (
              <div>
                <label htmlFor="auth-name" className="eyebrow mb-1.5 block">Tu nombre</label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Tu nombre"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="field"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="eyebrow mb-1.5 block">Correo</label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="correo@ejemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="field"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="eyebrow mb-1.5 block">Contraseña</label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  placeholder="Contraseña (mín. 6 caracteres)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  className="field pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="pressable absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[var(--text-muted)]"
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

            <button type="submit" disabled={loading} className="pressable btn-primary mt-1 w-full py-3.5 text-sm">
              {loading ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : isLogin ? (
                <><LogIn size={17} /> Entrar</>
              ) : (
                <><UserPlus size={17} /> Crear cuenta</>
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[var(--text-muted)]">
            {isLogin ? '¿Aún no tienes cuenta?' : '¿Ya tienes una cuenta?'}{' '}
            <button
              type="button"
              onClick={() => { setIsLogin((v) => !v); setError('') }}
              className="font-bold text-[var(--accent)] hover:underline"
            >
              {isLogin ? 'Regístrate' : 'Inicia sesión'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
