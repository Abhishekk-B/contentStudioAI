import { useEffect, useMemo, useState } from 'react'
import {
  LayoutTemplate,
  Sparkles,
  Layers,
  Check,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Maximize2,
  Eye,
  Download,
  FileArchive,
} from 'lucide-react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Label,
  Input,
  Select,
  Modal,
  Skeleton,
  ErrorBanner,
} from '@/components/ui'
import { renderService } from '@/services/renderService'
import { ExportModal } from '@/components/editor/ExportModal'
import { exportService, toFilenameSlug } from '@/services/exportService'
import { contentService } from '@/services/contentService'
import { imageService, resolveMediaUrl } from '@/services/imageService'
import { useUIStore } from '@/store/useUIStore'
import { toast } from '@/store/useToastStore'
import { cn } from '@/utils/cn'

const ALIGN_OPTIONS = [
  { id: 'left', icon: AlignLeft, label: 'Left' },
  { id: 'center', icon: AlignCenter, label: 'Center' },
  { id: 'right', icon: AlignRight, label: 'Right' },
]

export function TemplatesPage() {
  const setApiStatus = useUIStore((s) => s.setApiStatus)
  const [options, setOptions] = useState(null)
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [selectedPostId, setSelectedPostId] = useState('')
  const [slideNumber, setSlideNumber] = useState(1)

  // Renderer customization state
  const [template, setTemplate] = useState('modern')
  const [format, setFormat] = useState('4:5')
  const [font, setFont] = useState('modern_sans')
  const [textAlign, setTextAlign] = useState('left')
  const [backgroundMode, setBackgroundMode] = useState('template')
  const [textColor, setTextColor] = useState('')
  const [accentColor, setAccentColor] = useState('')
  const [brandHandle, setBrandHandle] = useState('@contentstudio.ai')
  const [logoPlacement, setLogoPlacement] = useState('top-left')
  const [padding, setPadding] = useState(84)
  const [showPageNumber, setShowPageNumber] = useState(true)
  const [useAiBackground, setUseAiBackground] = useState(true)

  const [renderingSingle, setRenderingSingle] = useState(false)
  const [renderingAll, setRenderingAll] = useState(false)
  const [singleResult, setSingleResult] = useState(null)
  const [carouselResult, setCarouselResult] = useState(null)
  const [previewItem, setPreviewItem] = useState(null)
  const [showExportModal, setShowExportModal] = useState(false)
  const [downloadingZip, setDownloadingZip] = useState(false)
  const [attachedImages, setAttachedImages] = useState([])

  useEffect(() => {
    if (!selectedPostId) return
    let active = true
    imageService
      .listImages({ post_id: Number(selectedPostId), limit: 30 })
      .then((list) => {
        if (!active) return
        setAttachedImages(Array.isArray(list) ? list : [])
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [selectedPostId])

  useEffect(() => {
    let active = true
    Promise.all([
      renderService.getOptions(),
      contentService.getPosts({ skip: 0, limit: 100 }),
    ])
      .then(([opts, postList]) => {
        if (!active) return
        setOptions(opts)
        const list = Array.isArray(postList) ? postList : []
        setPosts(list)
        if (list.length > 0) {
          setSelectedPostId(String(list[0].id))
        }
        setApiStatus('connected')
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Could not load renderer options.')
        if (!err.status) setApiStatus('offline')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [setApiStatus])

  const selectedPost = useMemo(
    () => posts.find((p) => String(p.id) === String(selectedPostId)) || null,
    [posts, selectedPostId]
  )

  const activeTemplateObj = useMemo(
    () => options?.templates?.find((t) => t.id === template) || null,
    [options, template]
  )

  const buildStyleConfig = () => ({
    template,
    format,
    font,
    text_align: textAlign,
    background_mode: backgroundMode,
    text_color: textColor || null,
    accent_color: accentColor || null,
    brand_handle: brandHandle,
    logo_placement: logoPlacement,
    padding: Number(padding),
    show_page_number: showPageNumber,
    use_ai_background_if_available: useAiBackground,
  })

  const handleSelectTemplate = (tpl) => {
    setTemplate(tpl.id)
    setFont(tpl.default_font || 'modern_sans')
    setTextColor('')
    setAccentColor('')
  }

  const handleRenderSingle = async () => {
    setRenderingSingle(true)
    setError(null)
    try {
      const payload = selectedPost
        ? {
            post_id: selectedPost.id,
            slide_number: slideNumber,
            options: buildStyleConfig(),
          }
        : {
            slide_number: 1,
            total_slides: 6,
            heading: '7 FastAPI Patterns Every Dev Should Know',
            content:
              'Clean dependency injection, async SQLAlchemy sessions, and Pydantic v2 validation keep your backend fast and maintainable.',
            options: buildStyleConfig(),
          }

      const result = await renderService.renderSlide(payload)
      setSingleResult(result)
      toast.success(
        'Slide rendered',
        `${result.width}×${result.height} PNG ready via Pillow.`
      )
    } catch (err) {
      setError(err.message)
      toast.error('Render failed', err.message)
    } finally {
      setRenderingSingle(false)
    }
  }

  const handleRenderCarousel = async () => {
    if (!selectedPost) {
      toast.warning('Select a post', 'Choose a saved carousel post first.')
      return
    }
    setRenderingAll(true)
    setError(null)
    try {
      const result = await renderService.renderCarousel({
        post_id: selectedPost.id,
        options: buildStyleConfig(),
      })
      setCarouselResult(result)
      if (result.slides?.length) {
        setSingleResult(result.slides[0])
      }
      toast.success(
        'Carousel rendered!',
        `Created ${result.total_slides} high-resolution slides (${result.format}).`
      )
    } catch (err) {
      setError(err.message)
      toast.error('Carousel render failed', err.message)
    } finally {
      setRenderingAll(false)
    }
  }

  const handleQuickDownloadZip = async () => {
    if (!selectedPost) return
    setDownloadingZip(true)
    try {
      const result = await exportService.downloadCarouselZip(
        {
          post_id: selectedPost.id,
          file_format: 'png',
          include_caption_txt: true,
          options: buildStyleConfig(),
        },
        `${toFilenameSlug(selectedPost.topic)}_carousel.zip`
      )
      toast.success('ZIP downloaded', result.filename)
    } catch (err) {
      toast.error('ZIP download failed', err.message)
    } finally {
      setDownloadingZip(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight text-fg-primary">
              Carousel Design Templates
            </h2>
            <Badge variant="brand">Pillow Renderer</Badge>
          </div>
          <p className="text-xs sm:text-sm text-fg-muted mt-0.5">
            Works standalone with zero paid AI image APIs. Default template below applies to slides without their own per-slide style set in Visual Editor.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            loading={renderingSingle}
            disabled={renderingAll}
            onClick={handleRenderSingle}
          >
            <Eye className="h-3.5 w-3.5" />
            Render Slide
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={!selectedPost}
            onClick={() => setShowExportModal(true)}
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={renderingAll}
            disabled={renderingSingle || !selectedPost}
            onClick={handleRenderCarousel}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Render Full Carousel
          </Button>
        </div>
      </div>

      {error && <ErrorBanner title="Renderer error" message={error} />}

      {/* 7 Template Gallery */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <LayoutTemplate className="h-4 w-4 text-violet-400" />
          <h3 className="text-sm font-semibold text-fg-primary">
            Choose a Design Template ({options?.templates?.length || 0})
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {(options?.templates || []).map((tpl) => {
            const active = tpl.id === template
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectTemplate(tpl)}
                className={cn(
                  'group rounded-xl p-2.5 border text-left transition-all duration-150',
                  active
                    ? 'border-violet-500/60 bg-violet-500/10 ring-1 ring-violet-500/30'
                    : 'border-border-subtle bg-surface hover:border-border-default'
                )}
              >
                <div
                  className="h-20 w-full rounded-lg p-2.5 flex flex-col justify-between relative mb-2 border border-white/10"
                  style={{
                    background: `linear-gradient(135deg, ${tpl.bg} 0%, ${tpl.bg_end} 100%)`,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="h-1.5 w-6 rounded-full"
                      style={{ backgroundColor: tpl.accent }}
                    />
                    {active && (
                      <span className="h-4 w-4 rounded-full bg-violet-600 text-white flex items-center justify-center">
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </div>
                  <div className="space-y-1">
                    <div
                      className="h-1.5 w-4/5 rounded-full opacity-90"
                      style={{ backgroundColor: tpl.text }}
                    />
                    <div
                      className="h-1 w-3/5 rounded-full opacity-50"
                      style={{ backgroundColor: tpl.text }}
                    />
                  </div>
                </div>
                <p className="text-xs font-semibold text-fg-primary truncate">
                  {tpl.name}
                </p>
                <p className="text-[10px] text-fg-subtle line-clamp-1 mt-0.5">
                  {tpl.is_dark ? 'Dark theme' : 'Light theme'}
                </p>
              </button>
            )
          })}
        </div>
      </section>

      {/* Main Split: Controls + Rendered Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Controls */}
        <Card className="xl:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Design Controls</CardTitle>
              <CardDescription>
                {activeTemplateObj?.description || 'Customize layout, typography, and branding.'}
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Source Post & Slide */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <Label htmlFor="tpl-post-select">Source Carousel</Label>
                <Select
                  id="tpl-post-select"
                  value={selectedPostId}
                  onChange={(e) => {
                    setSelectedPostId(e.target.value)
                    setSlideNumber(1)
                    setCarouselResult(null)
                  }}
                >
                  <option value="">Sample preview text</option>
                  {posts.map((post) => (
                    <option key={post.id} value={String(post.id)}>
                      #{post.id} — {post.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="tpl-slide-select">Slide</Label>
                <Select
                  id="tpl-slide-select"
                  value={slideNumber}
                  disabled={!selectedPost}
                  onChange={(e) => setSlideNumber(Number(e.target.value))}
                >
                  {(selectedPost?.slides || [{ slide_number: 1 }]).map(
                    (s, idx) => {
                      const num = Number(s.slide_number ?? idx + 1)
                      return (
                        <option key={num} value={num}>
                          Slide {String(num).padStart(2, '0')}
                        </option>
                      )
                    }
                  )}
                </Select>
              </div>
            </div>

            {/* Format & Font */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="tpl-format">Instagram Format</Label>
                <Select
                  id="tpl-format"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                >
                  {(options?.formats || []).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.id} — {f.width} × {f.height}px
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="tpl-font">Typography</Label>
                <Select
                  id="tpl-font"
                  value={font}
                  onChange={(e) => setFont(e.target.value)}
                >
                  {(options?.fonts || []).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {/* Background Mode & Alignment */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="tpl-bg-mode">Background Mode</Label>
                <Select
                  id="tpl-bg-mode"
                  value={backgroundMode}
                  onChange={(e) => setBackgroundMode(e.target.value)}
                >
                  <option value="template">Template Default</option>
                  <option value="gradient">Custom Gradient</option>
                  <option value="solid">Solid Color</option>
                  <option value="ai_image">AI Image Overlay</option>
                </Select>
              </div>

              <div>
                <Label>Text Alignment</Label>
                <div className="grid grid-cols-3 gap-1.5">
                  {ALIGN_OPTIONS.map((opt) => {
                    const Icon = opt.icon
                    const active = textAlign === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTextAlign(opt.id)}
                        title={opt.label}
                        className={cn(
                          'h-9 rounded-lg border flex items-center justify-center transition-colors',
                          active
                            ? 'border-violet-500/60 bg-violet-500/15 text-violet-300'
                            : 'border-border-default bg-surface-inset text-fg-muted hover:text-fg-primary'
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Colors */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="tpl-text-color">Text Color Override</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="tpl-text-color"
                    type="color"
                    value={textColor || activeTemplateObj?.text || '#F8FAFC'}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="h-9 w-10 rounded-lg border border-border-default bg-surface-inset cursor-pointer"
                  />
                  <Input
                    value={textColor}
                    placeholder={activeTemplateObj?.text || '#F8FAFC'}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="tpl-accent-color">Accent Color Override</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="tpl-accent-color"
                    type="color"
                    value={accentColor || activeTemplateObj?.accent || '#8B5CF6'}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-9 w-10 rounded-lg border border-border-default bg-surface-inset cursor-pointer"
                  />
                  <Input
                    value={accentColor}
                    placeholder={activeTemplateObj?.accent || '#8B5CF6'}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Branding & Placement */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="tpl-brand">Brand / Handle</Label>
                <Input
                  id="tpl-brand"
                  value={brandHandle}
                  onChange={(e) => setBrandHandle(e.target.value)}
                  placeholder="@yourhandle"
                />
              </div>
              <div>
                <Label htmlFor="tpl-logo-pos">Logo Placement</Label>
                <Select
                  id="tpl-logo-pos"
                  value={logoPlacement}
                  onChange={(e) => setLogoPlacement(e.target.value)}
                >
                  {(options?.logo_placements || []).map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {/* Padding */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label htmlFor="tpl-padding" className="mb-0">
                  Safe Margin Padding
                </Label>
                <span className="text-[11px] font-mono text-violet-400 tabular-nums">
                  {padding}px
                </span>
              </div>
              <input
                id="tpl-padding"
                type="range"
                min={48}
                max={140}
                step={4}
                value={padding}
                onChange={(e) => setPadding(Number(e.target.value))}
                className="w-full accent-violet-500 cursor-pointer"
              />
            </div>

            {/* Toggles */}
            <div className="flex flex-wrap gap-4 pt-1 text-xs text-fg-secondary">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showPageNumber}
                  onChange={(e) => setShowPageNumber(e.target.checked)}
                  className="accent-violet-500 rounded"
                />
                Show page numbers
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={useAiBackground}
                  onChange={(e) => setUseAiBackground(e.target.checked)}
                  className="accent-violet-500 rounded"
                />
                Use AI images if attached
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Right: Server-Rendered Preview */}
        <Card className="xl:col-span-7 flex flex-col">
          <CardHeader>
            <div>
              <CardTitle>High-Resolution Preview</CardTitle>
              <CardDescription>
                {singleResult
                  ? `Rendered ${singleResult.width} × ${singleResult.height} PNG (${singleResult.template})`
                  : 'Click "Render Slide" to generate an actual Pillow PNG preview.'}
              </CardDescription>
            </div>
            {singleResult && (
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setPreviewItem(singleResult)}
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Zoom
              </Button>
            )}
          </CardHeader>

          <CardContent className="flex-1 flex flex-col items-center justify-center min-h-[420px]">
            {renderingSingle || renderingAll ? (
              <div className="text-center space-y-3">
                <Skeleton className="w-64 h-80 rounded-xl mx-auto" />
                <p className="text-xs text-fg-muted">
                  Rendering crisp typography with Pillow...
                </p>
              </div>
            ) : singleResult ? (
              <div className="w-full flex flex-col items-center gap-3">
                <div className="rounded-xl overflow-hidden border border-border-default bg-surface-inset shadow-lg max-h-[520px]">
                  <img
                    src={resolveMediaUrl(singleResult.image_url)}
                    alt={singleResult.heading}
                    className="max-h-[520px] w-auto object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Badge variant="brand">{singleResult.format}</Badge>
                  <Badge variant="neutral">
                    {singleResult.width}×{singleResult.height}
                  </Badge>
                  <Badge variant={singleResult.used_ai_background ? 'success' : 'neutral'}>
                    {singleResult.used_ai_background
                      ? 'AI Background + Pillow Text'
                      : 'Template Background + Pillow Text'}
                  </Badge>
                </div>
              </div>
            ) : (
              <div className="text-center max-w-sm space-y-3 py-12">
                <div className="h-12 w-12 rounded-xl bg-violet-500/12 border border-violet-500/20 text-violet-400 flex items-center justify-center mx-auto">
                  <Layers className="h-6 w-6" />
                </div>
                <p className="text-sm font-medium text-fg-primary">
                  Ready to render your first slide
                </p>
                <p className="text-xs text-fg-muted leading-relaxed">
                  Pick any template, adjust colors or typography, and click{' '}
                  <strong>Render Slide</strong> or <strong>Render Full Carousel</strong>.
                </p>
                <Button variant="primary" size="sm" onClick={handleRenderSingle}>
                  <Eye className="h-3.5 w-3.5" />
                  Render Preview Slide
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Rendered Carousel Gallery */}
      {carouselResult?.slides?.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-fg-primary">
              Rendered Carousel ({carouselResult.total_slides} slides · {carouselResult.format})
            </h3>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="xs"
                onClick={() => setShowExportModal(true)}
              >
                <Download className="h-3.5 w-3.5" />
                PNG / JPG Options
              </Button>
              <Button
                variant="primary"
                size="xs"
                loading={downloadingZip}
                onClick={handleQuickDownloadZip}
              >
                <FileArchive className="h-3.5 w-3.5" />
                Download All (ZIP)
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
            {carouselResult.slides.map((item) => (
              <button
                key={item.file_path}
                type="button"
                onClick={() => {
                  setSingleResult(item)
                  setPreviewItem(item)
                }}
                className="group rounded-xl overflow-hidden border border-border-subtle bg-surface hover:border-violet-500/50 transition-all text-left"
              >
                <div className="bg-surface-inset overflow-hidden">
                  <img
                    src={resolveMediaUrl(item.image_url)}
                    alt={item.heading}
                    className="w-full h-auto object-cover group-hover:scale-[1.02] transition-transform"
                  />
                </div>
                <div className="p-2">
                  <p className="text-[10px] font-mono text-violet-400">
                    SLIDE {String(item.slide_number).padStart(2, '0')}
                  </p>
                  <p className="text-[11px] text-fg-secondary truncate">
                    {item.heading}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Export PNG/JPG & ZIP Modal */}
      {selectedPost && (
        <ExportModal
          open={showExportModal}
          onClose={() => setShowExportModal(false)}
          post={selectedPost}
          activeSlide={
            (selectedPost.slides || []).find(
              (s, idx) => Number(s.slide_number ?? idx + 1) === slideNumber
            ) || selectedPost.slides?.[0]
          }
          activeSlideIndex={Math.max(0, slideNumber - 1)}
          totalSlides={selectedPost.slides?.length || 1}
          styleConfig={buildStyleConfig()}
          backgroundImageUrl={(() => {
            if (!useAiBackground) return null
            if (backgroundMode === 'solid' || backgroundMode === 'gradient') {
              return null
            }
            const match =
              attachedImages.find((img) => img.slide_number === slideNumber) ||
              (slideNumber === 1
                ? attachedImages.find((img) => img.slide_number === 0)
                : null)
            return match?.image_url || null
          })()}
        />
      )}

      {/* Zoom Modal */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem ? `Slide ${String(previewItem.slide_number).padStart(2, '0')} — ${previewItem.heading}` : ''}
        description={
          previewItem
            ? `${previewItem.width} × ${previewItem.height}px · ${previewItem.template}`
            : ''
        }
        size="lg"
      >
        {previewItem && (
          <div className="flex justify-center bg-surface-inset rounded-xl p-2">
            <img
              src={resolveMediaUrl(previewItem.image_url)}
              alt={previewItem.heading}
              className="max-h-[65vh] w-auto object-contain rounded-lg"
            />
          </div>
        )}
      </Modal>
    </div>
  )
}
