import { Plus, ArrowUp, ArrowDown, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui'
import { SlideLiveCanvas } from './SlideLiveCanvas'
import { useEditorStore } from '@/store/useEditorStore'
import { cn } from '@/utils/cn'

export function EditorThumbnailsPanel() {
  const slides = useEditorStore((s) => s.slides)
  const baselineSlides = useEditorStore((s) => s.baselineSlides)
  const activeSlideIndex = useEditorStore((s) => s.activeSlideIndex)
  const getEffectiveSlideStyle = useEditorStore((s) => s.getEffectiveSlideStyle)
  const setActiveSlideIndex = useEditorStore((s) => s.setActiveSlideIndex)
  const addSlide = useEditorStore((s) => s.addSlide)
  const removeSlide = useEditorStore((s) => s.removeSlide)
  const moveSlide = useEditorStore((s) => s.moveSlide)
  const getSlideBackgroundUrl = useEditorStore((s) => s.getSlideBackgroundUrl)

  return (
    <div className="flex flex-col h-full rounded-xl bg-surface border border-border-subtle overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-3 border-b border-border-subtle shrink-0">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          Slides ({slides.length})
        </span>
        <Button
          variant="secondary"
          size="xs"
          disabled={slides.length >= 15}
          onClick={addSlide}
        >
          <Plus className="h-3 w-3" />
          Add
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 max-h-[calc(100vh-260px)]">
        {slides.map((slide, idx) => {
          const active = idx === activeSlideIndex
          const base = baselineSlides[idx]
          const isEdited =
            !base ||
            base.heading !== slide.heading ||
            base.content !== slide.content

          return (
            <div
              key={`${slide.slide_number}-${idx}`}
              className={cn(
                'group rounded-xl p-2 border transition-all duration-150',
                active
                  ? 'border-violet-500/60 bg-violet-500/10 ring-1 ring-violet-500/25'
                  : 'border-border-subtle bg-surface-inset/50 hover:border-border-default'
              )}
            >
              <button
                type="button"
                onClick={() => setActiveSlideIndex(idx)}
                className="w-full text-left block"
              >
                <div className="flex items-center justify-between mb-1.5 px-0.5">
                  <span
                    className={cn(
                      'text-[10px] font-mono font-semibold',
                      active ? 'text-violet-400' : 'text-fg-subtle'
                    )}
                  >
                    SLIDE {String(idx + 1).padStart(2, '0')}
                  </span>
                  {isEdited && (
                    <span
                      title="Modified from original"
                      className="h-1.5 w-1.5 rounded-full bg-amber-400"
                    />
                  )}
                </div>

                <SlideLiveCanvas
                  slide={slide}
                  index={idx}
                  total={slides.length}
                  styleConfig={getEffectiveSlideStyle(idx)}
                  backgroundImageUrl={getSlideBackgroundUrl(idx)}
                  compact
                />
              </button>

              {/* Reorder & Remove Controls */}
              <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-border-subtle/70">
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveSlide(idx, idx - 1)}
                    title="Move slide up"
                    aria-label="Move slide up"
                    className="h-6 w-6 rounded flex items-center justify-center text-fg-subtle hover:text-fg-primary hover:bg-surface-hover disabled:opacity-30"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === slides.length - 1}
                    onClick={() => moveSlide(idx, idx + 1)}
                    title="Move slide down"
                    aria-label="Move slide down"
                    className="h-6 w-6 rounded flex items-center justify-center text-fg-subtle hover:text-fg-primary hover:bg-surface-hover disabled:opacity-30"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={slides.length <= 1}
                  onClick={() => removeSlide(idx)}
                  title="Remove slide"
                  aria-label="Remove slide"
                  className="h-6 w-6 rounded flex items-center justify-center text-fg-subtle hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-30"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
