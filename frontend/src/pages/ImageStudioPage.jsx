import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ImagePlus,
  Sparkles,
  RefreshCw,
  Trash2,
  Maximize2,
  Layers,
  Loader2,
  Check,
  AlertTriangle,
  Wand2,
  Upload,
  FileCode2,
  Palette,
  ArrowRight,
  Search,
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
  Label,
  Textarea,
  Tabs,
  Modal,
  Skeleton,
  EmptyState,
  ErrorBanner,
} from '@/components/ui'
import {
  IMAGE_STYLE_PRESETS,
  ASPECT_RATIO_OPTIONS,
  IMAGE_PROVIDER_OPTIONS,
} from '@/data/imageOptions'
import { contentService } from '@/services/contentService'
import { imageService, resolveMediaUrl } from '@/services/imageService'
import { CopyButton } from '@/components/content/CopyButton'
import { PromptPackModal } from '@/components/content/PromptPackModal'
import {
  buildCoverImagePrompt,
  buildSlideImagePrompt,
} from '@/utils/promptBuilder'
import { formatDateTime } from '@/utils/formatters'
import { useUIStore } from '@/store/useUIStore'
import { toast } from '@/store/useToastStore'
import { cn } from '@/utils/cn'

function aspectBoxClass(ratio) {
  if (ratio === '1:1') return 'aspect-square'
  if (ratio === '9:16') return 'aspect-[9/16]'
  return 'aspect-[4/5]'
}

function getLatestBySlide(images) {
  const map = new Map()
  for (const img of images) {
    if (img.slide_number === null || img.slide_number === undefined) continue
    const existing = map.get(img.slide_number)
    if (!existing || new Date(img.created_at) > new Date(existing.created_at)) {
      map.set(img.slide_number, img)
    }
  }
  return map
}

