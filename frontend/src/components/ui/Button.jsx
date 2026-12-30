import { forwardRef } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'

const VARIANT_CLASSES = {
  primary:
    'brand-gradient-bg text-white shadow-sm shadow-violet-950/30 hover:opacity-95 focus-visible:ring-violet-500/50 border border-white/10',
  secondary:
    'bg-surface-elevated text-fg-primary border border-border-default hover:bg-surface-hover hover:border-border-strong focus-visible:ring-violet-500/40',
  ghost:
    'bg-transparent text-fg-secondary border border-transparent hover:bg-surface-hover hover:text-fg-primary focus-visible:ring-violet-500/40',
  danger:
    'bg-rose-500/12 text-rose-400 border border-rose-500/25 hover:bg-rose-500/20 focus-visible:ring-rose-500/40',
  outline:
    'bg-transparent text-fg-primary border border-border-default hover:bg-surface-hover focus-visible:ring-violet-500/40',
}

const SIZE_CLASSES = {
  xs: 'h-7 px-2.5 text-xs gap-1.5 rounded-md',
  sm: 'h-8 px-3 text-xs font-medium gap-1.5 rounded-lg',
  md: 'h-9 px-3.5 text-sm font-medium gap-2 rounded-lg',
  lg: 'h-11 px-5 text-sm font-medium gap-2 rounded-xl',
  icon: 'h-9 w-9 rounded-lg justify-center p-0',
  'icon-sm': 'h-8 w-8 rounded-lg justify-center p-0',
}

export const Button = forwardRef(function Button(
  {
    className,
    variant = 'secondary',
    size = 'md',
    loading = false,
    disabled = false,
    type = 'button',
    children,
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap transition-all duration-150 select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas',
        'disabled:opacity-50 disabled:pointer-events-none active:scale-[0.99]',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.secondary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
      {children}
    </button>
  )
})
