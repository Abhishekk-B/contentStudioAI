import { useNavigate } from 'react-router-dom'
import { Sparkles, ArrowRight, ImagePlus } from 'lucide-react'
import { Button } from '@/components/ui'

export function QuickCreateBanner() {
  const navigate = useNavigate()

  return (
    <div className="relative overflow-hidden rounded-2xl border border-violet-500/20 bg-surface p-5 sm:p-6 studio-card">
      {/* Subtle decorative glow */}
      <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-violet-600/18 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-fuchsia-600/10 blur-3xl" />

      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-violet-500/12 text-violet-400 border border-violet-500/25 mb-3">
            <Sparkles className="h-3 w-3" />
            AI Carousel Studio
          </div>
          <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-fg-primary">
            Turn one topic into a publish-ready Instagram carousel.
          </h2>
          <p className="text-xs sm:text-sm text-fg-muted mt-1.5 leading-relaxed">
            Generate hooks, structured slides, captions, and visual directions with OpenAI or Gemini — then design and export crisp high-resolution slides.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="primary"
            size="md"
            onClick={() => navigate('/create')}
          >
            <Sparkles className="h-4 w-4" />
            Quick Create
            <ArrowRight className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={() => navigate('/images')}
          >
            <ImagePlus className="h-4 w-4" />
            Image Studio
          </Button>
        </div>
      </div>
    </div>
  )
}
