import { cn } from '@/utils/cn'

const VARIANT_CLASSES = {
  neutral: 'bg-zinc-500/12 text-fg-secondary border-border-default',
  brand: 'bg-violet-500/12 text-violet-400 border-violet-500/25',
  success: 'bg-emerald-500/12 text-emerald-400 border-emerald-500/25',
  info: 'bg-sky-500/12 text-sky-400 border-sky-500/25',
  warning: 'bg-amber-500/12 text-amber-400 border-amber-500/25',
  danger: 'bg-rose-500/12 text-rose-400 border-rose-500/25',
}

export function Badge({
  className,
  variant = 'neutral',
  dot = false,
  dotClass,
  children,
  ...props
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral,
        className
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full shrink-0',
            dotClass || 'bg-current'
          )}
        />
      )}
      {children}
    </span>
  )
}
