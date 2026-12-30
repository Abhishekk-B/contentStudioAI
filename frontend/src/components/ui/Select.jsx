import { forwardRef } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/utils/cn'

export const Select = forwardRef(function Select(
  { className, error, children, ...props },
  ref
) {
  return (
    <div className="relative w-full">
      <select
        ref={ref}
        className={cn(
          'w-full h-9 appearance-none rounded-lg bg-surface-inset border pl-3 pr-9 text-sm text-fg-primary',
          'transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-violet-500/35 cursor-pointer',
          error
            ? 'border-rose-500/60 focus:border-rose-500'
            : 'border-border-default focus:border-violet-500/60',
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="h-4 w-4 text-fg-subtle absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
    </div>
  )
})
