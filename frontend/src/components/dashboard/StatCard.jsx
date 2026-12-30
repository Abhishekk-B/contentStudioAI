import { Card, Skeleton } from '@/components/ui'
import { cn } from '@/utils/cn'

const ACCENT_CLASSES = {
  violet: 'bg-violet-500/12 text-violet-400 border-violet-500/20',
  zinc: 'bg-zinc-500/12 text-zinc-300 border-border-default',
  sky: 'bg-sky-500/12 text-sky-400 border-sky-500/20',
  emerald: 'bg-emerald-500/12 text-emerald-400 border-emerald-500/20',
}

export function StatCard({
  label,
  value,
  trend,
  helper,
  icon: Icon,
  accent = 'violet',
  loading = false,
}) {
  if (loading) {
    return (
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-8 w-8 rounded-lg" />
        </div>
        <Skeleton className="h-8 w-16 mb-2" />
        <Skeleton className="h-3 w-32" />
      </Card>
    )
  }

  return (
    <Card hover className="p-5 group">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-fg-muted">{label}</p>
        <div
          className={cn(
            'h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105',
            ACCENT_CLASSES[accent] || ACCENT_CLASSES.violet
          )}
        >
          <Icon className="h-4 w-4" />
        </div>
      </div>

      <div className="mt-3 flex items-baseline gap-2.5">
        <span className="text-2xl font-semibold tracking-tight text-fg-primary tabular-nums">
          {value}
        </span>
        {trend && (
          <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-400">
            {trend}
          </span>
        )}
      </div>

      {helper && <p className="text-[11px] text-fg-subtle mt-1.5">{helper}</p>}
    </Card>
  )
}
