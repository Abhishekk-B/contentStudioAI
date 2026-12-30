import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react'
import { useToastStore } from '@/store/useToastStore'
import { cn } from '@/utils/cn'

const TOAST_STYLES = {
  success: {
    icon: CheckCircle2,
    iconClass: 'text-emerald-400',
    borderClass: 'border-emerald-500/25',
  },
  error: {
    icon: AlertCircle,
    iconClass: 'text-rose-400',
    borderClass: 'border-rose-500/25',
  },
  warning: {
    icon: AlertTriangle,
    iconClass: 'text-amber-400',
    borderClass: 'border-amber-500/25',
  },
  info: {
    icon: Info,
    iconClass: 'text-violet-400',
    borderClass: 'border-violet-500/25',
  },
}

export function ToastContainer() {
  const toasts = useToastStore((state) => state.toasts)
  const dismissToast = useToastStore((state) => state.dismissToast)

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((item) => {
        const config = TOAST_STYLES[item.variant] || TOAST_STYLES.info
        const Icon = config.icon
        return (
          <div
            key={item.id}
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-xl bg-surface-elevated border studio-elevated px-3.5 py-3 animate-toast-in',
              config.borderClass
            )}
          >
            <Icon className={cn('h-4 w-4 mt-0.5 shrink-0', config.iconClass)} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-fg-primary">
                {item.title}
              </p>
              {item.description && (
                <p className="text-[11px] text-fg-muted mt-0.5 leading-relaxed">
                  {item.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              aria-label="Dismiss notification"
              className="text-fg-subtle hover:text-fg-primary p-0.5 rounded transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
