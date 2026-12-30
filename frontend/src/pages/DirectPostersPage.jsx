import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Sparkles,
  Upload,
  FileArchive,
  Search,
  Trash2,
  Maximize2,
  ImagePlus,
  Layers,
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
  EmptyState,
  ErrorBanner,
} from '@/components/ui'
import { CopyButton } from '@/components/content/CopyButton'
import {
  IMAGE_STYLE_PRESETS,
  ASPECT_RATIO_OPTIONS,
} from '@/data/imageOptions'
import { contentService } from '@/services/contentService'
import { imageService, resolveMediaUrl } from '@/services/imageService'
import { toFilenameSlug } from '@/services/exportService'
import {
  buildAllDirectPosterPrompts,
  buildDirectPosterPrompt,
} from '@/utils/promptBuilder'
import { useUIStore } from '@/store/useUIStore'
import { toast } from '@/store/useToastStore'
import { cn } from '@/utils/cn'

const POSTER_STYLE_TAG = 'Direct AI Poster'

export function DirectPostersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const brandKit = useUIStore((s) => s.brandKit)
  const setApiStatus = useUIStore((s) => s.setApiStatus)

  const [posts, setPosts] = useState([])
  const [loadingPosts, setLoadingPosts] = useState(true)
  const [selectedPostId, setSelectedPostId] = useState(searchParams.get('postId') || '')
  const [postSearch, setPostSearch] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)

  const [style, setStyle] = useState('Modern technology')
  const [aspectRatio, setAspectRatio] = useState(brandKit?.defaultFormat || '4:5')
  const [brandHandle, setBrandHandle] = useState(brandKit?.handle || '@contentstudio.ai')
  const [provider, setProvider] = useState('openai')

  const [images, setImages] = useState([])
  const [loadingImages, setLoadingImages] = useState(false)
  const [bulkUploading, setBulkUploading] = useState(false)
  const [uploadingSlot, setUploadingSlot] = useState(null)
  const [generatingSlot, setGeneratingSlot] = useState(null)
  const [downloadingZip, setDownloadingZip] = useState(false)
  const [previewImg, setPreviewImg] = useState(null)
  const [error, setError] = useState(null)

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
        setError(err.message || 'Could not load posts.')
        if (!err.status) setApiStatus('offline')
      })
      .finally(() => {
        if (!active) return
        setLoadingPosts(false)
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!selectedPostId) return
    let active = true
    imageService
      .listImages({ post_id: Number(selectedPostId), limit: 100 })
      .then((list) => {
        if (!active) return
        setImages(Array.isArray(list) ? list : [])
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Could not load saved posters.')
      })
      .finally(() => {
        if (!active) return
        setLoadingImages(false)
      })
    return () => {
      active = false
    }
  }, [selectedPostId])

  const selectedPost = useMemo(
    () => posts.find((p) => String(p.id) === String(selectedPostId)) || null,
    [posts, selectedPostId]
  )

  const filteredPosts = useMemo(() => {
    const q = postSearch.trim().toLowerCase()
    if (!q) return posts
    return posts.filter((p) =>
      `#${p.id} ${p.title || ''} ${p.topic || ''} ${p.niche || ''}`
        .toLowerCase()
        .includes(q)
    )
  }, [posts, postSearch])

  const latestBySlide = useMemo(() => {
    const map = new Map()
    for (const img of images) {
      if (img.slide_number === null || img.slide_number === undefined) continue
      const existing = map.get(img.slide_number)
      if (!existing || new Date(img.created_at) > new Date(existing.created_at)) {
        map.set(img.slide_number, img)
      }
    }
    return map
  }, [images])

  const slots = useMemo(() => {
    if (!selectedPost) return []
    const slides = selectedPost.slides || []
    return [
      { slideNumber: 0, label: 'Cover', isCover: true, slide: null, index: 0, total: slides.length },
      ...slides.map((slide, index) => ({
        slideNumber: Number(slide.slide_number ?? index + 1),
        label: `Slide ${String(slide.slide_number ?? index + 1).padStart(2, '0')}`,
        isCover: false,
        slide,
        index,
        total: slides.length,
      })),
    ]
  }, [selectedPost])

  const handleBulkUpload = async (fileList) => {
    if (!selectedPost || !fileList?.length) return
    setBulkUploading(true)
    setError(null)
    try {
      const result = await imageService.uploadBulkImages({
        files: Array.from(fileList),
        postId: selectedPost.id,
        startWithCover: true,
        style: `${POSTER_STYLE_TAG} (${style})`,
        aspectRatio,
      })
      if (result.images?.length) {
        setImages((prev) => [...result.images, ...prev])
      }
      if (result.errors?.length) {
        toast.warning(
          `Uploaded ${result.total_uploaded} posters`,
          `${result.errors.length} file(s) skipped.`
        )
      } else {
        toast.success(
          `Uploaded ${result.total_uploaded} poster(s)!`,
          'Auto-assigned to Cover & Slides in order.'
        )
      }
    } catch (err) {
      setError(err.message)
      toast.error('Bulk upload failed', err.message)
    } finally {
      setBulkUploading(false)
    }
  }

  const handleSingleUpload = async (slot, file) => {
    if (!selectedPost || !file) return
    setUploadingSlot(slot.slideNumber)
    try {
      const prompt = buildDirectPosterPrompt(slot.slide, selectedPost, {
        style,
        aspectRatio,
        brandHandle,
        index: slot.index,
        total: slot.total,
        isCover: slot.isCover,
      })
      const created = await imageService.uploadManualImage({
        file,
        postId: selectedPost.id,
        slideNumber: slot.slideNumber,
        prompt,
        style: `${POSTER_STYLE_TAG} (${style})`,
        aspectRatio,
      })
      setImages((prev) => [created, ...prev])
      toast.success(`${slot.label} poster saved!`)
    } catch (err) {
      toast.error('Upload failed', err.message)
    } finally {
      setUploadingSlot(null)
    }
  }

  const handleGenerateDirect = async (slot) => {
    if (!selectedPost) return
    setGeneratingSlot(slot.slideNumber)
    setError(null)
    try {
      const prompt = buildDirectPosterPrompt(slot.slide, selectedPost, {
        style,
        aspectRatio,
        brandHandle,
        index: slot.index,
        total: slot.total,
        isCover: slot.isCover,
      })
      const created = await imageService.generateImage({
        post_id: selectedPost.id,
        slide_number: slot.slideNumber,
        is_cover: slot.isCover,
        prompt,
        style,
        aspect_ratio: aspectRatio,
        provider,
      })
      setImages((prev) => [created, ...prev])
      toast.success(`${slot.label} generated via ${provider}!`)
    } catch (err) {
      setError(err.message)
      toast.error('Generation failed', err.message)
    } finally {
      setGeneratingSlot(null)
    }
  }

  const handleDelete = async (img) => {
    try {
      await imageService.deleteImage(img.id)
      setImages((prev) => prev.filter((item) => item.id !== img.id))
      if (previewImg?.id === img.id) setPreviewImg(null)
      toast.success('Poster deleted')
    } catch (err) {
      toast.error('Delete failed', err.message)
    }
  }

  const handleDownloadZip = async () => {
    if (!selectedPost) return
    setDownloadingZip(true)
    try {
      const result = await imageService.downloadPostImagesZip(
        selectedPost.id,
        `${toFilenameSlug(selectedPost.topic)}_posters.zip`
      )
      toast.success('Ready-to-post ZIP downloaded!', result.filename)
    } catch (err) {
      toast.error('ZIP download failed', err.message)
    } finally {
      setDownloadingZip(false)
    }
  }

  const allPromptsText = selectedPost
    ? buildAllDirectPosterPrompts(selectedPost, {
        style,
        aspectRatio,
        brandHandle,
      })
    : ''

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight text-fg-primary">
              Direct AI Posters (With Text)
            </h2>
            <Badge variant="brand">Ready to Post</Badge>
          </div>
          <p className="text-xs sm:text-sm text-fg-muted mt-0.5">
            Copy all slide prompts (including exact heading, body &amp; handle) into Gemini/ChatGPT, bulk-upload the finished images or ZIP, and download anytime to post on Instagram.
          </p>
        </div>
      </div>

      {error && <ErrorBanner title="Direct Posters error" message={error} />}

      {/* Settings + Post Picker */}
      <Card className="p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <Label htmlFor="dp-style">Series Style</Label>
            <Select
              id="dp-style"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
            >
              {IMAGE_STYLE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="dp-ratio">Aspect Ratio</Label>
            <Select
              id="dp-ratio"
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value)}
            >
              {ASPECT_RATIO_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} ({opt.dimensions})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="dp-handle">Brand Handle</Label>
            <Input
              id="dp-handle"
              value={brandHandle}
              onChange={(e) => setBrandHandle(e.target.value)}
              placeholder="@yourhandle"
            />
          </div>
        </div>

        {/* Searchable Post Picker */}
        <div className="relative">
          <Label>Select Carousel Post</Label>
          {loadingPosts ? (
            <Skeleton className="h-9 w-full rounded-lg" />
          ) : (
            <div className="relative">
              <button
                type="button"
                onClick={() => setPickerOpen((prev) => !prev)}
                className="w-full h-9 rounded-lg bg-surface-inset border border-border-default hover:border-border-strong px-3 text-sm text-left flex items-center justify-between gap-2"
              >
                <span className="truncate text-fg-primary">
                  {selectedPost
                    ? `#${selectedPost.id} — ${selectedPost.title} (${selectedPost.slides?.length ?? 0} slides)`
                    : 'Choose a saved post...'}
                </span>
                <Search className="h-3.5 w-3.5 text-fg-subtle shrink-0" />
              </button>

              {pickerOpen && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl bg-surface-elevated border border-border-default studio-elevated p-2 space-y-2">
                  <Input
                    autoFocus
                    leftIcon={Search}
                    value={postSearch}
                    onChange={(e) => setPostSearch(e.target.value)}
                    placeholder="Search by #id, title, topic..."
                  />
                  <div className="max-h-56 overflow-y-auto divide-y divide-border-subtle">
                    {filteredPosts.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedPostId(String(p.id))
                          setSearchParams({ postId: String(p.id) }, { replace: true })
                          setPickerOpen(false)
                          setPostSearch('')
                        }}
                        className={cn(
                          'w-full text-left px-2.5 py-2 rounded-lg transition-colors flex items-center justify-between gap-2',
                          String(p.id) === String(selectedPostId)
                            ? 'bg-violet-500/12 text-fg-primary'
                            : 'hover:bg-surface-hover text-fg-secondary'
                        )}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">
                            #{p.id} — {p.title}
                          </p>
                          <p className="text-[10px] text-fg-subtle truncate">
                            {p.topic} · {p.niche}
                          </p>
                        </div>
                        <span className="text-[10px] font-mono text-fg-subtle">
                          {p.slides?.length ?? 0}s
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* One-Click Actions Row */}
        {selectedPost && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border-subtle">
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton
                text={allPromptsText}
                label={`Copy All Prompts (${slots.length})`}
                toastTitle="All poster prompts copied!"
                variant="primary"
                size="sm"
              />

              <label
                className={cn(
                  'inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg border border-border-default bg-surface-elevated text-fg-primary hover:bg-surface-hover transition-colors cursor-pointer',
                  bulkUploading && 'opacity-50 pointer-events-none'
                )}
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {bulkUploading ? 'Uploading...' : 'Bulk Upload Images / ZIP'}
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
              <Select
                aria-label="Provider for direct AI generation"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="h-8 text-xs w-28"
              >
                <option value="openai">OpenAI</option>
                <option value="gemini">Gemini</option>
              </Select>
              <Button
                variant="secondary"
                size="sm"
                disabled={images.length === 0}
                loading={downloadingZip}
                onClick={handleDownloadZip}
              >
                <FileArchive className="h-3.5 w-3.5" />
                Download Ready ZIP
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Posters Grid */}
      {!loadingPosts && posts.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No carousels yet"
          description="Create or import a carousel post first, then generate finished slide posters here."
        />
      ) : loadingImages ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-80 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {slots.map((slot) => {
            const img = latestBySlide.get(slot.slideNumber)
            const prompt = buildDirectPosterPrompt(slot.slide, selectedPost, {
              style,
              aspectRatio,
              brandHandle,
              index: slot.index,
              total: slot.total,
              isCover: slot.isCover,
            })

            return (
              <Card key={slot.slideNumber} className="overflow-hidden flex flex-col">
                <div className="relative aspect-[4/5] max-h-[290px] bg-surface-inset border-b border-border-subtle flex items-center justify-center overflow-hidden">
                  {img ? (
                    <>
                      <img
                        src={resolveMediaUrl(img.image_url)}
                        alt={slot.label}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 right-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewImg(img)}
                          className="h-7 w-7 rounded-lg bg-black/60 text-white hover:bg-black/80 flex items-center justify-center"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(img)}
                          className="h-7 w-7 rounded-lg bg-black/60 text-rose-300 hover:bg-rose-600/80 hover:text-white flex items-center justify-center"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="absolute bottom-2 left-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/65 text-white">
                        {img.width}×{img.height}
                      </span>
                    </>
                  ) : (
                    <div className="text-center px-4">
                      <ImagePlus className="h-7 w-7 text-fg-subtle mx-auto mb-2" />
                      <p className="text-xs text-fg-muted">No poster uploaded</p>
                      <p className="text-[10px] text-fg-subtle mt-0.5">
                        Copy prompt → generate → upload
                      </p>
                    </div>
                  )}
                </div>

                <CardHeader className="pb-2">
                  <div className="min-w-0">
                    <Badge variant={slot.isCover ? 'brand' : 'neutral'}>
                      {slot.label}
                    </Badge>
                    <CardTitle className="mt-1.5 text-sm line-clamp-1">
                      {slot.isCover ? selectedPost.title : slot.slide?.heading}
                    </CardTitle>
                    <CardDescription className="line-clamp-2 mt-0.5">
                      {slot.isCover ? selectedPost.hook : slot.slide?.content}
                    </CardDescription>
                  </div>
                </CardHeader>

                <CardContent className="pt-2 space-y-2 mt-auto">
                  <div className="grid grid-cols-2 gap-1.5">
                    <CopyButton
                      text={prompt}
                      label="Copy Prompt"
                      toastTitle={`${slot.label} poster prompt copied`}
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
                        {uploadingSlot === slot.slideNumber ? 'Saving...' : 'Upload'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) handleSingleUpload(slot, file)
                          e.target.value = ''
                        }}
                      />
                    </label>
                  </div>

                  <Button
                    variant={img ? 'secondary' : 'primary'}
                    size="xs"
                    loading={generatingSlot === slot.slideNumber}
                    onClick={() => handleGenerateDirect(slot)}
                    className="w-full"
                  >
                    <Sparkles className="h-3 w-3" />
                    {img ? 'Regenerate with AI' : `Generate with ${provider === 'openai' ? 'OpenAI' : 'Gemini'}`}
                  </Button>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Fullscreen Preview */}
      <Modal
        open={Boolean(previewImg)}
        onClose={() => setPreviewImg(null)}
        title="Poster Preview"
        description={
          previewImg ? `${previewImg.width}×${previewImg.height} · ${previewImg.provider}` : ''
        }
        size="lg"
      >
        {previewImg && (
          <div className="flex justify-center bg-surface-inset rounded-xl p-2">
            <img
              src={resolveMediaUrl(previewImg.image_url)}
              alt="Direct AI poster"
              className="max-h-[65vh] w-auto object-contain rounded-lg"
            />
          </div>
        )}
      </Modal>
    </div>
  )
}
