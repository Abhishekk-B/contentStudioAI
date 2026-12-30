import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Save,
  PenLine,
  Palette,
  Download,
  FileCode2,
  Trash2,
  Sparkles,
  FileArchive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CalendarClock,
  Maximize2,
  MessageSquare,
  Hash,
  Clapperboard,
} from 'lucide-react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Input,
  Textarea,
  Label,
  Modal,
  Skeleton,
  ErrorBanner,
} from '@/components/ui'
import { CopyButton } from '@/components/content/CopyButton'
import { buildAllDirectPosterPrompts } from '@/utils/promptBuilder'
import { HashtagsEditor } from '@/components/content/HashtagsEditor'
import { PromptPackModal } from '@/components/content/PromptPackModal'
import { GenerateReelPromptModal } from '@/components/reel/GenerateReelPromptModal'
import { SlideLiveCanvas } from '@/components/editor/SlideLiveCanvas'
import { EditorThumbnailsPanel } from '@/components/editor/EditorThumbnailsPanel'
import { EditorControlsPanel } from '@/components/editor/EditorControlsPanel'
import { ExportModal } from '@/components/editor/ExportModal'
import { useEditorStore } from '@/store/useEditorStore'
import { useUIStore } from '@/store/useUIStore'
import { contentService } from '@/services/contentService'
import { imageService, resolveMediaUrl } from '@/services/imageService'
import { renderService } from '@/services/renderService'
import { reelPromptService } from '@/services/reelPromptService'
import { exportService, toFilenameSlug } from '@/services/exportService'
import {
  POST_STATUS_CONFIG,
  ALLOWED_STATUS_TRANSITIONS,
} from '@/utils/constants'
import { formatDateTime } from '@/utils/formatters'
import { toast } from '@/store/useToastStore'
import { cn } from '@/utils/cn'

const STUDIO_STEPS = [
  { id: 'write', label: '1. Write', icon: PenLine },
  { id: 'design', label: '2. Visuals & Design', icon: Palette },
  { id: 'export', label: '3. Export', icon: Download },
]

