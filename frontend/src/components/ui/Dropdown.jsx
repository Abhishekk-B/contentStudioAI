import { useEffect, useRef, useState } from 'react'
import { cn } from '@/utils/cn'

export function Dropdown({
  trigger,
  children,
  align = 'right',
  widthClass = 'w-64',
  className,
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div ref={containerRef} className={cn('relative inline-flex', className)}>
      <div onClick={() => setOpen((prev) => !prev)}>{trigger}</div>

      {open && (
        <div
          className={cn(
            'absolute top-full mt-2 z-40 rounded-xl bg-surface-elevated border border-border-default studio-elevated py-1.5 animate-modal-in',
            align === 'left' ? 'left-0' : 'right-0',
            widthClass
          )}
          onClick={() => setOpen(false)}
        >
          {typeof children === 'function'
            ? children({ close: () => setOpen(false) })
            : children}
        </div>
      )}
    </div>
  )
}

export function DropdownItem({
  icon: Icon,
  danger = false,
  className,
  children,
  ...props
}) {
  return (
    <button
      type="button"
      className={cn(
        'w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-left transition-colors',
        danger
          ? 'text-rose-400 hover:bg-rose-500/10'
          : 'text-fg-secondary hover:bg-surface-hover hover:text-fg-primary',
        className
      )}
      {...props}
    >
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" />}
      <span className="truncate">{children}</span>
    </button>
  )
}

export function DropdownDivider() {
  return <div className="my-1.5 border-t border-border-subtle" />
}
