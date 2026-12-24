import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../services/supabase'
import { useAuthStore } from '../stores/authStore'
import { toast } from 'sonner'

export default function OnboardingPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()

  const meta = user?.user_metadata || {}
  const [firstName, setFirstName] = useState((meta.first_name as string) || '')
  const [lastName, setLastName] = useState((meta.last_name as string) || '')
  const [username, setUsername] = useState((meta.username as string) || '')
  const [birthDate, setBirthDate] = useState((meta.birth_date as string) || '')
  const [gender, setGender] = useState<'Masculino' | 'Femenino' | 'Otro' | ''>(
    (meta.gender as 'Masculino' | 'Femenino' | 'Otro') || ''
  )
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!firstName.trim() || !lastName.trim() || !username.trim() || !birthDate || !gender) {
      toast.error('Por favor completa todos los campos para continuar')
      return
    }
    setSaving(true)
    try {
      const cleanUser = username.trim().replace(/^@/, '')
      const displayName = `${firstName.trim()} ${lastName.trim()}`.trim()
      const { data: updated, error } = await supabase.auth.updateUser({
        data: {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          display_name: displayName,
          username: cleanUser,
          birth_date: birthDate,
          gender,
          onboarding_completed: true,
        },
      })
      if (error) throw error
      if (updated?.user) {
        useAuthStore.setState({ user: updated.user })
        localStorage.setItem(`inven_onboarding_done_${updated.user.id}`, 'true')
      }
      toast.success('¡Perfil completado!')
      navigate('/', { replace: true })
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo guardar tu información')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-main)] px-4 py-8">
      <div className="w-full max-w-md rounded-[32px] border border-[var(--line)] bg-[var(--bg-elevated)] p-6 shadow-xl sm:p-8">
        <span className="inline-flex rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-bold text-[var(--accent-deep)]">
          Último paso
        </span>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[var(--text)]">
          Completa tu perfil
        </h1>
        <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
          Cuéntanos un poco sobre ti antes de entrar a InvenEasy.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]">
                Nombre
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Alejandro"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full rounded-xl border border-[var(--line-strong)] bg-transparent px-3 py-2.5 text-sm font-medium text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]">
                Apellido
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Pérez"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full rounded-xl border border-[var(--line-strong)] bg-transparent px-3 py-2.5 text-sm font-medium text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]">
              Nombre de usuario
            </label>
            <input
              type="text"
              required
              placeholder="Ej. alejoperez"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-[var(--line-strong)] bg-transparent px-3 py-2.5 text-sm font-medium text-[var(--text)] outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]">
              Fecha de nacimiento
            </label>
            <input
              type="date"
              required
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="w-full rounded-xl border border-[var(--line-strong)] bg-transparent px-3 py-2.5 text-sm font-medium text-[var(--text)] outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-[var(--text-muted)]">
              Sexo
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['Masculino', 'Femenino', 'Otro'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setGender(opt)}
                  className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                    gender === opt
                      ? 'border-[var(--accent-deep)] bg-[var(--accent-soft)] text-[var(--accent-deep)]'
                      : 'border-[var(--line-strong)] text-[var(--text-muted)] hover:bg-[var(--surface-muted)]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-2 flex w-full items-center justify-center rounded-full bg-[var(--accent-deep)] py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[var(--accent)] disabled:opacity-60"
          >
            {saving ? 'Guardando…' : 'Continuar a InvenEasy'}
          </button>
        </form>
      </div>
    </div>
  )
}