function toLocalDatetimeInput(value) {
  const date = value ? new Date(value) : new Date(Date.now() + 24 * 3600 * 1000)
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function PostStudioPage() {
  const { postId } = useParams()
  const location = useLocation()
  const initialPost =
    location.state?.post && String(location.state.post.id) === String(postId)
      ? location.state.post
      : null

  return (
    <PostStudioWorkspace
      key={postId}
      postId={postId}
      initialPost={initialPost}
      justGenerated={Boolean(location.state?.justGenerated)}
    />
  )
}

function PostStudioWorkspace({ postId, initialPost, justGenerated }) {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const rawStep = searchParams.get('step')
  const step =
    rawStep === 'design' || rawStep === 'export' ? rawStep : 'write'

  const setApiStatus = useUIStore((s) => s.setApiStatus)

  const post = useEditorStore((s) => s.post)
  const slides = useEditorStore((s) => s.slides)
  const activeSlideIndex = useEditorStore((s) => s.activeSlideIndex)
  const styleConfig = useEditorStore((s) => s.styleConfig)
  const dirty = useEditorStore((s) => s.dirty)
  const hydratePost = useEditorStore((s) => s.hydratePost)
  const markSaved = useEditorStore((s) => s.markSaved)
  const setActiveSlideIndex = useEditorStore((s) => s.setActiveSlideIndex)
  const getEffectiveSlideStyle = useEditorStore((s) => s.getEffectiveSlideStyle)
  const getSlideBackgroundUrl = useEditorStore((s) => s.getSlideBackgroundUrl)

  const [meta, setMeta] = useState(() => ({
    title: initialPost?.title || '',
    topic: initialPost?.topic || '',
    hook: initialPost?.hook || '',
    caption: initialPost?.caption || '',
    call_to_action: initialPost?.call_to_action || '',
    hashtags: initialPost?.hashtags || [],
    niche: initialPost?.niche || '',
    audience: initialPost?.audience || '',
    image_style: initialPost?.image_style || '',
  }))
  const [metaDirty, setMetaDirty] = useState(false)

  const [loading, setLoading] = useState(!initialPost)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [rendering, setRendering] = useState(false)
  const [downloadingZip, setDownloadingZip] = useState(false)
  const [renderedGallery, setRenderedGallery] = useState(null)
  const [zoomRendered, setZoomRendered] = useState(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)

  const [showPromptPack, setShowPromptPack] = useState(false)
  const [showReelPromptModal, setShowReelPromptModal] = useState(false)
  const [linkedPrompts, setLinkedPrompts] = useState([])
  const [showExportModal, setShowExportModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [showScheduleModal, setShowScheduleModal] = useState(false)
  const [scheduleInput, setScheduleInput] = useState(() => toLocalDatetimeInput())

  const setStep = (nextStep) => {
    setSearchParams({ step: nextStep }, { replace: true })
  }

  useEffect(() => {
    let active = true

    const postPromise = initialPost
      ? Promise.resolve(initialPost)
      : contentService.getPostById(postId)

    Promise.all([
      postPromise,
      imageService.listImages({ post_id: Number(postId), limit: 50 }).catch(() => []),
      reelPromptService.listPrompts({ original_post_id: Number(postId), limit: 20 }).catch(() => []),
    ])
      .then(([postData, imageList, promptList]) => {
        if (!active) return
        hydratePost(postData, imageList)
        setLinkedPrompts(Array.isArray(promptList) ? promptList : [])
        setMeta({
          title: postData.title || '',
          topic: postData.topic || '',
          hook: postData.hook || '',
          caption: postData.caption || '',
          call_to_action: postData.call_to_action || '',
          hashtags: Array.isArray(postData.hashtags) ? postData.hashtags : [],
          niche: postData.niche || '',
          audience: postData.audience || '',
          image_style: postData.image_style || '',
        })
        setMetaDirty(false)
        setApiStatus('connected')
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Could not load this carousel.')
        if (!err.status) setApiStatus('offline')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [postId, initialPost, hydratePost, setApiStatus])

  const updateMetaField = (field, value) => {
    setMeta((prev) => ({ ...prev, [field]: value }))
    setMetaDirty(true)
  }

  const hasUnsaved = dirty || metaDirty

  const handleSaveAll = async ({ silent = false } = {}) => {
    if (!post) return null
    setSaving(true)
    try {
      const updated = await contentService.updatePost(post.id, {
        ...meta,
        slides,
      })
      markSaved(updated)
      setMetaDirty(false)
      if (!silent) toast.success('Saved!', 'All edits synced to PostgreSQL.')
      return updated
    } catch (err) {
      toast.error('Save failed', err.message)
      throw err
    } finally {
      setSaving(false)
    }
  }

  const buildRenderOptions = () => ({
    template: styleConfig.template,
    format: styleConfig.format,
    font: styleConfig.font,
    text_align: styleConfig.text_align,
    background_mode: styleConfig.background_mode,
    background_color: styleConfig.background_color || null,
    gradient_end_color: styleConfig.gradient_end_color || null,
    text_color: styleConfig.text_color || null,
    accent_color: styleConfig.accent_color || null,
    brand_handle: styleConfig.brand_handle,
    logo_placement: styleConfig.logo_placement,
    padding: Number(styleConfig.padding),
    show_page_number: styleConfig.show_page_number,
    show_text_overlay: styleConfig.show_text_overlay !== false,
    show_background_image: styleConfig.show_background_image !== false,
    use_ai_background_if_available: styleConfig.use_ai_background_if_available,
    overlay_opacity: styleConfig.overlay_opacity ?? 0.62,
  })

  const handleRenderCarousel = async () => {
    if (!post) return
    setRendering(true)
    try {
      if (hasUnsaved) await handleSaveAll({ silent: true })
      const result = await renderService.renderCarousel({
        post_id: post.id,
        options: buildRenderOptions(),
      })
      setRenderedGallery(result)
      toast.success(
        'All slides rendered!',
        `${result.total_slides} high-resolution PNG slides ready.`
      )
    } catch (err) {
      toast.error('Render failed', err.message)
    } finally {
      setRendering(false)
    }
  }

  const handleDownloadZip = async () => {
    if (!post) return
    setDownloadingZip(true)
    try {
      if (hasUnsaved) await handleSaveAll({ silent: true })
      const result = await exportService.downloadCarouselZip(
        {
          post_id: post.id,
          file_format: 'png',
          include_caption_txt: true,
          options: buildRenderOptions(),
        },
        `${toFilenameSlug(meta.topic || post.topic)}_carousel.zip`
      )
      toast.success('ZIP downloaded!', result.filename)
    } catch (err) {
      toast.error('ZIP export failed', err.message)
    } finally {
      setDownloadingZip(false)
    }
  }

  const handleStatusChange = async (targetStatus) => {
    if (!post) return
    if (targetStatus === 'scheduled') {
      setScheduleInput(toLocalDatetimeInput(post.scheduled_at))
      setShowScheduleModal(true)
      return
    }
    setUpdatingStatus(true)
    try {
      const updated = await contentService.updatePostStatus(post.id, {
        status: targetStatus,
      })
      markSaved({ ...updated, slides })
      toast.success('Status updated', `Post marked as ${updated.status}.`)
    } catch (err) {
      toast.error('Status update failed', err.message)
    } finally {
      setUpdatingStatus(false)
    }
  }

  const handleConfirmSchedule = async () => {
    const parsed = new Date(scheduleInput)
    if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
      toast.warning('Pick a future time', 'Scheduled time must be in the future.')
      return
    }
    setUpdatingStatus(true)
    try {
      const updated = await contentService.updatePostStatus(post.id, {
        status: 'scheduled',
        scheduled_at: parsed.toISOString(),
      })
      markSaved({ ...updated, slides })
      setShowScheduleModal(false)
      toast.success('Post scheduled', formatDateTime(updated.scheduled_at))
    } catch (err) {
      toast.error('Schedule failed', err.message)
    } finally {
      setUpdatingStatus(false)
    }
  }

  const handleDeletePost = async () => {
    if (!post) return
    setDeleting(true)
    try {
      await contentService.deletePost(post.id)
      toast.success('Post deleted', `Removed post #${post.id}.`)
      navigate('/library')
    } catch (err) {
      toast.error('Delete failed', err.message)
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-[520px] w-full rounded-xl" />
      </div>
    )
  }

  if (error || !post) {
    return (
      <div className="max-w-2xl mx-auto py-8 space-y-4">
        <ErrorBanner
          title="Could not open Post Studio"
          message={error || `Post #${postId} was not found.`}
        />
        <Button variant="secondary" size="sm" onClick={() => navigate('/library')}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Library
        </Button>
      </div>
    )
  }

  const statusCfg = POST_STATUS_CONFIG[post.status] || POST_STATUS_CONFIG.draft
  const allowedNext = ALLOWED_STATUS_TRANSITIONS[post.status] || []
  const activeSlide = slides[activeSlideIndex]
  const completeCaption = [
    meta.caption,
    meta.call_to_action ? `\n\n${meta.call_to_action}` : '',
    meta.hashtags?.length
      ? `\n\n${meta.hashtags.map((t) => (t.startsWith('#') ? t : `#${t}`)).join(' ')}`
      : '',
  ]
    .join('')
    .trim()

  return (
    <div className="space-y-5 pb-8">
      {/* Unified 3-Step Studio Bar */}
      <div className="sticky top-16 z-10 -mx-4 sm:-mx-6 px-4 sm:px-6 py-3 bg-canvas/90 backdrop-blur-md border-b border-border-subtle flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button variant="ghost" size="sm" onClick={() => navigate('/library')}>
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Library</span>
          </Button>
          <div className="h-4 w-px bg-border-subtle hidden sm:block" />
          <Badge variant={statusCfg.variant} dot dotClass={statusCfg.dotClass}>
            {statusCfg.label}
          </Badge>
          {hasUnsaved && (
            <Badge variant="warning" dot dotClass="bg-amber-400">
              Unsaved
            </Badge>
          )}
        </div>

        {/* Center 3-Step Navigation Pills */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-surface border border-border-subtle overflow-x-auto">
          {STUDIO_STEPS.map((s) => {
            const Icon = s.icon
            const active = step === s.id
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all',
                  active
                    ? 'brand-gradient-bg text-white shadow-xs'
                    : 'text-fg-muted hover:text-fg-primary hover:bg-surface-hover'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {s.label}
              </button>
            )
          })}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowPromptPack(true)}
            title="Open text-free background image prompts & JSON import"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Background Prompts</span>
          </Button>
          <CopyButton
            text={buildAllDirectPosterPrompts(
              { ...post, ...meta, slides },
              {
                style: meta.image_style || 'Modern technology',
                aspectRatio: styleConfig.format || '4:5',
                brandHandle: styleConfig.brand_handle || '@contentstudio.ai',
              }
            )}
            label="Poster Prompts"
            copiedLabel="Copied!"
            toastTitle="All poster prompts copied!"
            variant="ghost"
            size="sm"
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowReelPromptModal(true)}
            title="Generate a complementary AI Reel Prompt from this carousel"
          >
            <Clapperboard className="h-3.5 w-3.5 text-violet-400" />
            <span className="hidden xl:inline">Reel Prompt</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={!hasUnsaved}
            loading={saving}
            onClick={() => handleSaveAll()}
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </Button>
        </div>
      </div>

      {justGenerated && (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-4 py-3 flex items-center justify-between gap-3 text-xs text-emerald-300">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Carousel saved as draft (#{post.id}). Edit your text below, then click{' '}
            <strong>2. Visuals &amp; Design</strong> to pick templates and images.
          </span>
          <Button size="xs" variant="secondary" onClick={() => setStep('design')}>
            Next: Design →
          </Button>
        </div>
      )}

      {/* STEP 1: WRITE */}
      {step === 'write' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-5">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Carousel Copy</CardTitle>
                  <CardDescription>
                    Refine your title, topic, hook, and audience before designing slides.
                  </CardDescription>
                </div>
                <Button
                  variant="danger"
                  size="xs"
                  onClick={() => setShowDeleteModal(true)}
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="st-title">Title</Label>
                    <Input
                      id="st-title"
                      value={meta.title}
                      onChange={(e) => updateMetaField('title', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="st-topic">Topic</Label>
                    <Input
                      id="st-topic"
                      value={meta.topic}
                      onChange={(e) => updateMetaField('topic', e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <Label htmlFor="st-hook" className="mb-0">
                      Opening Hook
                    </Label>
                    <CopyButton text={meta.hook} label="Copy Hook" size="xs" />
                  </div>
                  <Textarea
                    id="st-hook"
                    rows={2}
                    value={meta.hook}
                    onChange={(e) => updateMetaField('hook', e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-violet-400" />
                  <div>
                    <CardTitle>Caption &amp; Call to Action</CardTitle>
                    <CardDescription>Ready to paste into Instagram</CardDescription>
                  </div>
                </div>
                <CopyButton
                  text={completeCaption}
                  label="Copy Full Caption"
                  toastTitle="Complete caption copied"
                  variant="secondary"
                  size="xs"
                />
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  rows={5}
                  value={meta.caption}
                  onChange={(e) => updateMetaField('caption', e.target.value)}
                />
                <div>
                  <Label htmlFor="st-cta">Call to Action</Label>
                  <Input
                    id="st-cta"
                    value={meta.call_to_action}
                    onChange={(e) =>
                      updateMetaField('call_to_action', e.target.value)
                    }
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-4 space-y-5">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Hash className="h-4 w-4 text-violet-400" />
                  <CardTitle>Hashtags</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <HashtagsEditor
                  tags={meta.hashtags}
                  onChange={(next) => updateMetaField('hashtags', next)}
                />
              </CardContent>
            </Card>

            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-fg-primary inline-flex items-center gap-1.5">
                  <Clapperboard className="h-3.5 w-3.5 text-violet-400" />
                  AI Reel Prompts
                </span>
                <Badge variant="neutral">{linkedPrompts.length}</Badge>
              </div>
              <p className="text-[11px] text-fg-muted leading-relaxed">
                Turn this carousel into a complementary copy-paste video prompt — without duplicating this post.
              </p>
              <div className="flex flex-col gap-2">
                <Button
                  variant="secondary"
                  size="xs"
                  className="w-full"
                  onClick={() => setShowReelPromptModal(true)}
                >
                  <Sparkles className="h-3 w-3" />
                  Generate Reel Prompt
                </Button>
                {linkedPrompts.length > 0 && (
                  <Button
                    variant="ghost"
                    size="xs"
                    className="w-full"
                    onClick={() => navigate(`/results/${post.id}`, { state: { post } })}
                  >
                    View {linkedPrompts.length} Linked{' '}
                    {linkedPrompts.length === 1 ? 'Prompt' : 'Prompts'} →
                  </Button>
                )}
              </div>
            </Card>

            <Card className="p-4 space-y-3">
              <p className="text-xs font-semibold text-fg-primary">
                Quick Step Guide
              </p>
              <p className="text-xs text-fg-muted leading-relaxed">
                Happy with your copy and caption? Move to{' '}
                <strong className="text-fg-secondary">Visuals &amp; Design</strong>{' '}
                to pick per-slide templates, upload backgrounds, and edit every slide live.
              </p>
              <Button
                variant="primary"
                size="sm"
                className="w-full"
                onClick={async () => {
                  if (hasUnsaved) await handleSaveAll({ silent: true })
                  setStep('design')
                }}
              >
                <Palette className="h-3.5 w-3.5" />
                Continue to Visuals &amp; Design →
              </Button>
            </Card>
          </div>
        </div>
      )}

      {/* STEP 2: VISUALS & DESIGN (3-Panel Studio) */}
      {step === 'design' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-h-[600px]">
            <div className="lg:col-span-3 xl:col-span-2">
              <EditorThumbnailsPanel />
            </div>

            <div className="lg:col-span-5 xl:col-span-6 flex flex-col items-center justify-center rounded-xl bg-surface-inset border border-border-subtle p-4 sm:p-8 relative">
              <div
                className="w-full flex flex-col items-center gap-4"
                style={{
                  maxWidth: styleConfig.format === '9:16' ? '300px' : '430px',
                }}
              >
                <div className="w-full flex items-center justify-center gap-3">
                  <Button
                    variant="secondary"
                    size="icon-sm"
                    disabled={activeSlideIndex === 0}
                    onClick={() => setActiveSlideIndex(activeSlideIndex - 1)}
                    className="rounded-full shrink-0"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>

                  <div className="flex-1 min-w-0">
                    <SlideLiveCanvas
                      slide={activeSlide}
                      index={activeSlideIndex}
                      total={slides.length}
                      styleConfig={getEffectiveSlideStyle(activeSlideIndex)}
                      backgroundImageUrl={getSlideBackgroundUrl(activeSlideIndex)}
                    />
                  </div>

                  <Button
                    variant="secondary"
                    size="icon-sm"
                    disabled={activeSlideIndex >= slides.length - 1}
                    onClick={() => setActiveSlideIndex(activeSlideIndex + 1)}
                    className="rounded-full shrink-0"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>

                <span className="text-xs font-mono text-fg-muted tabular-nums">
                  {String(activeSlideIndex + 1).padStart(2, '0')} /{' '}
                  {String(slides.length).padStart(2, '0')}
                </span>
              </div>
            </div>

            <div className="lg:col-span-4 xl:col-span-4">
              <EditorControlsPanel />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              variant="primary"
              size="md"
              onClick={async () => {
                if (hasUnsaved) await handleSaveAll({ silent: true })
                setStep('export')
              }}
            >
              <Download className="h-4 w-4" />
              Continue to Export →
            </Button>
          </div>
        </div>
      )}

      {/* STEP 3: EXPORT & FINISH */}
      {step === 'export' && (
        <div className="space-y-5">
          <Card className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-fg-primary">
                Render &amp; Export Your Carousel
              </h3>
              <p className="text-xs text-fg-muted mt-0.5">
                Renders every slide with its own saved template and attached background image via Pillow ({styleConfig.format}).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="secondary"
                size="sm"
                loading={rendering}
                onClick={handleRenderCarousel}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Render Preview PNGs
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowExportModal(true)}
              >
                <Download className="h-3.5 w-3.5" />
                PNG / JPG Options
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={downloadingZip}
                onClick={handleDownloadZip}
              >
                <FileArchive className="h-3.5 w-3.5" />
                Download All (ZIP)
              </Button>
            </div>
          </Card>

          {/* Status Workflow Bar */}
          {allowedNext.length > 0 && (
            <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-fg-muted">
                Current status:{' '}
                <strong className="text-fg-primary capitalize">{post.status}</strong>
                {post.scheduled_at && ` · Scheduled for ${formatDateTime(post.scheduled_at)}`}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {allowedNext.map((next) => (
                  <Button
                    key={next}
                    size="xs"
                    variant={next === 'approved' ? 'primary' : 'secondary'}
                    loading={updatingStatus}
                    onClick={() => handleStatusChange(next)}
                  >
                    Mark {POST_STATUS_CONFIG[next]?.label || next}
                  </Button>
                ))}
              </div>
            </Card>
          )}

          {/* Rendered Gallery (or Live Preview Strip) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
            {renderedGallery?.slides?.length
              ? renderedGallery.slides.map((item) => (
                  <button
                    key={item.file_path}
                    type="button"
                    onClick={() => setZoomRendered(item)}
                    className="group rounded-xl overflow-hidden border border-border-subtle bg-surface hover:border-violet-500/50 transition-all text-left"
                  >
                    <div className="relative bg-surface-inset overflow-hidden">
                      <img
                        src={resolveMediaUrl(item.image_url)}
                        alt={item.heading}
                        className="w-full h-auto"
                      />
                      <span className="absolute top-2 right-2 h-7 w-7 rounded-lg bg-black/60 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <Maximize2 className="h-3.5 w-3.5" />
                      </span>
                    </div>
                    <p className="text-[10px] font-mono text-fg-muted px-2 py-1.5 truncate">
                      Slide {String(item.slide_number).padStart(2, '0')} · {item.width}×{item.height}
                    </p>
                  </button>
                ))
              : slides.map((slide, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <SlideLiveCanvas
                      slide={slide}
                      index={idx}
                      total={slides.length}
                      styleConfig={getEffectiveSlideStyle(idx)}
                      backgroundImageUrl={getSlideBackgroundUrl(idx)}
                    />
                    <p className="text-[10px] font-mono text-fg-subtle text-center">
                      Slide {String(idx + 1).padStart(2, '0')} (Live)
                    </p>
                  </div>
                ))}
          </div>
        </div>
      )}

      {/* Modals */}
      <GenerateReelPromptModal
        open={showReelPromptModal}
        onClose={() => setShowReelPromptModal(false)}
        post={{ ...post, ...meta, slides }}
        onGenerated={(created) => setLinkedPrompts((prev) => [created, ...prev])}
      />

      <PromptPackModal
        open={showPromptPack}
        onClose={() => setShowPromptPack(false)}
        post={{ ...post, ...meta, slides }}
      />

      <ExportModal
        open={showExportModal}
        onClose={() => setShowExportModal(false)}
        post={{ ...post, ...meta, slides }}
        activeSlide={activeSlide}
        activeSlideIndex={activeSlideIndex}
        totalSlides={slides.length}
        styleConfig={getEffectiveSlideStyle(activeSlideIndex)}
        backgroundImageUrl={getSlideBackgroundUrl(activeSlideIndex)}
      />

      <Modal
        open={Boolean(zoomRendered)}
        onClose={() => setZoomRendered(null)}
        title={zoomRendered ? `Slide ${String(zoomRendered.slide_number).padStart(2, '0')} Rendered PNG` : ''}
        description={zoomRendered ? `${zoomRendered.width}×${zoomRendered.height}px` : ''}
        size="lg"
      >
        {zoomRendered && (
          <div className="flex justify-center bg-surface-inset rounded-xl p-2">
            <img
              src={resolveMediaUrl(zoomRendered.image_url)}
              alt={zoomRendered.heading}
              className="max-h-[65vh] w-auto object-contain rounded-lg"
            />
          </div>
        )}
      </Modal>

      <Modal
        open={showScheduleModal}
        onClose={() => setShowScheduleModal(false)}
        title="Schedule Carousel"
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setShowScheduleModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" loading={updatingStatus} onClick={handleConfirmSchedule}>
              <CalendarClock className="h-3.5 w-3.5" />
              Confirm
            </Button>
          </>
        }
      >
        <div>
          <Label htmlFor="studio-schedule">Date &amp; Time</Label>
          <Input
            id="studio-schedule"
            type="datetime-local"
            value={scheduleInput}
            onChange={(e) => setScheduleInput(e.target.value)}
          />
        </div>
      </Modal>

      <Modal
        open={showDeleteModal}
        onClose={deleting ? undefined : () => setShowDeleteModal(false)}
        title="Delete Carousel?"
        description={`Permanently delete post #${post.id}?`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" disabled={deleting} onClick={() => setShowDeleteModal(false)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" loading={deleting} onClick={handleDeletePost}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-xs text-fg-muted">This action cannot be undone.</p>
      </Modal>
    </div>
  )
}
