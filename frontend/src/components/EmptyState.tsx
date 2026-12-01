interface EmptyStateProps {
  message?: string
  icon?: React.ReactNode
  hint?: string
  action?: React.ReactNode
}

export default function EmptyState({
  message = 'No tienes elementos aún',
  icon,
  hint,
  action,
}: EmptyStateProps) {
  return (
    <div className="glass-card flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="aurora-icon mb-4 h-14 w-14">{icon}</div>}
      <p className="text-sm font-bold text-[var(--text)]">{message}</p>
      {hint && <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[var(--text-muted)]">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
