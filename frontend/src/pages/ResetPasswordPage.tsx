import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { IoKeyOutline } from 'react-icons/io5'
import { supabase } from '../services/supabase'
import { useAuthStore } from '../stores/authStore'

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const initialized = useAuthStore((s) => s.initialized)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 6) {
      toast.error('La contraseña debe tener al menos 6 caracteres')
      return
    }
    if (password !== confirm) {
      toast.error('Las contraseñas no coinciden')
      return
    }
    setSaving(true)
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      toast.success('Contraseña actualizada')
      navigate('/', { replace: true })
    } catch (err: any) {
      const msg: string = err?.message || ''
      if (msg.toLowerCase().includes('should be different')) {
        toast.error('La nueva contraseña debe ser diferente a la actual')
      } else {
        toast.error(msg || 'No se pudo cambiar la contraseña')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-main)] px-4 py-8">
      <div className="w-full max-w-sm rounded-3xl border border-[var(--line)] bg-[var(--bg-elevated)] p-6 shadow-xl">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">
            <IoKeyOutline size={18} />
          </span>
          <div>
            <h1 className="text-base font-bold text-[var(--text)]">Nueva contraseña</h1>
            <p className="text-[11px] font-medium text-[var(--text-muted)]">Mínimo 6 caracteres</p>
          </div>
        </div>

        {!initialized ? (
          <p className="text-xs font-medium text-[var(--text-muted)]">Cargando…</p>
        ) : !user ? (
          <div className="flex flex-col gap-3">
            <p
              role="alert"
              className="rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3 py-2 text-xs font-semibold text-[var(--danger)]"
            >
              El enlace no es válido o ya venció. Pide uno nuevo desde la pantalla de inicio de sesión.
            </p>
            <button
              type="button"
              onClick={() => navigate('/auth', { replace: true })}
              className="w-full rounded-full bg-[var(--accent-deep)] py-3 text-sm font-bold text-white"
            >
              Ir a iniciar sesión
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nueva contraseña"
              className="w-full border-0 border-b border-[var(--line-strong)] bg-transparent px-0 py-2.5 text-sm font-medium text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]/70 focus:border-[var(--accent)]"
            />
            <input
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Confirmar contraseña"
              className="w-full border-0 border-b border-[var(--line-strong)] bg-transparent px-0 py-2.5 text-sm font-medium text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]/70 focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={saving || !password || !confirm}
              className="mt-2 w-full rounded-full bg-[var(--accent-deep)] py-3.5 text-sm font-bold text-white transition hover:bg-[var(--accent)] disabled:opacity-70"
            >
              {saving ? 'Guardando…' : 'Guardar contraseña'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
