import { useState } from 'react'
import { useAuthStore } from '../stores/authStore'
import { useNavigate } from 'react-router-dom'
import {
  IoEyeSharp as Eye,
  IoEyeOffSharp as EyeOff,
} from 'react-icons/io5'
import { FcGoogle } from 'react-icons/fc'
import { Capacitor } from '@capacitor/core'
import { Browser } from '@capacitor/browser'
import { supabase } from '../services/supabase'
import { authRedirectUrl } from '../services/authLinks'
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

function authErrorMessage(err: any, fallback: string): string {
  const msg: string = err?.message || ''
  const lower = msg.toLowerCase()
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('fetch')) {
    return 'No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.'
  }
  if (msg.includes('Invalid login credentials')) return 'Correo o contraseña incorrectos.'
  if (msg.includes('User already registered')) return 'Este correo ya tiene una cuenta. Prueba a iniciar sesión.'
  if (msg.includes('Password should be at least')) return 'La contraseña debe tener al menos 6 caracteres.'
  if (lower.includes('signups not allowed')) return 'No hay una cuenta con ese número. Regístrate primero.'
  if (lower.includes('invalid phone') || lower.includes('phone number')) {
    return 'Número inválido. Escribe el código de país, por ejemplo +57 300 123 4567.'
  }
  if (lower.includes('provider') || lower.includes('sms')) {
    return 'El acceso por SMS no está disponible en este momento.'
  }
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return 'Demasiados intentos. Espera un momento e inténtalo de nuevo.'
  }
  if (lower.includes('expired') || lower.includes('invalid otp') || lower.includes('invalid token')) {
    return 'Código incorrecto o vencido.'
  }
  return msg || fallback
}

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  // Google
  const [googleLoading, setGoogleLoading] = useState(false)

  // Recuperar contraseña
  const [forgot, setForgot] = useState(false)
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotLoading, setForgotLoading] = useState(false)

  const { signIn, signUp, loading } = useAuthStore()
  const navigate = useNavigate()

  const resetMessages = () => {
    setError('')
    setInfo('')
  }

  const changeMode = (login: boolean) => {
    setIsLogin(login)
    setForgot(false)
    resetMessages()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    resetMessages()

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
      setError(authErrorMessage(err, 'No se pudo completar la acción. Inténtalo de nuevo.'))
    }
  }

  // ===== TELÉFONO (SMS) =====
  // ===== GOOGLE =====
  const handleGoogle = async () => {
    resetMessages()
    setGoogleLoading(true)
    try {
      const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: authRedirectUrl('oauth'),
          skipBrowserRedirect: Capacitor.isNativePlatform(),
        },
      })
      if (oauthError) throw oauthError
      if (Capacitor.isNativePlatform() && data?.url) {
        await Browser.open({ url: data.url })
      }
    } catch (err: any) {
      setError(authErrorMessage(err, 'No se pudo iniciar sesión con Google'))
    } finally {
      setGoogleLoading(false)
    }
  }

  // ===== RECUPERAR CONTRASEÑA =====
  const openForgot = () => {
    setForgot(true)
    setForgotEmail(email)
    resetMessages()
  }

  const handleSendRecoveryEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    resetMessages()
    if (!forgotEmail.trim()) {
      setError('Escribe tu correo.')
      return
    }
    setForgotLoading(true)
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        forgotEmail.trim(),
        { redirectTo: authRedirectUrl('recovery') }
      )
      if (resetError) throw resetError
      setInfo('Si el correo tiene una cuenta, te llegará un enlace para crear una nueva contraseña.')
    } catch (err: any) {
      setError(authErrorMessage(err, 'No se pudo enviar el correo'))
    } finally {
      setForgotLoading(false)
    }
  }

  const inputClass =
    'mt-1 w-full border-0 border-b border-[var(--line-strong)] bg-transparent px-0 py-2.5 text-sm font-medium text-[var(--text)] outline-none transition placeholder:text-[var(--text-muted)]/70 focus:border-[var(--accent)]'
  const labelClass = 'text-[11px] font-semibold text-[var(--text-muted)]'
  const primaryButtonClass =
    'pressable mt-1 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-deep)] py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[var(--accent)] active:scale-[0.99] disabled:opacity-70'

  const heading = forgot
    ? 'Recupera tu cuenta.'
    : isLogin
      ? 'Inicia sesión.'
      : 'Crea tu cuenta.'
  const subtitle = forgot
    ? 'Te enviamos un enlace al correo para crear una contraseña nueva.'
    : isLogin
      ? 'Entra con los datos que usaste al registrarte.'
      : 'Usa tu correo o tu cuenta de Google para empezar.'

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
              <h2 className="display text-2xl font-bold text-[var(--text)]">{heading}</h2>
              <p className="mx-auto mt-1.5 max-w-[270px] text-xs font-medium leading-relaxed text-[var(--text-muted)]">
                {subtitle}
              </p>
            </div>

            {forgot ? (
              <div className="flex flex-col gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setForgot(false)
                    resetMessages()
                  }}
                  className="self-start text-[11px] font-bold text-[var(--accent-deep)] hover:underline"
                >
                  ← Volver a iniciar sesión
                </button>

                <form onSubmit={handleSendRecoveryEmail} className="flex flex-col gap-3.5">
                  <div>
                    <label htmlFor="forgot-email" className={labelClass}>Correo</label>
                    <input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      placeholder="correo@ejemplo.com"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <button type="submit" disabled={forgotLoading} className={primaryButtonClass}>
                    {forgotLoading ? (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    ) : (
                      'Enviar enlace a mi correo'
                    )}
                  </button>
                </form>

                {error && (
                  <p role="alert" className="rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3 py-2 text-xs font-semibold text-[var(--danger)]">
                    {error}
                  </p>
                )}
                {info && (
                  <p role="status" className="rounded-2xl border border-emerald-300/50 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 dark:border-emerald-700/40 dark:bg-emerald-950/30 dark:text-emerald-300">
                    {info}
                  </p>
                )}
              </div>
            ) : (
              <>
                <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 md:gap-4">
                    {!isLogin && (
                      <div>
                        <label htmlFor="auth-name" className={labelClass}>Nombre</label>
                        <input
                          id="auth-name"
                          type="text"
                          autoComplete="name"
                          placeholder="Tu nombre"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    )}

                    <div>
                      <label htmlFor="auth-email" className={labelClass}>Correo</label>
                      <input
                        id="auth-email"
                        type="email"
                        autoComplete="email"
                        inputMode="email"
                        placeholder="correo@ejemplo.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <label htmlFor="auth-password" className={labelClass}>Contraseña</label>
                        {isLogin && (
                          <button
                            type="button"
                            onClick={openForgot}
                            className="text-[11px] font-semibold text-[var(--accent-deep)] hover:underline"
                          >
                            ¿Olvidaste tu contraseña?
                          </button>
                        )}
                      </div>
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
                          className={`${inputClass} pr-10`}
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

                    <button type="submit" disabled={loading} className={primaryButtonClass}>
                      {loading ? (
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      ) : isLogin ? (
                        'Entrar'
                      ) : (
                        'Crear cuenta'
                      )}
                    </button>
                  </form>

                <div className="my-4 flex items-center gap-3">
                  <span className="h-px flex-1 bg-[var(--line)]" />
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    o continúa con
                  </span>
                  <span className="h-px flex-1 bg-[var(--line)]" />
                </div>

                <button
                  type="button"
                  onClick={() => void handleGoogle()}
                  disabled={googleLoading}
                  className="pressable flex w-full items-center justify-center gap-2.5 rounded-full border border-[var(--line-strong)] bg-[var(--bg-elevated)] py-3 text-sm font-bold text-[var(--text)] transition hover:bg-[var(--surface-muted)] active:scale-[0.99] disabled:opacity-70"
                >
                  {googleLoading ? (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--text-muted)]/40 border-t-[var(--text)]" />
                  ) : (
                    <FcGoogle size={18} />
                  )}
                  Continuar con Google
                </button>
              </>
            )}

            <div className="mt-5 md:hidden">
              <AuthSwitch isLogin={isLogin} onChange={changeMode} />
            </div>

            {!forgot && (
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
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
