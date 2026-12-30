import { cn } from '@/utils/cn'

export function Card({ className, hover = false, children, ...props }) {
  return (
    <div
      className={cn(
        'rounded-xl bg-surface border border-border-subtle studio-card',
        hover &&
          'transition-all duration-150 hover:border-border-default hover:bg-surface-elevated',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardHeader({ className, children, ...props }) {
  return (
    <div
      className={cn(
        'flex items-start justify-between gap-4 px-5 pt-5 pb-3',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardTitle({ className, children, ...props }) {
  return (
    <h3
      className={cn('text-sm font-semibold text-fg-primary tracking-tight', className)}
      {...props}
    >
      {children}
    </h3>
  )
}

export function CardDescription({ className, children, ...props }) {
  return (
    <p className={cn('text-xs text-fg-muted mt-0.5', className)} {...props}>
      {children}
    </p>
  )
}

export function CardContent({ className, children, ...props }) {
  return (
    <div className={cn('px-5 pb-5', className)} {...props}>
      {children}
    </div>
  )
}

export function CardFooter({ className, children, ...props }) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 px-5 py-3 border-t border-border-subtle bg-surface-inset/40 rounded-b-xl',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
