import { cn } from '@/utils/cn'

export function SlideNavigator({
  slides = [],
  activeIndex,
  onSelect,
  editedSlideIndices = new Set(),
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          Slides ({slides.length})
        </p>
        {editedSlideIndices.size > 0 && (
          <span className="text-[10px] font-medium text-amber-400">
            {editedSlideIndices.size} edited
          </span>
        )}
      </div>

      <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible pb-2 lg:pb-0">
        {slides.map((slide, idx) => {
          const active = idx === activeIndex
          const isEdited = editedSlideIndices.has(idx)
          const number = String(slide.slide_number ?? idx + 1).padStart(2, '0')

          return (
            <button
              key={slide.slide_number ?? idx}
              type="button"
              onClick={() => onSelect(idx)}
              className={cn(
                'group shrink-0 w-44 lg:w-full text-left rounded-xl p-3 border transition-all duration-150',
                active
                  ? 'bg-violet-500/12 border-violet-500/40 shadow-xs'
                  : 'bg-surface border-border-subtle hover:bg-surface-hover hover:border-border-default'
              )}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span
                  className={cn(
                    'text-[10px] font-mono font-semibold',
                    active ? 'text-violet-400' : 'text-fg-subtle'
                  )}
                >
                  SLIDE {number}
                </span>
                {isEdited && (
                  <span
                    title="Manually edited"
                    className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0"
                  />
                )}
              </div>

              <p
                className={cn(
                  'text-xs font-medium truncate',
                  active ? 'text-fg-primary' : 'text-fg-secondary'
                )}
              >
                {slide.heading || 'Untitled slide'}
              </p>
              <p className="text-[10px] text-fg-subtle line-clamp-1 mt-0.5">
                {slide.content || 'No content yet'}
              </p>
            </button>
          )
        })}
      </div>
    </div>
  )
}
