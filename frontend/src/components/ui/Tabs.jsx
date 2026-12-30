import { cn } from '@/utils/cn'

export function Tabs({ tabs, value, onChange, size = 'sm', className }) {
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex items-center p-0.5 rounded-lg bg-surface-inset border border-border-subtle',
        className
      )}
    >
      {tabs.map((tab) => {
        const active = tab.value === value
        return (
          <button
            key={tab.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              'inline-flex items-center gap-1.5 font-medium rounded-md transition-all duration-150 whitespace-nowrap',
              size === 'xs' ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs',
              active
                ? 'bg-surface-elevated text-fg-primary shadow-xs border border-border-subtle'
                : 'text-fg-muted hover:text-fg-primary border border-transparent'
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span
                className={cn(
                  'px-1.5 rounded-full text-[10px]',
                  active
                    ? 'bg-violet-500/15 text-violet-400'
                    : 'bg-surface-hover text-fg-subtle'
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
