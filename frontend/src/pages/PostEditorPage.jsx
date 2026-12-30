import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Save,
  RotateCcw,
  Eye,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  GitCompareArrows,
  Download,
} from 'lucide-react'
import {
  Button,
  Badge,
  Modal,
  Skeleton,
  ErrorBanner,
} from '@/components/ui'
import { SlideLiveCanvas } from '@/components/editor/SlideLiveCanvas'
import { EditorThumbnailsPanel } from '@/components/editor/EditorThumbnailsPanel'
import { EditorControlsPanel } from '@/components/editor/EditorControlsPanel'
import { ExportModal } from '@/components/editor/ExportModal'
import { useEditorStore } from '@/store/useEditorStore'
import { contentService } from '@/services/contentService'
import { imageService, resolveMediaUrl } from '@/services/imageService'
import { renderService } from '@/services/renderService'
import { toast } from '@/store/useToastStore'

export function PostEditorPage() {
  const { postId } = useParams()
  return <PostEditorWorkspace key={postId} postId={postId} />
}

function PostEditorWorkspace({ postId }) {
  const navigate = useNavigate()

  const post = useEditorStore((s) => s.post)
  const slides = useEditorStore((s) => s.slides)
  const baselineSlides = useEditorStore((s) => s.baselineSlides)
  const activeSlideIndex = useEditorStore((s) => s.activeSlideIndex)
  const styleConfig = useEditorStore((s) => s.styleConfig)
  const getEffectiveSlideStyle = useEditorStore((s) => s.getEffectiveSlideStyle)
  const dirty = useEditorStore((s) => s.dirty)
  const hydratePost = useEditorStore((s) => s.hydratePost)
  const markSaved = useEditorStore((s) => s.markSaved)
  const setActiveSlideIndex = useEditorStore((s) => s.setActiveSlideIndex)
  const restoreAllSlides = useEditorStore((s) => s.restoreAllSlides)
  const getSlideBackgroundUrl = useEditorStore((s) => s.getSlideBackgroundUrl)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [rendering, setRendering] = useState(false)

  const [showCarouselPreview, setShowCarouselPreview] = useState(false)
  const [previewIdx, setPreviewIdx] = useState(0)
  const [showCompareModal, setShowCompareModal] = useState(false)
  const [showExportModal, setShowExportModal] = useState(false)
  const [renderedGallery, setRenderedGallery] = useState(null)

  useEffect(() => {
    let active = true

    Promise.all([
      contentService.getPostById(postId),
      imageService.listImages({ post_id: Number(postId), limit: 50 }).catch(() => []),
    ])
      .then(([postData, imageList]) => {
        if (!active) return
        hydratePost(postData, imageList)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Could not load post for visual editing.')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [postId, hydratePost])

  const handleSave = async () => {
    if (!post) return
    setSaving(true)
    try {
      const updated = await contentService.updatePost(post.id, { slides })
      markSaved(updated)
      toast.success('Slides saved', 'Carousel edits persisted to PostgreSQL.')
    } catch (err) {
      toast.error('Save failed', err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleRenderCarousel = async () => {
    if (!post) return
    setRendering(true)
    try {
      if (dirty) {
        const updated = await contentService.updatePost(post.id, { slides })
        markSaved(updated)
      }
      const result = await renderService.renderCarousel({
        post_id: post.id,
        options: {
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
          use_ai_background_if_available: styleConfig.use_ai_background_if_available,
          overlay_opacity: styleConfig.overlay_opacity,
        },
      })
      setRenderedGallery(result)
      toast.success(
        'Rendered high-res PNGs!',
        `${result.total_slides} slides rendered with Pillow (${result.format}).`
      )
    } catch (err) {
      toast.error('Render failed', err.message)
    } finally {
      setRendering(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-full rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Skeleton className="lg:col-span-2 h-[540px] rounded-xl" />
          <Skeleton className="lg:col-span-6 h-[540px] rounded-xl" />
          <Skeleton className="lg:col-span-4 h-[540px] rounded-xl" />
        </div>
      </div>
    )
  }

  if (error || !post) {
    return (
      <div className="max-w-2xl mx-auto py-8 space-y-4">
        <ErrorBanner
          title="Could not open Visual Editor"
          message={error || `Post #${postId} not found.`}
        />
        <Button variant="secondary" size="sm" onClick={() => navigate('/')}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Dashboard
        </Button>
      </div>
    )
  }

  const activeSlide = slides[activeSlideIndex]
  const baselineSlide = baselineSlides[activeSlideIndex]

  return (
    <div className="space-y-4 pb-6">
      {/* Top Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface border border-border-subtle px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/content/${post.id}`)}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Button>
          <div className="h-4 w-px bg-border-subtle hidden sm:block" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-fg-primary truncate max-w-[260px]">
              {post.title}
            </p>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono text-fg-subtle">
                {styleConfig.format}
              </span>
              {dirty ? (
                <Badge variant="warning" dot dotClass="bg-amber-400">
                  Unsaved
                </Badge>
              ) : (
                <Badge variant="success">Synced</Badge>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="xs"
            onClick={() => setShowCompareModal(true)}
          >
            <GitCompareArrows className="h-3.5 w-3.5" />
            Compare
          </Button>

          <Button
            variant="secondary"
            size="xs"
            onClick={() => {
              setPreviewIdx(activeSlideIndex)
              setShowCarouselPreview(true)
            }}
          >
            <Eye className="h-3.5 w-3.5" />
            Preview Carousel
          </Button>

          {dirty && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                restoreAllSlides()
                toast.info('Restored original slides', 'Reverted to last saved state.')
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore
            </Button>
          )}

          <Button
            variant="secondary"
            size="sm"
            disabled={!dirty}
            loading={saving}
            onClick={handleSave}
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={async () => {
              if (dirty) {
                await handleSave()
              }
              setShowExportModal(true)
            }}
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </Button>

          <Button
            variant="secondary"
            size="sm"
            loading={rendering}
            onClick={handleRenderCarousel}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Render PNGs
          </Button>
        </div>
      </div>

      {/* 3-Panel Canva-Inspired Editor Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-h-[600px]">
        {/* Left: Slide Thumbnails */}
        <div className="lg:col-span-3 xl:col-span-2">
          <EditorThumbnailsPanel />
        </div>

        {/* Center: Live Active Slide Canvas */}
        <div className="lg:col-span-5 xl:col-span-6 flex flex-col items-center justify-center rounded-xl bg-surface-inset border border-border-subtle p-4 sm:p-8 relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                'radial-gradient(circle, currentColor 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          />

          <div
            className="relative z-10 w-full flex flex-col items-center gap-4"
            style={{
              maxWidth: styleConfig.format === '9:16' ? '310px' : '440px',
            }}
          >
            <SlideLiveCanvas
              slide={activeSlide}
              index={activeSlideIndex}
              total={slides.length}
              styleConfig={getEffectiveSlideStyle(activeSlideIndex)}
              backgroundImageUrl={getSlideBackgroundUrl(activeSlideIndex)}
            />

            <div className="flex items-center gap-3">
              <Button
                variant="secondary"
                size="icon-sm"
                disabled={activeSlideIndex === 0}
                onClick={() => setActiveSlideIndex(activeSlideIndex - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-xs font-mono text-fg-muted tabular-nums">
                {String(activeSlideIndex + 1).padStart(2, '0')} /{' '}
                {String(slides.length).padStart(2, '0')}
              </span>
              <Button
                variant="secondary"
                size="icon-sm"
                disabled={activeSlideIndex >= slides.length - 1}
                onClick={() => setActiveSlideIndex(activeSlideIndex + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Right: Editing Controls */}
        <div className="lg:col-span-4 xl:col-span-4">
          <EditorControlsPanel />
        </div>
      </div>

      {/* Rendered PNG Output Modal */}
      <Modal
        open={Boolean(renderedGallery)}
        onClose={() => setRenderedGallery(null)}
        title="Rendered Carousel PNGs"
        description={
          renderedGallery
            ? `${renderedGallery.total_slides} slides rendered in ${renderedGallery.format} via Pillow (${renderedGallery.template}).`
            : ''
        }
        size="xl"
        footer={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setRenderedGallery(null)}
          >
            Done
          </Button>
        }
      >
        {renderedGallery && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {renderedGallery.slides.map((item) => (
              <div
                key={item.file_path}
                className="rounded-xl overflow-hidden border border-border-subtle bg-surface-inset"
              >
                <img
                  src={resolveMediaUrl(item.image_url)}
                  alt={item.heading}
                  className="w-full h-auto"
                />
                <p className="text-[10px] font-mono text-fg-muted px-2 py-1.5 truncate">
                  Slide {String(item.slide_number).padStart(2, '0')} · {item.width}×{item.height}
                </p>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Complete Carousel Swipe Preview Modal */}
      <Modal
        open={showCarouselPreview}
        onClose={() => setShowCarouselPreview(false)}
        title="Complete Carousel Preview"
        description={`Slide ${previewIdx + 1} of ${slides.length} · ${styleConfig.format}`}
        size="md"
      >
        <div className="flex flex-col items-center gap-3">
          <div className="w-full flex items-center justify-center gap-3 sm:gap-5">
            <Button
              variant="secondary"
              size="icon"
              disabled={previewIdx === 0}
              aria-label="Previous slide"
              onClick={() => setPreviewIdx((i) => Math.max(0, i - 1))}
              className="shrink-0 rounded-full"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>

            <div
              className="w-full"
              style={{
                maxWidth: styleConfig.format === '9:16' ? '240px' : '330px',
              }}
            >
              <SlideLiveCanvas
                slide={slides[previewIdx]}
                index={previewIdx}
                total={slides.length}
                styleConfig={getEffectiveSlideStyle(previewIdx)}
                backgroundImageUrl={getSlideBackgroundUrl(previewIdx)}
              />
            </div>

            <Button
              variant="secondary"
              size="icon"
              disabled={previewIdx >= slides.length - 1}
              aria-label="Next slide"
              onClick={() =>
                setPreviewIdx((i) => Math.min(slides.length - 1, i + 1))
              }
              className="shrink-0 rounded-full"
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>

          <div className="flex items-center gap-1.5">
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPreviewIdx(idx)}
                aria-label={`Preview slide ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === previewIdx
                    ? 'w-6 bg-violet-500'
                    : 'w-2 bg-border-strong hover:bg-fg-subtle'
                }`}
              />
            ))}
          </div>
        </div>
      </Modal>

      {/* Export PNG/JPG & ZIP Modal */}
      <ExportModal
        open={showExportModal}
        onClose={() => setShowExportModal(false)}
        post={post}
        activeSlide={activeSlide}
        activeSlideIndex={activeSlideIndex}
        totalSlides={slides.length}
        styleConfig={getEffectiveSlideStyle(activeSlideIndex)}
        backgroundImageUrl={getSlideBackgroundUrl(activeSlideIndex)}
      />

      {/* Compare Original vs Edited Modal */}
      <Modal
        open={showCompareModal}
        onClose={() => setShowCompareModal(false)}
        title={`Compare Slide ${String(activeSlideIndex + 1).padStart(2, '0')}`}
        description="Side-by-side comparison of the last saved version vs your current edit."
        size="lg"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border-subtle bg-surface-inset p-4 space-y-2">
            <Badge variant="neutral">Original Saved</Badge>
            {baselineSlide ? (
              <>
                <p className="text-sm font-semibold text-fg-primary">
                  {baselineSlide.heading}
                </p>
                <p className="text-xs text-fg-muted leading-relaxed">
                  {baselineSlide.content}
                </p>
              </>
            ) : (
              <p className="text-xs text-fg-subtle">Newly added slide</p>
            )}
          </div>
          <div className="rounded-xl border border-violet-500/30 bg-violet-500/8 p-4 space-y-2">
            <Badge variant="brand">Current Edit</Badge>
            <p className="text-sm font-semibold text-fg-primary">
              {activeSlide?.heading}
            </p>
            <p className="text-xs text-fg-secondary leading-relaxed">
              {activeSlide?.content}
            </p>
          </div>
        </div>
      </Modal>
    </div>
  )
}
