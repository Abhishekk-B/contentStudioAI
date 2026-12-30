import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, Sparkles, Clock } from 'lucide-react'
import { Card } from '@/components/ui'
import { AI_PROVIDER_CONFIG } from '@/utils/constants'
import { cn } from '@/utils/cn'

function getStagesForMode(mode) {
  if (mode === 'reel') {
    return [
      {
        id: 'send',
        label: 'Request sent to FastAPI',
        detail: 'Applying duration, visual style, language, and aspect ratio rules.',
      },
      {
        id: 'generate',
        label: 'Crafting AI Reel Prompt',
        detail:
          'Writing scene-by-scene breakdown, camera moves, voiceover, audio cues & negative rules.',
      },
      {
        id: 'save',
        label: 'Validate & save to PostgreSQL',
        detail: 'Stores your editable prompt in Reel Prompts library.',
      },
    ]
  }
  if (mode === 'both') {
    return [
      {
        id: 'send',
        label: 'Request sent to FastAPI',
        detail: 'Preparing carousel brief and complementary Reel prompt settings.',
      },
      {
        id: 'generate',
        label: 'Generating Carousel & AI Reel Prompt',
        detail:
          'Step 1 saves the carousel to PostgreSQL. Step 2 uses it as context for a complementary Reel Prompt. If Step 2 fails, your carousel stays saved!',
      },
      {
        id: 'save',
        label: 'Link & open Combined Results',
        detail: 'Connects the Reel Prompt via original_post_id for side-by-side editing.',
      },
    ]
  }
  return [
    {
      id: 'send',
      label: 'Request sent to FastAPI',
      detail: 'Validated niche, tone, slide count, and audience rules.',
    },
    {
      id: 'generate',
      label: 'Waiting for AI model response',
      detail:
        'Generating structured slides, hook, visual directions, caption & hashtags. Automatic fallback models activate if Gemini is busy or rate-limited.',
    },
    {
      id: 'save',
      label: 'Validate & save to PostgreSQL',
      detail: 'Runs right after the AI finishes generating the carousel.',
    },
  ]
}

export function GenerationProgress({
  mode = 'carousel',
  provider = 'gemini',
  slideCount = 6,
  duration = 30,
  topic,
}) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const ticker = window.setInterval(() => {
      setElapsed((prev) => prev + 1)
    }, 1000)

    return () => window.clearInterval(ticker)
  }, [])

  const stages = getStagesForMode(mode)
  // Honestly stay on stage 1 (waiting for AI response) until HTTP actually resolves.
  const activeStage = elapsed < 1 ? 0 : 1
  const providerLabel = AI_PROVIDER_CONFIG[provider]?.label || provider
  const progressPercent = Math.min(84, 18 + Math.log1p(elapsed) * 18)

  const heading =
    mode === 'both'
      ? `Generating ${slideCount}-slide carousel + ${duration}s Reel prompt`
      : mode === 'reel'
        ? `Generating ${duration}s AI Reel prompt`
        : `Generating ${slideCount}-slide carousel`

  return (
    <Card className="p-5 border-violet-500/30 bg-surface-elevated overflow-hidden relative">
      <div className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-violet-600/20 blur-3xl" />

      <div className="relative z-10 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg brand-gradient-bg flex items-center justify-center shrink-0">
              <Sparkles className="h-4 w-4 text-white animate-pulse" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-fg-primary">
                {heading}
              </h3>
              <p className="text-[11px] text-fg-muted">
                Powered by {providerLabel}
                {topic ? ` · "${topic}"` : ' · AI-selected topic'}
              </p>
            </div>
          </div>

          <span className="text-[11px] font-mono text-violet-400 tabular-nums shrink-0">
            {elapsed}s
          </span>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-surface-inset overflow-hidden">
          <div
            className="h-full rounded-full brand-gradient-bg transition-all duration-700 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Honest Stage Checklist */}
        <div className="space-y-2.5">
          {stages.map((stage, idx) => {
            const done = idx < activeStage
            const current = idx === activeStage
            return (
              <div
                key={stage.id}
                className={cn(
                  'flex items-start gap-2.5 rounded-lg px-2.5 py-2 transition-colors',
                  current && 'bg-violet-500/8 border border-violet-500/20',
                  !current && 'border border-transparent'
                )}
              >
                <div className="mt-0.5 shrink-0">
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : current ? (
                    <Loader2 className="h-4 w-4 text-violet-400 animate-spin" />
                  ) : (
                    <span className="block h-4 w-4 rounded-full border border-border-default" />
                  )}
                </div>
                <div className="min-w-0">
                  <p
                    className={cn(
                      'text-xs font-medium',
                      done
                        ? 'text-fg-secondary'
                        : current
                          ? 'text-fg-primary'
                          : 'text-fg-subtle'
                    )}
                  >
                    {stage.label}
                  </p>
                  {current && (
                    <p className="text-[11px] text-fg-muted mt-0.5 leading-snug">
                      {stage.detail}
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {elapsed >= 15 && provider === 'gemini' && (
          <div className="flex items-start gap-2 rounded-lg bg-amber-500/8 border border-amber-500/20 px-3 py-2 text-[11px] text-amber-300 leading-snug">
            <Clock className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            <span>
              Taking longer than usual — Gemini free-tier models can be busy or hitting rate limits. Fallback models are tried automatically.
            </span>
          </div>
        )}
      </div>
    </Card>
  )
}
