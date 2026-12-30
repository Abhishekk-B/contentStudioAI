import { forwardRef } from 'react'
import { cn } from '@/utils/cn'

export function Label({ className, required, children, ...props }) {
  return (
    <label
      className={cn(
        'block text-xs font-medium text-fg-secondary mb-1.5',
        className
      )}
      {...props}
    >
      {children}
      {required && <span className="text-rose-400 ml-0.5">*</span>}
    </label>
  )
}

export const Input = forwardRef(function Input(
  { className, error, leftIcon: LeftIcon, ...props },
  ref
) {
  return (
    <div className="relative w-full">
      {LeftIcon && (
        <LeftIcon className="h-4 w-4 text-fg-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      )}
      <input
        ref={ref}
        className={cn(
          'w-full h-9 rounded-lg bg-surface-inset border text-sm text-fg-primary placeholder:text-fg-subtle',
          'transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-violet-500/35',
          error
            ? 'border-rose-500/60 focus:border-rose-500'
            : 'border-border-default focus:border-violet-500/60',
          LeftIcon ? 'pl-9 pr-3' : 'px-3',
          className
        )}
        {...props}
      />
    </div>
  )
})

export const Textarea = forwardRef(function Textarea(
  { className, error, rows = 3, ...props },
  ref
) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(
        'w-full rounded-lg bg-surface-inset border px-3 py-2 text-sm text-fg-primary placeholder:text-fg-subtle',
        'transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-violet-500/35 resize-y',
        error
          ? 'border-rose-500/60 focus:border-rose-500'
          : 'border-border-default focus:border-violet-500/60',
        className
      )}
      {...props}
    />
  )
})
