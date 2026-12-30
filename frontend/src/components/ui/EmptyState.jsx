import { Inbox } from 'lucide-react'
import { cn } from '@/utils/cn'

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center py-10 px-6 rounded-xl border border-dashed border-border-default bg-surface-inset/30',
        className
      )}
    >
      <div className="h-11 w-11 rounded-xl bg-surface-elevated border border-border-subtle flex items-center justify-center mb-3.5 text-fg-muted">
        <Icon className="h-5 w-5" />
      </div>
      <h4 className="text-sm font-semibold text-fg-primary">{title}</h4>
      {description && (
        <p className="text-xs text-fg-muted mt-1 max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
