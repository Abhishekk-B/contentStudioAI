import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Save,
  RotateCcw,
  Trash2,
  RefreshCw,
  CheckCircle2,
  Layers,
  Hash,
  MessageSquare,
  LayoutGrid,
  SlidersHorizontal,
  Image as ImageIcon,
  CalendarClock,
  Sparkles,
  AlertTriangle,
  ImagePlus,
  Palette,
  FileCode2,
} from 'lucide-react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Button,
  Input,
  Textarea,
  Label,
  Modal,
  Skeleton,
  ErrorBanner,
  Tabs,
} from '@/components/ui'
import { CopyButton } from '@/components/content/CopyButton'
import { SlideNavigator } from '@/components/content/SlideNavigator'
import { SlideEditorCard } from '@/components/content/SlideEditorCard'
import { HashtagsEditor } from '@/components/content/HashtagsEditor'
import { RegenerateModal } from '@/components/content/RegenerateModal'
import { PromptPackModal } from '@/components/content/PromptPackModal'
import { SlideLiveCanvas } from '@/components/editor/SlideLiveCanvas'
import {
  EDITOR_TEMPLATES,
  DEFAULT_EDITOR_STYLE,
  resolveSlideStyle,
} from '@/store/useEditorStore'
import { imageService } from '@/services/imageService'
import { buildSlideImagePrompt } from '@/utils/promptBuilder'
import { Select } from '@/components/ui'
import { contentService } from '@/services/contentService'
import {
  POST_STATUS_CONFIG,
  AI_PROVIDER_CONFIG,
  ALLOWED_STATUS_TRANSITIONS,
} from '@/utils/constants'
import { formatDateTime } from '@/utils/formatters'
import { toast } from '@/store/useToastStore'

const EDITABLE_FIELDS = [
  'title',
  'topic',
  'hook',
  'slides',
  'caption',
  'hashtags',
  'call_to_action',
  'image_style',
  'niche',
  'audience',
]

function clonePost(post) {
  if (!post) return null
  return {
    ...post,
    slides: Array.isArray(post.slides)
      ? post.slides.map((s) => ({ ...s }))
      : [],
    hashtags: Array.isArray(post.hashtags) ? [...post.hashtags] : [],
  }
}

function isSlideEqual(a, b) {
  if (!a || !b) return false
  return (
    (a.heading || '') === (b.heading || '') &&
    (a.content || '') === (b.content || '') &&
    (a.visual_direction || '') === (b.visual_direction || '')
  )
}

function computeDirtyFields(baseline, draft) {
  if (!baseline || !draft) return []
  const changed = []
  for (const field of EDITABLE_FIELDS) {
    if (JSON.stringify(baseline[field]) !== JSON.stringify(draft[field])) {
      changed.push(field)
    }
  }
  return changed
}

