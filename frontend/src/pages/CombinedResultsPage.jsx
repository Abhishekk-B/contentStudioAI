import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Palette,
  PenLine,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Download,
} from 'lucide-react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Skeleton,
  ErrorBanner,
  Select,
  Label,
} from '@/components/ui'
import { CopyButton } from '@/components/content/CopyButton'
import { ReelPromptCard } from '@/components/reel/ReelPromptCard'
import { GenerateReelPromptModal } from '@/components/reel/GenerateReelPromptModal'
import {
  REEL_DURATION_OPTIONS,
  REEL_STYLE_OPTIONS,
  REEL_LANGUAGE_OPTIONS,
  REEL_ASPECT_RATIO_OPTIONS,
} from '@/data/contentOptions'
import { contentService } from '@/services/contentService'
import { reelPromptService } from '@/services/reelPromptService'
import { POST_STATUS_CONFIG, AI_PROVIDER_CONFIG } from '@/utils/constants'
import { toast } from '@/store/useToastStore'

/**
 * Combined Results Page displaying:
 * 1. Saved Instagram Carousel (slides, caption, hashtags, Studio links)
 * 2. Complementary AI Reel Prompt(s) (editable, copy, regenerate, save, retry on partial failure)
 */
export function CombinedResultsPage() {
  const { postId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()

  const passedState = location.state || {}
  const initialPost =
    passedState.post && String(passedState.post.id) === String(postId)
      ? passedState.post
      : null

  const [post, setPost] = useState(initialPost)
  const [prompts, setPrompts] = useState(() =>
    passedState.reel_prompt ? [passedState.reel_prompt] : []
  )
  const [activePromptId, setActivePromptId] = useState(
    passedState.reel_prompt?.id || null
  )
  const [reelPromptError, setReelPromptError] = useState(
    passedState.reel_prompt_error || null
  )
  const [slideIdx, setSlideIdx] = useState(0)

  const [loading, setLoading] = useState(!initialPost)
  const [loadError, setLoadError] = useState(null)

  // Retry settings for partial failure case (never regenerates/duplicates carousel!)
  const [retrying, setRetrying] = useState(false)
  const [retryDuration, setRetryDuration] = useState(30)
  const [retryStyle, setRetryStyle] = useState('Tech/Developer')
  const [retryLanguage, setRetryLanguage] = useState('English')
  const [retryRatio, setRetryRatio] = useState('9:16')
  const [showNewPromptModal, setShowNewPromptModal] = useState(false)

  useEffect(() => {
    let active = true
    const postPromise = initialPost
      ? Promise.resolve(initialPost)
      : contentService.getPostById(postId)

    Promise.all([
      postPromise,
      reelPromptService
        .listPrompts({ original_post_id: Number(postId), limit: 50 })
        .catch(() => []),
    ])
      .then(([postData, promptList]) => {
        if (!active) return
        setPost(postData)
        const arr = Array.isArray(promptList) ? promptList : []
        // Merge in router-state prompt immediately if DB list lagged
        const merged = [...arr]
        if (
          passedState.reel_prompt &&
          !merged.some((p) => p.id === passedState.reel_prompt.id)
        ) {
          merged.unshift(passedState.reel_prompt)
        }
        setPrompts(merged)
        if (merged.length > 0) {
          setActivePromptId((prev) =>
            prev && merged.some((p) => p.id === prev) ? prev : merged[0].id
          )
        }
        setLoadError(null)
      })
      .catch((err) => {
        if (!active) return
        setLoadError(err.message || 'Could not load combined results.')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [postId, initialPost, passedState.reel_prompt])

  const handleRetryReelPrompt = async () => {
    if (!post) return
    setRetrying(true)
    setReelPromptError(null)
    try {
      const created = await reelPromptService.generateFromPost(post.id, {
        duration: Number(retryDuration),
        visual_style: retryStyle,
        language: retryLanguage,
        aspect_ratio: retryRatio,
        provider: post.provider_used === 'openai' ? 'openai' : 'gemini',
      })
      setPrompts((prev) => [created, ...prev])
      setActivePromptId(created.id)
      toast.success(
        'Reel Prompt generated!',
        `Linked to existing Carousel #${post.id} — no duplicate created.`
      )
    } catch (err) {
      setReelPromptError(err.message || 'Could not generate Reel Prompt.')
      toast.error('Retry failed', err.message)
    } finally {
      setRetrying(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-96 w-full rounded-xl" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    )
  }

  if (loadError || !post) {
    return (
      <div className="max-w-2xl mx-auto py-8 space-y-4">
        <ErrorBanner
          title="Could not open Combined Results"
          message={loadError || `Post #${postId} was not found.`}
        />
        <Button variant="secondary" size="sm" onClick={() => navigate('/library')}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Library
        </Button>
      </div>
    )
  }

  const slides = Array.isArray(post.slides) ? post.slides : []
  const activeSlide = slides[slideIdx] || null
  const activePrompt =
    prompts.find((p) => p.id === activePromptId) || prompts[0] || null
  const statusCfg = POST_STATUS_CONFIG[post.status] || POST_STATUS_CONFIG.draft
  const providerCfg = AI_PROVIDER_CONFIG[post.provider_used] || {
    label: post.provider_used,
  }
  const fullCaption = [
    post.caption,
    post.call_to_action ? `\n\n${post.call_to_action}` : '',
    post.hashtags?.length
      ? `\n\n${post.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}`
      : '',
  ]
    .join('')
    .trim()

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate('/library')}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Library
            </Button>
            <Badge variant={statusCfg.variant} dot dotClass={statusCfg.dotClass}>
              {statusCfg.label}
            </Badge>
            <Badge variant="brand">{providerCfg.label}</Badge>
            <Badge variant="neutral">Post #{post.id}</Badge>
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-fg-primary mt-2 truncate">
            {post.title}
          </h2>
          <p className="text-xs text-fg-muted mt-0.5 truncate">
            {post.topic} · {post.niche} · {post.audience}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowNewPromptModal(true)}
          >
            <Clapperboard className="h-3.5 w-3.5" />
            New Reel Prompt Version
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate(`/studio/${post.id}?step=design`, { state: { post } })}
          >
            <Palette className="h-3.5 w-3.5" />
            Open in Studio
          </Button>
        </div>
      </div>

      {/* Partial-success / success banner */}
      {passedState.justGenerated && !reelPromptError && prompts.length > 0 && (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-4 py-3 flex items-center gap-2.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Both outputs saved cleanly! Your Instagram carousel and complementary AI Reel Prompt are linked via{' '}
            <code className="font-mono">original_post_id={post.id}</code>.
          </span>
        </div>
      )}

      {reelPromptError && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0 flex-1">
              <p className="text-sm font-semibold text-amber-200">
                Carousel saved safely — AI Reel Prompt failed
              </p>
              <p className="text-xs text-amber-300/90">{reelPromptError}</p>
              <p className="text-[11px] text-fg-muted">
                Retrying below generates <strong>only</strong> the missing Reel Prompt and links it to Carousel #{post.id} — no duplicate carousel will be created.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end pt-1">
            <div>
              <Label htmlFor="retry-dur">Duration</Label>
              <Select
                id="retry-dur"
                value={retryDuration}
                onChange={(e) => setRetryDuration(Number(e.target.value))}
              >
                {REEL_DURATION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="retry-style">Style</Label>
              <Select
                id="retry-style"
                value={retryStyle}
                onChange={(e) => setRetryStyle(e.target.value)}
              >
                {REEL_STYLE_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="retry-lang">Language</Label>
              <Select
                id="retry-lang"
                value={retryLanguage}
                onChange={(e) => setRetryLanguage(e.target.value)}
              >
                {REEL_LANGUAGE_OPTIONS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="retry-ar">Ratio</Label>
              <Select
                id="retry-ar"
                value={retryRatio}
                onChange={(e) => setRetryRatio(e.target.value)}
              >
                {REEL_ASPECT_RATIO_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.value}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              variant="primary"
              size="sm"
              loading={retrying}
              onClick={handleRetryReelPrompt}
              className="w-full"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Reel Prompt
            </Button>
          </div>
        </div>
      )}

      {/* SECTION 1: INSTAGRAM CAROUSEL */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center gap-3">
          <div>
            <CardTitle>Section 1 · Instagram Carousel</CardTitle>
            <CardDescription>
              {slides.length} generated slides · saved in PostgreSQL as #{post.id}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="xs"
              onClick={() => navigate(`/studio/${post.id}?step=write`, { state: { post } })}
            >
              <PenLine className="h-3.5 w-3.5" />
              Edit Text
            </Button>
            <Button
              variant="secondary"
              size="xs"
              onClick={() => navigate(`/studio/${post.id}?step=design`, { state: { post } })}
            >
              <Palette className="h-3.5 w-3.5" />
              Design Slides
            </Button>
            <Button
              variant="secondary"
              size="xs"
              onClick={() => navigate(`/studio/${post.id}?step=export`, { state: { post } })}
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </Button>
          </div>
        </CardHeader>

        <CardContent className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Slide Preview Switcher */}
          <div className="lg:col-span-6 space-y-3">
            <div className="rounded-xl bg-surface-inset border border-border-subtle p-4 space-y-3 min-h-[210px] flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="brand">
                  Slide {String(activeSlide?.slide_number ?? slideIdx + 1).padStart(2, '0')} /{' '}
                  {String(slides.length).padStart(2, '0')}
                </Badge>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={slideIdx === 0}
                    onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={slideIdx >= slides.length - 1}
                    onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {activeSlide && (
                <div className="space-y-2">
                  <h4 className="text-base font-semibold text-fg-primary">
                    {activeSlide.heading}
                  </h4>
                  <p className="text-xs text-fg-secondary leading-relaxed">
                    {activeSlide.content}
                  </p>
                  {activeSlide.visual_direction && (
                    <p className="text-[11px] text-fg-subtle border-t border-border-subtle pt-2">
                      Visual: {activeSlide.visual_direction}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {slides.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${
                    idx === slideIdx
                      ? 'border-violet-500/60 bg-violet-500/15 text-violet-300'
                      : 'border-border-subtle bg-surface-inset text-fg-muted hover:text-fg-primary'
                  }`}
                >
                  {String(s.slide_number ?? idx + 1).padStart(2, '0')}
                </button>
              ))}
            </div>
          </div>

          {/* Hook, Caption & Hashtags */}
          <div className="lg:col-span-6 space-y-3">
            <div className="rounded-xl bg-surface-inset border border-border-subtle p-3.5 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-fg-subtle uppercase tracking-wider">
                  Opening Hook
                </span>
                <CopyButton text={post.hook} label="Copy" size="xs" />
              </div>
              <p className="text-xs text-fg-primary leading-relaxed">{post.hook}</p>
            </div>

            <div className="rounded-xl bg-surface-inset border border-border-subtle p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-fg-subtle uppercase tracking-wider">
                  Caption &amp; Hashtags
                </span>
                <CopyButton
                  text={fullCaption}
                  label="Copy Full Caption"
                  size="xs"
                />
              </div>
              <p className="text-xs text-fg-secondary whitespace-pre-line line-clamp-4 leading-relaxed">
                {post.caption}
              </p>
              {post.hashtags?.length > 0 && (
                <p className="text-[11px] text-violet-400 break-words pt-1">
                  {post.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* SECTION 2: AI REEL PROMPT */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-fg-primary">
              Section 2 · AI Reel Prompt
            </h3>
            <Badge variant="neutral">
              {prompts.length} {prompts.length === 1 ? 'version' : 'versions'}
            </Badge>
          </div>

          {prompts.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {prompts.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActivePromptId(p.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                    p.id === activePrompt?.id
                      ? 'border-violet-500/60 bg-violet-500/15 text-violet-300'
                      : 'border-border-subtle bg-surface text-fg-muted hover:text-fg-primary'
                  }`}
                >
                  v{prompts.length - idx} · {p.duration}s {p.aspect_ratio}
                </button>
              ))}
            </div>
          )}
        </div>

        {activePrompt ? (
          <ReelPromptCard
            reelPrompt={activePrompt}
            showPostLink={false}
            onUpdated={(updated) =>
              setPrompts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
            }
            onRegenerated={(created) => {
              setPrompts((prev) => [created, ...prev])
              setActivePromptId(created.id)
              setReelPromptError(null)
            }}
            onDeleted={(deletedId) => {
              setPrompts((prev) => {
                const next = prev.filter((p) => p.id !== deletedId)
                if (activePromptId === deletedId) {
                  setActivePromptId(next[0]?.id || null)
                }
                return next
              })
            }}
          />
        ) : (
          !reelPromptError && (
            <Card className="p-6 text-center space-y-3">
              <Clapperboard className="h-8 w-8 text-fg-subtle mx-auto" />
              <div>
                <p className="text-sm font-semibold text-fg-primary">
                  No Reel Prompt linked yet
                </p>
                <p className="text-xs text-fg-muted mt-0.5">
                  Generate a complementary short-video prompt using this carousel&apos;s slides, caption, and CTA.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowNewPromptModal(true)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Generate Reel Prompt
              </Button>
            </Card>
          )
        )}
      </div>

      <GenerateReelPromptModal
        open={showNewPromptModal}
        onClose={() => setShowNewPromptModal(false)}
        post={post}
        navigateToResults={false}
        onGenerated={(created) => {
          setPrompts((prev) => [created, ...prev])
          setActivePromptId(created.id)
          setReelPromptError(null)
        }}
      />
    </div>
  )
}