export function ImageStudioPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const setApiStatus = useUIStore((s) => s.setApiStatus)
  const initialPostId = searchParams.get('postId') || ''

  const [mode, setMode] = useState('carousel')
  const [posts, setPosts] = useState([])
  const [loadingPosts, setLoadingPosts] = useState(true)
  const [selectedPostId, setSelectedPostId] = useState(initialPostId)

  const [style, setStyle] = useState('Modern technology')
  const [aspectRatio, setAspectRatio] = useState('4:5')
  const [provider, setProvider] = useState('openai')

  const [images, setImages] = useState([])
  const [loadingImages, setLoadingImages] = useState(false)
  const [error, setError] = useState(null)

  const [promptOverrides, setPromptOverrides] = useState({})
  const [standalonePrompt, setStandalonePrompt] = useState('')
  const [generatingSlot, setGeneratingSlot] = useState(null) // 'cover' | slideNumber | 'standalone'
  const [batchGenerating, setBatchGenerating] = useState(false)
  const [batchErrors, setBatchErrors] = useState([])

  const [previewImage, setPreviewImage] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [uploadingSlot, setUploadingSlot] = useState(null)
  const [bulkUploading, setBulkUploading] = useState(false)
  const [showPromptPack, setShowPromptPack] = useState(false)
  const [postSearch, setPostSearch] = useState('')
  const [postPickerOpen, setPostPickerOpen] = useState(false)

  // Load saved posts for the selector
  useEffect(() => {
    let active = true
    contentService
      .getPosts({ skip: 0, limit: 100 })
      .then((data) => {
        if (!active) return
        const list = Array.isArray(data) ? data : []
        setPosts(list)
        setApiStatus('connected')
        if (!selectedPostId && list.length > 0) {
          setSelectedPostId(String(list[0].id))
        }
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Could not load saved posts.')
        if (!err.status) setApiStatus('offline')
      })
      .finally(() => {
        if (!active) return
        setLoadingPosts(false)
      })
    return () => {
      active = false
    }
    // Only run on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fetchImages = useCallback(async (postId, currentMode) => {
    setLoadingImages(true)
    setError(null)
    try {
      const params =
        currentMode === 'carousel' && postId
          ? { post_id: Number(postId), limit: 100 }
          : { limit: 50 }
      const data = await imageService.listImages(params)
      setImages(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message || 'Failed to load generated images.')
    } finally {
      setLoadingImages(false)
    }
  }, [])

  useEffect(() => {
    if (mode === 'carousel' && !selectedPostId) {
      return
    }
    let active = true
    const params =
      mode === 'carousel' && selectedPostId
        ? { post_id: Number(selectedPostId), limit: 100 }
        : { limit: 50 }

    imageService
      .listImages(params)
      .then((data) => {
        if (!active) return
        setImages(Array.isArray(data) ? data : [])
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Failed to load generated images.')
      })
      .finally(() => {
        if (!active) return
        setLoadingImages(false)
      })

    return () => {
      active = false
    }
  }, [mode, selectedPostId])

  const selectedPost = useMemo(
    () => posts.find((p) => String(p.id) === String(selectedPostId)) || null,
    [posts, selectedPostId]
  )

  const filteredPickerPosts = useMemo(() => {
    const q = postSearch.trim().toLowerCase()
    if (!q) return posts
    return posts.filter((p) =>
      `#${p.id} ${p.title || ''} ${p.topic || ''} ${p.niche || ''}`
        .toLowerCase()
        .includes(q)
    )
  }, [posts, postSearch])

  const latestBySlide = useMemo(() => getLatestBySlide(images), [images])

  const standaloneImages = useMemo(
    () => images.filter((img) => img.post_id === null),
    [images]
  )

  const handlePostChange = (value) => {
    setSelectedPostId(value)
    setPromptOverrides({})
    setBatchErrors([])
    if (value) {
      setSearchParams({ postId: value }, { replace: true })
    } else {
      setSearchParams({}, { replace: true })
    }
  }

  const getSlotPrompt = (slideNumber) => {
    const overrideKey = `${selectedPostId}:${slideNumber}`
    if (promptOverrides[overrideKey] !== undefined) {
      return promptOverrides[overrideKey]
    }
    if (!selectedPost) return ''
    if (slideNumber === 0) {
      return `Cover visual for Instagram carousel titled '${selectedPost.title}'. Topic: ${selectedPost.topic}. Visual mood: ${selectedPost.image_style}.`
    }
    const slide = (selectedPost.slides || []).find(
      (s, i) => Number(s.slide_number ?? i + 1) === slideNumber
    )
    return slide?.visual_direction || slide?.heading || ''
  }

  const setSlotPrompt = (slideNumber, value) => {
    const key = `${selectedPostId}:${slideNumber}`
    setPromptOverrides((prev) => ({ ...prev, [key]: value }))
  }

  const handleGenerateSlot = async (slideNumber) => {
    if (!selectedPost) return
    const isCover = slideNumber === 0
    const customPrompt = getSlotPrompt(slideNumber).trim()

    setGeneratingSlot(isCover ? 'cover' : slideNumber)
    setError(null)

    try {
      const created = await imageService.generateImage({
        post_id: selectedPost.id,
        slide_number: isCover ? 0 : slideNumber,
        is_cover: isCover,
        prompt: customPrompt || undefined,
        style,
        aspect_ratio: aspectRatio,
        provider,
      })
      setImages((prev) => [created, ...prev])
      toast.success(
        isCover ? 'Cover image generated' : `Slide ${String(slideNumber).padStart(2, '0')} image generated`,
        `Saved (${created.width}×${created.height}) via ${created.model_used}.`
      )
    } catch (err) {
      toast.error('Image generation failed', err.message)
      setError(err.message)
    } finally {
      setGeneratingSlot(null)
    }
  }

  const handleGenerateAll = async () => {
    if (!selectedPost) return
    setBatchGenerating(true)
    setBatchErrors([])
    setError(null)

    try {
      const result = await imageService.generateCarouselImages({
        post_id: selectedPost.id,
        include_cover: true,
        style,
        aspect_ratio: aspectRatio,
        provider,
        overwrite_existing: true,
      })
      if (result.generated?.length) {
        setImages((prev) => [...result.generated, ...prev])
      }
      if (result.errors?.length) {
        setBatchErrors(result.errors)
        toast.warning(
          `Generated ${result.total_succeeded} of ${result.total_requested} images`,
          'Some slides encountered errors. Check details below.'
        )
      } else {
        toast.success(
          'Carousel images ready!',
          `Generated ${result.total_succeeded} images for "${selectedPost.title}".`
        )
      }
    } catch (err) {
      toast.error('Batch generation failed', err.message)
      setError(err.message)
    } finally {
      setBatchGenerating(false)
    }
  }

  const handleGenerateStandalone = async () => {
    const trimmed = standalonePrompt.trim()
    if (trimmed.length < 5) {
      toast.warning(
        'Enter a visual prompt',
        'Describe the background or illustration you want to generate.'
      )
      return
    }

    setGeneratingSlot('standalone')
    setError(null)
    try {
      const created = await imageService.generateImage({
        prompt: trimmed,
        style,
        aspect_ratio: aspectRatio,
        provider,
      })
      setImages((prev) => [created, ...prev])
      toast.success(
        'Image generated',
        `Saved (${created.width}×${created.height}) via ${created.model_used}.`
      )
    } catch (err) {
      toast.error('Image generation failed', err.message)
      setError(err.message)
    } finally {
      setGeneratingSlot(null)
    }
  }

  const handleBulkUpload = async (fileList) => {
    if (!selectedPost || !fileList?.length) return
    setBulkUploading(true)
    setError(null)
    try {
      const result = await imageService.uploadBulkImages({
        files: Array.from(fileList),
        postId: selectedPost.id,
        startWithCover: true,
        style,
        aspectRatio,
      })
      if (result.images?.length) {
        setImages((prev) => [...result.images, ...prev])
      }
      toast.success(
        `Uploaded ${result.total_uploaded} image(s)!`,
        'Auto-assigned to Cover & Slides in filename/sequence order.'
      )
    } catch (err) {
      setError(err.message)
      toast.error('Bulk upload failed', err.message)
    } finally {
      setBulkUploading(false)
    }
  }

  const handleUploadSlot = async (slideNumber, file) => {
    if (!selectedPost || !file) return
    setUploadingSlot(slideNumber)
    try {
      const created = await imageService.uploadManualImage({
        file,
        postId: selectedPost.id,
        slideNumber,
        prompt: getSlotPrompt(slideNumber) || 'Manually uploaded visual asset',
        style,
        aspectRatio,
      })
      setImages((prev) => [created, ...prev])
      toast.success(
        slideNumber === 0
          ? 'Cover image uploaded'
          : `Slide ${String(slideNumber).padStart(2, '0')} image uploaded`,
        `Saved (${created.width}×${created.height}) and attached to slide.`
      )
    } catch (err) {
      toast.error('Upload failed', err.message)
    } finally {
      setUploadingSlot(null)
    }
  }

  const handleDeleteImage = async (img) => {
    setDeletingId(img.id)
    try {
      await imageService.deleteImage(img.id)
      setImages((prev) => prev.filter((item) => item.id !== img.id))
      if (previewImage?.id === img.id) setPreviewImage(null)
      toast.success('Image deleted', 'Removed from PostgreSQL and local storage.')
    } catch (err) {
      toast.error('Delete failed', err.message)
    } finally {
      setDeletingId(null)
    }
  }

  const slideSlots = useMemo(() => {
    if (!selectedPost) return []
    const slides = (selectedPost.slides || []).map((slide, idx) => ({
      slideNumber: Number(slide.slide_number ?? idx + 1),
      label: `Slide ${String(slide.slide_number ?? idx + 1).padStart(2, '0')}`,
      heading: slide.heading || 'Untitled slide',
      isCover: false,
    }))
    return [
      {
        slideNumber: 0,
        label: 'Cover',
        heading: selectedPost.title,
        isCover: true,
      },
      ...slides,
    ]
  }, [selectedPost])

  const isBusy = batchGenerating || generatingSlot !== null

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight text-fg-primary">
              AI Image Studio
            </h2>
            <Badge variant="brand">Modular Visual Assets</Badge>
          </div>
          <p className="text-xs sm:text-sm text-fg-muted mt-0.5">
            Generate, copy prompts, or upload clean text-free background visuals for your carousel slides.
          </p>
        </div>

        <Tabs
          value={mode}
          onChange={setMode}
          tabs={[
            { value: 'carousel', label: 'Carousel Slides' },
            { value: 'standalone', label: 'Standalone Asset' },
          ]}
        />
      </div>

      {error && (
        <ErrorBanner
          title="Image Studio error"
          message={error}
          onRetry={() => fetchImages(selectedPostId, mode)}
        />
      )}

      {/* Shared Style, Ratio & Provider Controls */}
      <Card>
        <CardHeader className="pb-3">
          <div>
            <CardTitle>Prompt &amp; Generation Settings</CardTitle>
            <CardDescription>
              <strong>Image Style</strong> sets the art direction added to every copied/generated prompt.{' '}
              <strong>Aspect Ratio</strong> matches your Instagram slide size.{' '}
              <strong>Provider</strong> only affects automatic API generation (not manual uploads).
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Style Presets (9 required styles) */}
          <div>
            <Label className="mb-2">Image Style</Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-2">
              {IMAGE_STYLE_PRESETS.map((preset) => {
                const active = style === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isBusy}
                    onClick={() => setStyle(preset.id)}
                    className={cn(
                      'group rounded-xl p-2 border text-left transition-all duration-150',
                      active
                        ? 'border-violet-500/60 bg-violet-500/10 ring-1 ring-violet-500/30'
                        : 'border-border-subtle bg-surface-inset hover:border-border-default',
                      'disabled:opacity-60'
                    )}
                  >
                    <div
                      className={cn(
                        'h-7 w-full rounded-lg bg-gradient-to-br mb-1.5 relative flex items-center justify-end pr-1.5',
                        preset.swatch
                      )}
                    >
                      {active && (
                        <span className="h-4 w-4 rounded-full bg-black/55 text-white flex items-center justify-center">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-medium text-fg-primary truncate">
                      {preset.label}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Aspect Ratio + Provider */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
            <div>
              <Label className="mb-2">Aspect Ratio</Label>
              <div className="grid grid-cols-3 gap-2">
                {ASPECT_RATIO_OPTIONS.map((opt) => {
                  const active = aspectRatio === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() => setAspectRatio(opt.id)}
                      className={cn(
                        'flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all',
                        active
                          ? 'border-violet-500/50 bg-violet-500/10'
                          : 'border-border-subtle bg-surface-inset hover:border-border-default'
                      )}
                    >
                      <span
                        className={cn(
                          'rounded-xs border-2 shrink-0',
                          opt.boxClass,
                          active ? 'border-violet-400' : 'border-fg-subtle'
                        )}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-fg-primary truncate">
                          {opt.label}
                        </p>
                        <p className="text-[10px] font-mono text-fg-subtle">
                          {opt.dimensions}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <Label className="mb-2">AI Image Provider</Label>
              <div className="grid grid-cols-2 gap-2">
                {IMAGE_PROVIDER_OPTIONS.map((opt) => {
                  const active = provider === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() => setProvider(opt.id)}
                      className={cn(
                        'flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left transition-all',
                        active
                          ? 'border-violet-500/50 bg-violet-500/10'
                          : 'border-border-subtle bg-surface-inset hover:border-border-default'
                      )}
                    >
                      <span
                        className={cn('h-2.5 w-2.5 rounded-full shrink-0', opt.dotClass)}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-fg-primary">
                          {opt.label}
                        </p>
                        <p className="text-[10px] text-fg-subtle truncate">
                          {opt.hint}
                        </p>
                      </div>
                      {active && <Check className="h-3.5 w-3.5 text-violet-400" />}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {mode === 'carousel' ? (
        <div className="space-y-5">
          {/* Searchable Post Selector & Batch Actions */}
          <Card className="p-4 flex flex-col gap-3">
            <div className="w-full relative">
              <Label htmlFor="studio-post-search">Select Carousel Post</Label>
              {loadingPosts ? (
                <Skeleton className="h-9 w-full rounded-lg" />
              ) : (
                <div className="relative">
                  <button
                    type="button"
                    disabled={isBusy || posts.length === 0}
                    onClick={() => setPostPickerOpen((open) => !open)}
                    className="w-full h-9 rounded-lg bg-surface-inset border border-border-default hover:border-border-strong px-3 text-sm text-left flex items-center justify-between gap-2 transition-colors"
                  >
                    <span className="truncate text-fg-primary">
                      {selectedPost
                        ? `#${selectedPost.id} — ${selectedPost.title} (${selectedPost.slides?.length ?? 0} slides)`
                        : 'Select a carousel post...'}
                    </span>
                    <Search className="h-3.5 w-3.5 text-fg-subtle shrink-0" />
                  </button>

                  {postPickerOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl bg-surface-elevated border border-border-default studio-elevated p-2 space-y-2">
                      <Input
                        id="studio-post-search"
                        autoFocus
                        leftIcon={Search}
                        value={postSearch}
                        onChange={(e) => setPostSearch(e.target.value)}
                        placeholder="Search by #id, title, topic, or niche..."
                      />
                      <div className="max-h-60 overflow-y-auto divide-y divide-border-subtle">
                        {filteredPickerPosts.length === 0 ? (
                          <p className="text-xs text-fg-subtle py-4 text-center">
                            No posts match &quot;{postSearch}&quot;.
                          </p>
                        ) : (
                          filteredPickerPosts.map((post) => {
                            const active = String(post.id) === String(selectedPostId)
                            return (
                              <button
                                key={post.id}
                                type="button"
                                onClick={() => {
                                  handlePostChange(String(post.id))
                                  setPostPickerOpen(false)
                                  setPostSearch('')
                                }}
                                className={cn(
                                  'w-full text-left px-2.5 py-2 rounded-lg transition-colors flex items-center justify-between gap-2',
                                  active
                                    ? 'bg-violet-500/12 text-fg-primary'
                                    : 'hover:bg-surface-hover text-fg-secondary'
                                )}
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-medium truncate">
                                    #{post.id} — {post.title}
                                  </p>
                                  <p className="text-[10px] text-fg-subtle truncate">
                                    {post.topic} · {post.niche}
                                  </p>
                                </div>
                                <span className="text-[10px] font-mono text-fg-subtle shrink-0">
                                  {post.slides?.length ?? 0}s
                                </span>
                              </button>
                            )
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {selectedPost && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border-subtle">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/studio/${selectedPost.id}?step=design`)}
                  >
                    <Palette className="h-3.5 w-3.5" />
                    Use in Studio
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowPromptPack(true)}
                  >
                    <FileCode2 className="h-3.5 w-3.5" />
                    Prompt Pack
                  </Button>
                  <label
                    className={cn(
                      'inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg border border-border-default bg-surface-elevated text-fg-primary hover:bg-surface-hover transition-colors cursor-pointer',
                      bulkUploading && 'opacity-50 pointer-events-none'
                    )}
                    title="Upload multiple images or a .zip archive — auto-assigned to Cover & Slides"
                  >
                    <Upload className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {bulkUploading ? 'Uploading...' : 'Bulk Upload / ZIP'}
                    </span>
                    <input
                      type="file"
                      accept="image/*,.zip,application/zip"
                      multiple
                      className="sr-only"
                      onChange={(e) => {
                        if (e.target.files?.length) handleBulkUpload(e.target.files)
                        e.target.value = ''
                      }}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isBusy}
                    loading={generatingSlot === 'cover'}
                    onClick={() => handleGenerateSlot(0)}
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Generate Cover
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={isBusy}
                    loading={batchGenerating}
                    onClick={handleGenerateAll}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {batchGenerating
                      ? 'Generating All Slides...'
                      : `Generate All (${slideSlots.length})`}
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {batchErrors.length > 0 && (
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/8 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <AlertTriangle className="h-4 w-4" />
                Partial batch failures ({batchErrors.length})
              </div>
              <ul className="space-y-1 text-[11px] text-amber-200/80 list-disc pl-5">
                {batchErrors.map((err, idx) => (
                  <li key={`${err.slide_number}-${idx}`}>
                    {err.slide_number === 0
                      ? 'Cover'
                      : `Slide ${String(err.slide_number).padStart(2, '0')}`}
                    : {err.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!loadingPosts && posts.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No carousel posts found"
              description="Generate a carousel in Create Content first, or switch to Standalone Asset mode to create custom visuals."
            />
          ) : loadingImages ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Skeleton key={idx} className="h-96 rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {slideSlots.map((slot) => {
                const img = latestBySlide.get(slot.slideNumber)
                const isSlotGenerating =
                  generatingSlot === (slot.isCover ? 'cover' : slot.slideNumber) ||
                  batchGenerating

                return (
                  <Card key={slot.slideNumber} className="flex flex-col overflow-hidden">
                    {/* Image Preview Frame */}
                    <div
                      className={cn(
                        'relative w-full max-h-[300px] bg-surface-inset border-b border-border-subtle flex items-center justify-center overflow-hidden',
                        aspectBoxClass(img?.aspect_ratio || aspectRatio)
                      )}
                    >
                      {isSlotGenerating ? (
                        <div className="flex flex-col items-center gap-2 text-violet-400">
                          <Loader2 className="h-6 w-6 animate-spin" />
                          <span className="text-[11px] font-medium">
                            Generating visual...
                          </span>
                        </div>
                      ) : img ? (
                        <>
                          <img
                            src={resolveMediaUrl(img.image_url)}
                            alt={`${slot.label} visual`}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewImage(img)}
                              title="Preview full size"
                              className="h-7 w-7 rounded-lg bg-black/60 text-white hover:bg-black/80 flex items-center justify-center backdrop-blur-xs transition-colors"
                            >
                              <Maximize2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === img.id}
                              onClick={() => handleDeleteImage(img)}
                              title="Delete image"
                              className="h-7 w-7 rounded-lg bg-black/60 text-rose-300 hover:bg-rose-600/80 hover:text-white flex items-center justify-center backdrop-blur-xs transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/65 text-white backdrop-blur-xs">
                              {img.width}×{img.height}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/65 text-violet-200 backdrop-blur-xs capitalize">
                              {img.provider}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="text-center px-4">
                          <ImagePlus className="h-7 w-7 text-fg-subtle mx-auto mb-2" />
                          <p className="text-xs text-fg-muted">No image yet</p>
                          <p className="text-[10px] text-fg-subtle mt-0.5">
                            Click Generate below
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Slide Prompt & Action */}
                    <CardContent className="pt-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant={slot.isCover ? 'brand' : 'neutral'}>
                            {slot.label}
                          </Badge>
                          {img && (
                            <span className="text-[10px] text-fg-subtle truncate">
                              {img.style}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-fg-primary line-clamp-1">
                          {slot.heading}
                        </p>
                        <Textarea
                          rows={3}
                          disabled={isBusy}
                          value={getSlotPrompt(slot.slideNumber)}
                          onChange={(e) =>
                            setSlotPrompt(slot.slideNumber, e.target.value)
                          }
                          placeholder="Visual direction prompt..."
                          className="text-xs"
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-1.5">
                          <CopyButton
                            text={
                              slot.isCover
                                ? buildCoverImagePrompt(selectedPost, style, aspectRatio)
                                : buildSlideImagePrompt(
                                    selectedPost.slides?.[slot.slideNumber - 1] || {
                                      slide_number: slot.slideNumber,
                                      heading: slot.heading,
                                      visual_direction: getSlotPrompt(slot.slideNumber),
                                    },
                                    selectedPost,
                                    style,
                                    aspectRatio
                                  )
                            }
                            label="Copy Prompt"
                            toastTitle={`${slot.label} prompt copied`}
                            variant="secondary"
                            size="xs"
                            className="w-full"
                          />
                          <label
                            className={cn(
                              'inline-flex items-center justify-center gap-1.5 h-7 px-2.5 text-xs font-medium rounded-md border border-border-default bg-surface-elevated text-fg-primary hover:bg-surface-hover transition-colors cursor-pointer',
                              uploadingSlot === slot.slideNumber && 'opacity-50 pointer-events-none'
                            )}
                          >
                            <Upload className="h-3 w-3 shrink-0" />
                            <span>
                              {uploadingSlot === slot.slideNumber ? 'Uploading...' : 'Upload'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => {
                                const file = e.target.files?.[0]
                                if (file) handleUploadSlot(slot.slideNumber, file)
                                e.target.value = ''
                              }}
                            />
                          </label>
                        </div>

                        <Button
                          variant={img ? 'secondary' : 'primary'}
                          size="sm"
                          disabled={isBusy}
                          loading={isSlotGenerating && !batchGenerating}
                          onClick={() => handleGenerateSlot(slot.slideNumber)}
                          className="w-full"
                        >
                          {img ? (
                            <>
                              <RefreshCw className="h-3.5 w-3.5" />
                              Regenerate Image
                            </>
                          ) : (
                            <>
                              <ImagePlus className="h-3.5 w-3.5" />
                              Generate Image
                            </>
                          )}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      ) : (
        /* Standalone Asset Mode */
        <div className="space-y-6">
          <Card className="p-5 space-y-4">
            <div>
              <Label htmlFor="standalone-prompt" required>
                Custom Visual Prompt
              </Label>
              <Textarea
                id="standalone-prompt"
                rows={3}
                disabled={isBusy}
                value={standalonePrompt}
                onChange={(e) => setStandalonePrompt(e.target.value)}
                placeholder="e.g., Abstract glowing neural network nodes on a deep midnight canvas with subtle violet rim lighting"
              />
            </div>

            <div className="flex items-center justify-end">
              <Button
                variant="primary"
                size="md"
                loading={generatingSlot === 'standalone'}
                disabled={isBusy}
                onClick={handleGenerateStandalone}
              >
                <Sparkles className="h-4 w-4" />
                Generate Standalone Image
              </Button>
            </div>
          </Card>

          {loadingImages ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Skeleton key={idx} className="h-72 rounded-xl" />
              ))}
            </div>
          ) : standaloneImages.length === 0 ? (
            <EmptyState
              icon={ImagePlus}
              title="No standalone images yet"
              description="Write a visual prompt above and generate reusable carousel background assets."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {standaloneImages.map((img) => (
                <Card key={img.id} className="overflow-hidden flex flex-col">
                  <div className="relative aspect-[4/5] max-h-[280px] bg-surface-inset overflow-hidden">
                    <img
                      src={resolveMediaUrl(img.image_url)}
                      alt={img.image_prompt}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewImage(img)}
                        className="h-7 w-7 rounded-lg bg-black/60 text-white hover:bg-black/80 flex items-center justify-center"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === img.id}
                        onClick={() => handleDeleteImage(img)}
                        className="h-7 w-7 rounded-lg bg-black/60 text-rose-300 hover:bg-rose-600/80 hover:text-white flex items-center justify-center"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <CardContent className="pt-3 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="brand" className="capitalize">
                        {img.provider}
                      </Badge>
                      <span className="text-[10px] font-mono text-fg-subtle">
                        {img.width}×{img.height}
                      </span>
                    </div>
                    <p className="text-[11px] text-fg-muted line-clamp-2">
                      {img.image_prompt}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Prompt Pack Modal (synced with selected Image Style & Aspect Ratio!) */}
      <PromptPackModal
        key={`${selectedPost?.id ?? 'none'}-${style}-${aspectRatio}`}
        open={showPromptPack}
        onClose={() => setShowPromptPack(false)}
        post={selectedPost}
        defaultStyle={style}
        defaultAspectRatio={aspectRatio}
      />

      {/* Fullscreen Image Preview Modal */}
      <Modal
        open={Boolean(previewImage)}
        onClose={() => setPreviewImage(null)}
        title={
          previewImage
            ? previewImage.slide_number === 0
              ? 'Cover Visual Preview'
              : previewImage.slide_number
                ? `Slide ${String(previewImage.slide_number).padStart(2, '0')} Preview`
                : 'Generated Asset Preview'
            : ''
        }
        description={
          previewImage
            ? `${previewImage.provider.toUpperCase()} (${previewImage.model_used}) · ${previewImage.width}×${previewImage.height} · ${formatDateTime(
                previewImage.created_at
              )}`
            : ''
        }
        size="lg"
        footer={
          previewImage && (
            <>
              <Button
                variant="danger"
                size="sm"
                loading={deletingId === previewImage.id}
                onClick={() => handleDeleteImage(previewImage)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPreviewImage(null)}
              >
                Close
              </Button>
            </>
          )
        }
      >
        {previewImage && (
          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden border border-border-subtle bg-surface-inset flex items-center justify-center max-h-[55vh]">
              <img
                src={resolveMediaUrl(previewImage.image_url)}
                alt={previewImage.image_prompt}
                className="max-h-[55vh] w-auto object-contain"
              />
            </div>
            <div className="rounded-lg bg-surface-inset border border-border-subtle p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                Prompt Used
              </p>
              <p className="text-xs text-fg-secondary leading-relaxed">
                {previewImage.image_prompt}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