function toLocalDatetimeInput(value) {
  const date = value ? new Date(value) : new Date(Date.now() + 24 * 3600 * 1000)
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function ContentDetailPage() {
  const { postId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()

  const initialPost =
    location.state?.post && String(location.state.post.id) === String(postId)
      ? location.state.post
      : null

  return (
    <ContentDetailWorkspace
      key={postId}
      postId={postId}
      initialPost={initialPost}
      justGenerated={Boolean(location.state?.justGenerated)}
      navigate={navigate}
    />
  )
}

function ContentDetailWorkspace({
  postId,
  initialPost,
  justGenerated,
  navigate,
}) {
  const [baseline, setBaseline] = useState(() => clonePost(initialPost))
  const [draft, setDraft] = useState(() => clonePost(initialPost))
  const [loading, setLoading] = useState(!initialPost)
  const [error, setError] = useState(null)

  const [activeSlideIndex, setActiveSlideIndex] = useState(0)
  const [viewMode, setViewMode] = useState('focus') // 'focus' | 'grid'
  const [includeExtrasOnCopy, setIncludeExtrasOnCopy] = useState(true)

  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(false)

  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showRegenModal, setShowRegenModal] = useState(false)
  const [showPromptPack, setShowPromptPack] = useState(false)
  const [showScheduleModal, setShowScheduleModal] = useState(false)
  const [scheduleInput, setScheduleInput] = useState(() => toLocalDatetimeInput())
  const [attachedImages, setAttachedImages] = useState([])

  useEffect(() => {
    let active = true
    imageService
      .listImages({ post_id: Number(postId), limit: 30 })
      .then((list) => {
        if (!active) return
        setAttachedImages(Array.isArray(list) ? list : [])
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [postId])

  useEffect(() => {
    if (initialPost) return
    let active = true

    contentService
      .getPostById(postId)
      .then((data) => {
        if (!active) return
        const cloned = clonePost(data)
        setBaseline(cloned)
        setDraft(clonePost(cloned))
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Could not load this carousel post.')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [postId, initialPost])

  const dirtyFields = useMemo(
    () => computeDirtyFields(baseline, draft),
    [baseline, draft]
  )
  const hasUnsavedChanges = dirtyFields.length > 0

  const editedSlideIndices = useMemo(() => {
    const edited = new Set()
    if (!baseline || !draft) return edited
    const maxLen = Math.max(baseline.slides.length, draft.slides.length)
    for (let i = 0; i < maxLen; i += 1) {
      if (!isSlideEqual(baseline.slides[i], draft.slides[i])) {
        edited.add(i)
      }
    }
    return edited
  }, [baseline, draft])

  // Was the saved record previously modified after initial generation?
  const hasSavedEdits = useMemo(() => {
    if (!baseline?.created_at || !baseline?.updated_at) return false
    const diffMs =
      new Date(baseline.updated_at).getTime() -
      new Date(baseline.created_at).getTime()
    return diffMs > 5000
  }, [baseline])

  const updateField = (field, value) => {
    setDraft((prev) => ({ ...prev, [field]: value }))
  }

  const updateSlide = (index, partial) => {
    setDraft((prev) => {
      const nextSlides = prev.slides.map((slide, idx) =>
        idx === index ? { ...slide, ...partial } : slide
      )
      return { ...prev, slides: nextSlides }
    })
  }

  const restoreSlide = (index) => {
    if (!baseline?.slides[index]) return
    updateSlide(index, { ...baseline.slides[index] })
    toast.info(
      `Slide ${String(index + 1).padStart(2, '0')} restored`,
      'Reverted to the last saved version.'
    )
  }

  const handleDiscardAll = () => {
    setDraft(clonePost(baseline))
    toast.info('Changes discarded', 'Restored all fields to last saved version.')
  }

  const handleSaveChanges = async () => {
    if (!draft || !hasUnsavedChanges) return
    const payload = {}
    for (const field of dirtyFields) {
      payload[field] = draft[field]
    }

    setSaving(true)
    try {
      const updated = await contentService.updatePost(draft.id, payload)
      const cloned = clonePost(updated)
      setBaseline(cloned)
      setDraft(clonePost(cloned))
      toast.success(
        'Changes saved',
        `Updated ${dirtyFields.length} field${dirtyFields.length === 1 ? '' : 's'} in PostgreSQL.`
      )
    } catch (err) {
      toast.error('Save failed', err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDeletePost = async () => {
    if (!draft) return
    setDeleting(true)
    try {
      await contentService.deletePost(draft.id)
      toast.success('Post deleted', `Removed post #${draft.id} from PostgreSQL.`)
      navigate('/')
    } catch (err) {
      toast.error('Delete failed', err.message)
    } finally {
      setDeleting(false)
      setShowDeleteModal(false)
    }
  }

  const handleRegenerate = async (payload) => {
    setRegenerating(true)
    try {
      const created = await contentService.generateContent(payload)
      setShowRegenModal(false)
      toast.success(
        'New draft generated',
        `Opening regenerated carousel #${created.id}.`
      )
      navigate(`/content/${created.id}`, {
        state: { post: created, justGenerated: true },
      })
    } catch (err) {
      toast.error('Regeneration failed', err.message)
    } finally {
      setRegenerating(false)
    }
  }

  const handleStatusChange = async (targetStatus) => {
    if (!draft) return
    if (targetStatus === 'scheduled') {
      setScheduleInput(toLocalDatetimeInput(draft.scheduled_at))
      setShowScheduleModal(true)
      return
    }

    setUpdatingStatus(true)
    try {
      const updated = await contentService.updatePostStatus(draft.id, {
        status: targetStatus,
      })
      setBaseline((prev) => ({ ...prev, ...updated, slides: prev.slides, hashtags: prev.hashtags }))
      setDraft((prev) => ({
        ...prev,
        status: updated.status,
        scheduled_at: updated.scheduled_at,
        published_at: updated.published_at,
        publish_error: updated.publish_error,
        updated_at: updated.updated_at,
      }))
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
      toast.warning(
        'Pick a future time',
        'Scheduled publish time must be in the future.'
      )
      return
    }

    setUpdatingStatus(true)
    try {
      const updated = await contentService.updatePostStatus(draft.id, {
        status: 'scheduled',
        scheduled_at: parsed.toISOString(),
      })
      setBaseline((prev) => ({
        ...prev,
        status: updated.status,
        scheduled_at: updated.scheduled_at,
        updated_at: updated.updated_at,
      }))
      setDraft((prev) => ({
        ...prev,
        status: updated.status,
        scheduled_at: updated.scheduled_at,
        updated_at: updated.updated_at,
      }))
      setShowScheduleModal(false)
      toast.success('Post scheduled', `Queued for ${formatDateTime(updated.scheduled_at)}.`)
    } catch (err) {
      toast.error('Could not schedule post', err.message)
    } finally {
      setUpdatingStatus(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Skeleton className="lg:col-span-3 h-80 rounded-xl" />
          <Skeleton className="lg:col-span-9 h-80 rounded-xl" />
        </div>
      </div>
    )
  }

  if (error || !draft) {
    return (
      <div className="max-w-3xl mx-auto space-y-4 py-8">
        <ErrorBanner
          title="Could not load carousel post"
          message={error || `Post #${postId} was not found.`}
        />
        <Button variant="secondary" size="sm" onClick={() => navigate('/')}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Dashboard
        </Button>
      </div>
    )
  }

  const statusCfg = POST_STATUS_CONFIG[draft.status] || POST_STATUS_CONFIG.draft
  const providerCfg = AI_PROVIDER_CONFIG[draft.provider_used] || {
    label: draft.provider_used,
  }
  const allowedNext = ALLOWED_STATUS_TRANSITIONS[draft.status] || []

  const completeCaptionText = [
    draft.caption || '',
    includeExtrasOnCopy && draft.call_to_action ? `\n\n${draft.call_to_action}` : '',
    includeExtrasOnCopy && draft.hashtags?.length
      ? `\n\n${draft.hashtags
          .map((t) => (t.startsWith('#') ? t : `#${t}`))
          .join(' ')}`
      : '',
  ]
    .join('')
    .trim()

  return (
    <div className="space-y-6 pb-8">
      {/* Top Action Toolbar */}
      <div className="sticky top-16 z-10 -mx-4 sm:-mx-6 px-4 sm:px-6 py-3 bg-canvas/90 backdrop-blur-md border-b border-border-subtle flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button variant="ghost" size="sm" onClick={() => navigate('/')}>
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Dashboard</span>
          </Button>

          <div className="h-4 w-px bg-border-subtle hidden sm:block" />

          <Badge variant={statusCfg.variant} dot dotClass={statusCfg.dotClass}>
            {statusCfg.label}
          </Badge>

          {hasUnsavedChanges ? (
            <Badge variant="warning" dot dotClass="bg-amber-400">
              {dirtyFields.length} unsaved change
              {dirtyFields.length === 1 ? '' : 's'}
            </Badge>
          ) : hasSavedEdits ? (
            <Badge variant="info">Manually Edited</Badge>
          ) : (
            <Badge variant="neutral">Original AI Output</Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/editor/${draft.id}`)}
          >
            <Palette className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Visual Editor</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/images?postId=${draft.id}`)}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Image Studio</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowPromptPack(true)}
            title="Copy prompts for free manual creation"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Prompts</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowRegenModal(true)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Regenerate
          </Button>

          <Button
            variant="danger"
            size="sm"
            onClick={() => setShowDeleteModal(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Delete</span>
          </Button>

          {hasUnsavedChanges && (
            <Button
              variant="secondary"
              size="sm"
              disabled={saving}
              onClick={handleDiscardAll}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Discard
            </Button>
          )}

          <Button
            variant="primary"
            size="sm"
            disabled={!hasUnsavedChanges}
            loading={saving}
            onClick={handleSaveChanges}
          >
            <Save className="h-3.5 w-3.5" />
            Save Changes
          </Button>
        </div>
      </div>

      {/* Just-generated banner */}
      {justGenerated && (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-4 py-3 flex items-center gap-2.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Generated with <strong>{providerCfg.label}</strong> and saved as{' '}
            <code className="font-mono">draft</code> (#{draft.id}). Review, edit any slide or caption, copy text, and approve when ready.
          </span>
        </div>
      )}

      {/* Post Overview & Editable Core Details */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-start gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono text-fg-subtle">
                POST #{draft.id}
              </span>
              <Badge variant="brand">
                <Sparkles className="h-3 w-3" />
                {providerCfg.label}
              </Badge>
              <Badge variant="neutral">
                <Layers className="h-3 w-3" />
                {draft.slides.length} slides
              </Badge>
              {draft.scheduled_at && (
                <Badge variant="brand">
                  <CalendarClock className="h-3 w-3" />
                  {formatDateTime(draft.scheduled_at)}
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-fg-subtle">
              Created {formatDateTime(draft.created_at)}
              {hasSavedEdits && ` · Last edited ${formatDateTime(draft.updated_at)}`}
            </p>
          </div>

          {/* Quick Lifecycle Transitions */}
          {allowedNext.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {allowedNext.map((next) => (
                <Button
                  key={next}
                  size="xs"
                  variant={next === 'approved' ? 'primary' : next === 'failed' ? 'danger' : 'secondary'}
                  loading={updatingStatus}
                  onClick={() => handleStatusChange(next)}
                >
                  {POST_STATUS_CONFIG[next]?.label || next}
                </Button>
              ))}
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          {draft.publish_error && (
            <div className="flex items-start gap-2 rounded-lg bg-rose-500/10 border border-rose-500/20 px-3.5 py-2 text-xs text-rose-300">
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              <span>Last publish error: {draft.publish_error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="post-title">Post Title</Label>
              <Input
                id="post-title"
                value={draft.title || ''}
                onChange={(e) => updateField('title', e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="post-topic">Topic</Label>
              <Input
                id="post-topic"
                value={draft.topic || ''}
                onChange={(e) => updateField('topic', e.target.value)}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <Label htmlFor="post-hook" className="mb-0">
                Opening Hook
              </Label>
              <CopyButton
                text={draft.hook || ''}
                label="Copy Hook"
                toastTitle="Hook copied"
                size="xs"
              />
            </div>
            <Textarea
              id="post-hook"
              rows={2}
              value={draft.hook || ''}
              onChange={(e) => updateField('hook', e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="post-niche">Niche</Label>
              <Input
                id="post-niche"
                value={draft.niche || ''}
                onChange={(e) => updateField('niche', e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="post-audience">Target Audience</Label>
              <Input
                id="post-audience"
                value={draft.audience || ''}
                onChange={(e) => updateField('audience', e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="post-image-style">Image Style</Label>
              <Input
                id="post-image-style"
                value={draft.image_style || ''}
                onChange={(e) => updateField('image_style', e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Slides Workspace */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-fg-primary">
              Carousel Slides ({draft.slides.length})
            </h3>
            <p className="text-xs text-fg-muted">
              Navigate slide by slide to refine headings, copy, and visual directions.
            </p>
          </div>

          <Tabs
            value={viewMode}
            onChange={setViewMode}
            tabs={[
              {
                value: 'focus',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <SlidersHorizontal className="h-3 w-3" />
                    Focus Editor
                  </span>
                ),
              },
              {
                value: 'grid',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <LayoutGrid className="h-3 w-3" />
                    All Slides
                  </span>
                ),
              },
            ]}
          />
        </div>

        {viewMode === 'focus' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-3 xl:col-span-2">
              <SlideNavigator
                slides={draft.slides}
                activeIndex={activeSlideIndex}
                onSelect={setActiveSlideIndex}
                editedSlideIndices={editedSlideIndices}
              />
            </div>

            <div className="lg:col-span-5 xl:col-span-6">
              <SlideEditorCard
                slide={draft.slides[activeSlideIndex]}
                index={activeSlideIndex}
                total={draft.slides.length}
                isEdited={editedSlideIndices.has(activeSlideIndex)}
                onChange={(partial) => updateSlide(activeSlideIndex, partial)}
                onRestore={() => restoreSlide(activeSlideIndex)}
                onPrev={() => setActiveSlideIndex((i) => Math.max(0, i - 1))}
                onNext={() =>
                  setActiveSlideIndex((i) =>
                    Math.min(draft.slides.length - 1, i + 1)
                  )
                }
              />
            </div>

            {/* Live Slide Preview + Per-Slide Template Picker + Prompt Copy */}
            <div className="lg:col-span-4 xl:col-span-4">
              <Card className="p-4 space-y-3.5 lg:sticky lg:top-32">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
                    Live Slide Preview
                  </span>
                  <CopyButton
                    text={buildSlideImagePrompt(
                      draft.slides[activeSlideIndex],
                      draft,
                      draft.image_style
                    )}
                    label="Copy Prompt"
                    toastTitle="Slide image prompt copied"
                    variant="secondary"
                    size="xs"
                  />
                </div>

                <div className="max-w-[300px] mx-auto w-full">
                  <SlideLiveCanvas
                    slide={draft.slides[activeSlideIndex]}
                    index={activeSlideIndex}
                    total={draft.slides.length}
                    styleConfig={resolveSlideStyle(
                      DEFAULT_EDITOR_STYLE,
                      draft.slides[activeSlideIndex],
                      draft.image_style
                    )}
                    backgroundImageUrl={(() => {
                      const targetNum =
                        draft.slides[activeSlideIndex]?.slide_number ??
                        activeSlideIndex + 1
                      const match =
                        attachedImages.find((img) => img.slide_number === targetNum) ||
                        (targetNum === 1
                          ? attachedImages.find((img) => img.slide_number === 0)
                          : null)
                      return match?.image_url || null
                    })()}
                  />
                </div>

                <div>
                  <Label htmlFor="detail-slide-tpl">
                    Template for Slide {String(activeSlideIndex + 1).padStart(2, '0')}
                  </Label>
                  <Select
                    id="detail-slide-tpl"
                    value={
                      resolveSlideStyle(
                        DEFAULT_EDITOR_STYLE,
                        draft.slides[activeSlideIndex],
                        draft.image_style
                      ).template
                    }
                    onChange={(e) => {
                      const nextTpl = e.target.value
                      const preset = EDITOR_TEMPLATES[nextTpl]
                      const currentDesign =
                        draft.slides[activeSlideIndex]?.design || {}
                      updateSlide(activeSlideIndex, {
                        design: {
                          ...currentDesign,
                          template: nextTpl,
                          font: preset?.default_font || currentDesign.font,
                        },
                      })
                    }}
                  >
                    {Object.values(EDITOR_TEMPLATES).map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.is_dark ? 'Dark' : 'Light'})
                      </option>
                    ))}
                  </Select>
                  <p className="text-[10px] text-fg-subtle mt-1">
                    Each slide can use a different template. Click Save Changes to persist.
                  </p>
                </div>
              </Card>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {draft.slides.map((slide, idx) => {
              const slideLabel = String(slide.slide_number ?? idx + 1).padStart(
                2,
                '0'
              )
              const isEdited = editedSlideIndices.has(idx)
              const copyText = [
                `Slide ${slideLabel}: ${slide.heading || ''}`,
                '',
                slide.content || '',
                slide.visual_direction
                  ? `\nVisual direction: ${slide.visual_direction}`
                  : '',
              ]
                .join('\n')
                .trim()

              return (
                <Card key={slide.slide_number ?? idx} hover className="flex flex-col">
                  <CardHeader className="pb-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-violet-400">
                          Slide {slideLabel}
                        </span>
                        {isEdited && (
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                        )}
                      </div>
                      <CardTitle className="mt-1 line-clamp-2">
                        {slide.heading}
                      </CardTitle>
                    </div>
                    <CopyButton
                      text={copyText}
                      iconOnly
                      label={`Copy slide ${slideLabel}`}
                      toastTitle={`Slide ${slideLabel} copied`}
                    />
                  </CardHeader>

                  <CardContent className="flex-1 flex flex-col justify-between gap-3">
                    <p className="text-xs text-fg-secondary leading-relaxed">
                      {slide.content}
                    </p>
                    <div className="space-y-2.5">
                      <div className="rounded-lg bg-surface-inset border border-border-subtle p-2.5 flex items-start gap-2">
                        <ImageIcon className="h-3 w-3 text-fg-subtle mt-0.5 shrink-0" />
                        <p className="text-[10px] text-fg-muted line-clamp-2 leading-snug">
                          {slide.visual_direction}
                        </p>
                      </div>
                      <Button
                        variant="secondary"
                        size="xs"
                        className="w-full"
                        onClick={() => {
                          setActiveSlideIndex(idx)
                          setViewMode('focus')
                        }}
                      >
                        Edit Slide {slideLabel}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      {/* Caption, CTA & Hashtags */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-violet-400" />
              <div>
                <CardTitle>Instagram Caption &amp; CTA</CardTitle>
                <CardDescription>
                  Edit and copy the complete upload caption
                </CardDescription>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-fg-muted cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeExtrasOnCopy}
                  onChange={(e) => setIncludeExtrasOnCopy(e.target.checked)}
                  className="accent-violet-500 rounded"
                />
                Include CTA &amp; tags
              </label>
              <CopyButton
                text={completeCaptionText}
                label="Copy Caption"
                toastTitle="Complete caption copied"
                variant="secondary"
                size="xs"
              />
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="post-caption">Caption</Label>
              <Textarea
                id="post-caption"
                rows={5}
                value={draft.caption || ''}
                onChange={(e) => updateField('caption', e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="post-cta">Call to Action</Label>
              <Input
                id="post-cta"
                value={draft.call_to_action || ''}
                onChange={(e) => updateField('call_to_action', e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Hash className="h-4 w-4 text-violet-400" />
              <div>
                <CardTitle>Hashtags</CardTitle>
                <CardDescription>Add, remove, or copy all tags</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <HashtagsEditor
              tags={draft.hashtags}
              onChange={(nextTags) => updateField('hashtags', nextTags)}
            />
          </CardContent>
        </Card>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={showDeleteModal}
        onClose={deleting ? undefined : () => setShowDeleteModal(false)}
        title="Delete Carousel Post?"
        description={`This permanently deletes post #${draft.id} ("${draft.title}") from PostgreSQL.`}
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              disabled={deleting}
              onClick={() => setShowDeleteModal(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deleting}
              onClick={handleDeletePost}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Permanently
            </Button>
          </>
        }
      >
        <p className="text-xs text-fg-muted leading-relaxed">
          This action cannot be undone. If you only want a fresh variation, use{' '}
          <strong className="text-fg-secondary">Regenerate</strong> instead.
        </p>
      </Modal>

      {/* Manual Prompt Pack Modal */}
      <PromptPackModal
        open={showPromptPack}
        onClose={() => setShowPromptPack(false)}
        post={draft}
      />

      {/* Regenerate Modal */}
      <RegenerateModal
        key={draft.id}
        open={showRegenModal}
        onClose={() => setShowRegenModal(false)}
        post={draft}
        loading={regenerating}
        onConfirm={handleRegenerate}
      />

      {/* Schedule Modal */}
      <Modal
        open={showScheduleModal}
        onClose={() => setShowScheduleModal(false)}
        title="Schedule Carousel"
        description="Assign a future publishing date and time (used by Celery/Redis in a later phase)."
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowScheduleModal(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={updatingStatus}
              onClick={handleConfirmSchedule}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Confirm Schedule
            </Button>
          </>
        }
      >
        <div>
          <Label htmlFor="detail-schedule-input">Date &amp; Time</Label>
          <Input
            id="detail-schedule-input"
            type="datetime-local"
            value={scheduleInput}
            onChange={(e) => setScheduleInput(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  )
}
