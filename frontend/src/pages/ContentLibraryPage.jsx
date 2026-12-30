import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  LayoutGrid,
  List,
  Plus,
  Eye,
  Palette,
  Copy,
  Trash2,
  ExternalLink,
  Layers,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  RefreshCw,
  Maximize2,
  Image as ImageIcon,
  Clapperboard,
} from 'lucide-react'
import {
  Card,
  CardContent,
  Button,
  Badge,
  Input,
  Select,
  Modal,
  Tabs,
  Skeleton,
  EmptyState,
  ErrorBanner,
} from '@/components/ui'
import { SlideLiveCanvas } from '@/components/editor/SlideLiveCanvas'
import { GenerateReelPromptModal } from '@/components/reel/GenerateReelPromptModal'
import {
  DEFAULT_EDITOR_STYLE,
  EDITOR_TEMPLATES,
  resolveSlideStyle,
} from '@/store/useEditorStore'
import { contentService } from '@/services/contentService'
import { imageService, resolveMediaUrl } from '@/services/imageService'
import { POST_STATUS_CONFIG, AI_PROVIDER_CONFIG } from '@/utils/constants'
import { formatRelativeTime, formatDateTime } from '@/utils/formatters'
import { toast } from '@/store/useToastStore'
import { cn } from '@/utils/cn'

const DATE_FILTERS = [
  { id: 'all', label: 'All dates' },
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
]

function matchesDateFilter(createdAt, filter) {
  if (filter === 'all' || !createdAt) return true
  const created = new Date(createdAt).getTime()
  const now = Date.now()
  if (filter === 'today') {
    const startOfDay = new Date()
    startOfDay.setHours(0, 0, 0, 0)
    return created >= startOfDay.getTime()
  }
  if (filter === '7d') return now - created <= 7 * 86400000
  if (filter === '30d') return now - created <= 30 * 86400000
  return true
}

export function ContentLibraryPage() {
  const navigate = useNavigate()

  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)

  const [libraryTab, setLibraryTab] = useState('posts') // 'posts' | 'gallery'
  const [galleryImages, setGalleryImages] = useState([])
  const [loadingGallery, setLoadingGallery] = useState(false)
  const [gallerySourceFilter, setGallerySourceFilter] = useState('all')
  const [zoomGalleryImg, setZoomGalleryImg] = useState(null)

  const [viewMode, setViewMode] = useState('grid') // 'grid' | 'list'
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [providerFilter, setProviderFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('all')
  const [sortOrder, setSortOrder] = useState('newest') // 'newest' | 'oldest'

  const [duplicatingId, setDuplicatingId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const [previewPost, setPreviewPost] = useState(null)
  const [previewImages, setPreviewImages] = useState([])
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0)
  const [reelPromptTarget, setReelPromptTarget] = useState(null)

  const loadPosts = async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true)
    else setLoading(true)
    setError(null)
    try {
      const data = await contentService.getPosts({ skip: 0, limit: 100 })
      setPosts(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message || 'Could not load saved posts.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    let active = true
    contentService
      .getPosts({ skip: 0, limit: 100 })
      .then((data) => {
        if (!active) return
        setPosts(Array.isArray(data) ? data : [])
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Could not load saved posts.')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (libraryTab !== 'gallery') return
    let active = true
    imageService
      .listImages({ limit: 100 })
      .then((list) => {
        if (!active) return
        setGalleryImages(Array.isArray(list) ? list : [])
      })
      .catch((err) => {
        if (!active) return
        toast.error('Could not load gallery', err.message)
      })
      .finally(() => {
        if (!active) return
        setLoadingGallery(false)
      })
    return () => {
      active = false
    }
  }, [libraryTab])

  const filteredGallery = useMemo(() => {
    if (gallerySourceFilter === 'all') return galleryImages
    return galleryImages.filter(
      (img) => (img.provider || '').toLowerCase() === gallerySourceFilter
    )
  }, [galleryImages, gallerySourceFilter])

  // Group images post-wise (sorted Cover -> Slide 01 -> Slide 02 ...), plus Standalone group
  const groupedGallery = useMemo(() => {
    const byPost = new Map()
    const standalone = []

    for (const img of filteredGallery) {
      if (img.post_id === null || img.post_id === undefined) {
        standalone.push(img)
      } else {
        const list = byPost.get(img.post_id) || []
        list.push(img)
        byPost.set(img.post_id, list)
      }
    }

    const postGroups = Array.from(byPost.entries())
      .map(([postId, imgs]) => {
        const postObj = posts.find((p) => p.id === postId) || null
        const sortedImgs = [...imgs].sort(
          (a, b) => (a.slide_number ?? 999) - (b.slide_number ?? 999)
        )
        return {
          postId,
          post: postObj,
          title: postObj?.title || `Post #${postId}`,
          topic: postObj?.topic || '',
          status: postObj?.status || 'draft',
          images: sortedImgs,
        }
      })
      .sort((a, b) => b.postId - a.postId)

    return { postGroups, standalone }
  }, [filteredGallery, posts])

  const handleDeleteGalleryImage = async (img) => {
    try {
      await imageService.deleteImage(img.id)
      setGalleryImages((prev) => prev.filter((item) => item.id !== img.id))
      if (zoomGalleryImg?.id === img.id) setZoomGalleryImg(null)
      toast.success('Image deleted', 'Removed from PostgreSQL and storage.')
    } catch (err) {
      toast.error('Delete failed', err.message)
    }
  }

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = posts.filter((post) => {
      if (statusFilter !== 'all' && post.status !== statusFilter) return false
      if (
        providerFilter !== 'all' &&
        (post.provider_used || '').toLowerCase() !== providerFilter
      ) {
        return false
      }
      if (!matchesDateFilter(post.created_at, dateFilter)) return false
      if (q) {
        const hay = `${post.topic || ''} ${post.title || ''} ${post.niche || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    return [...list].sort((a, b) => {
      const ta = new Date(a.created_at || 0).getTime()
      const tb = new Date(b.created_at || 0).getTime()
      return sortOrder === 'oldest' ? ta - tb : tb - ta
    })
  }, [posts, searchQuery, statusFilter, providerFilter, dateFilter, sortOrder])

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'all' ||
    providerFilter !== 'all' ||
    dateFilter !== 'all' ||
    sortOrder !== 'newest'

  const resetFilters = () => {
    setSearchQuery('')
    setStatusFilter('all')
    setProviderFilter('all')
    setDateFilter('all')
    setSortOrder('newest')
  }

  const handleOpenPreview = async (post) => {
    setPreviewPost(post)
    setPreviewSlideIdx(0)
    setPreviewImages([])
    try {
      const imgs = await imageService.listImages({ post_id: post.id, limit: 30 })
      setPreviewImages(Array.isArray(imgs) ? imgs : [])
    } catch {
      // Optional AI image overlay fails silently to template preview
    }
  }

  const handleDuplicate = async (post) => {
    setDuplicatingId(post.id)
    try {
      const created = await contentService.duplicatePost(post.id)
      setPosts((prev) => [created, ...prev])
      toast.success(
        'Post duplicated',
        `Created draft #${created.id}: "${created.title}".`
      )
    } catch (err) {
      toast.error('Duplicate failed', err.message)
    } finally {
      setDuplicatingId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await contentService.deletePost(deleteTarget.id)
      setPosts((prev) => prev.filter((p) => p.id !== deleteTarget.id))
      if (previewPost?.id === deleteTarget.id) setPreviewPost(null)
      toast.success('Post deleted', `Removed post #${deleteTarget.id}.`)
    } catch (err) {
      toast.error('Delete failed', err.message)
    } finally {
      setDeleting(false)
      setDeleteTarget(null)
    }
  }

  const getPreviewBgUrl = (slideIdx) => {
    if (!previewPost) return null
    const slideNum =
      previewPost.slides?.[slideIdx]?.slide_number ?? slideIdx + 1
    const match =
      previewImages.find((img) => img.slide_number === slideNum) ||
      (slideNum === 1
        ? previewImages.find((img) => img.slide_number === 0)
        : null)
    return match?.image_url || null
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight text-fg-primary">
              Content Library
            </h2>
            <Badge variant="neutral" className="tabular-nums">
              {filteredPosts.length} / {posts.length}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-fg-muted mt-0.5">
            Search, filter, preview, duplicate, edit, and manage all saved Instagram carousels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Tabs
            size="xs"
            value={libraryTab}
            onChange={(next) => {
              if (next === 'gallery' && galleryImages.length === 0) {
                setLoadingGallery(true)
              }
              setLibraryTab(next)
            }}
            tabs={[
              { value: 'posts', label: 'Carousels', count: posts.length },
              {
                value: 'gallery',
                label: (
                  <span className="inline-flex items-center gap-1">
                    <ImageIcon className="h-3 w-3" />
                    Gallery
                  </span>
                ),
              },
            ]}
          />
          <Button
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={() => loadPosts({ silent: true })}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/create')}
          >
            <Plus className="h-3.5 w-3.5" />
            New Carousel
          </Button>
        </div>
      </div>

      {error && (
        <ErrorBanner
          title="Could not load Content Library"
          message={error}
          onRetry={() => loadPosts()}
        />
      )}

      {libraryTab === 'gallery' ? (
        <div className="space-y-4">
          <Card className="p-3.5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-fg-muted">
              Showing {filteredGallery.length} saved visual{' '}
              {filteredGallery.length === 1 ? 'asset' : 'assets'}
            </span>
            <Select
              aria-label="Filter gallery by source"
              value={gallerySourceFilter}
              onChange={(e) => setGallerySourceFilter(e.target.value)}
              className="w-44 h-8 text-xs"
            >
              <option value="all">All sources</option>
              <option value="upload">Uploaded (Manual)</option>
              <option value="openai">OpenAI</option>
              <option value="gemini">Gemini</option>
            </Select>
          </Card>

          {loadingGallery ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[4/5] rounded-xl" />
              ))}
            </div>
          ) : filteredGallery.length === 0 ? (
            <EmptyState
              icon={ImageIcon}
              title="No images in gallery yet"
              description="Upload images created online or generate visuals in AI Image Studio to see them here."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => navigate('/images')}
                >
                  Open Image Studio
                </Button>
              }
            />
          ) : (
            <div className="space-y-5">
              {/* Post-Wise Grouped Gallery */}
              {groupedGallery.postGroups.map((group) => {
                const statusCfg =
                  POST_STATUS_CONFIG[group.status] || POST_STATUS_CONFIG.draft
                return (
                  <Card key={group.postId} className="p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border-subtle">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-mono text-fg-subtle">
                            POST #{group.postId}
                          </span>
                          <Badge
                            variant={statusCfg.variant}
                            dot
                            dotClass={statusCfg.dotClass}
                          >
                            {statusCfg.label}
                          </Badge>
                          <Badge variant="neutral">
                            {group.images.length}{' '}
                            {group.images.length === 1 ? 'image' : 'images'}
                          </Badge>
                        </div>
                        <h3 className="text-sm font-semibold text-fg-primary truncate mt-1">
                          {group.title}
                        </h3>
                      </div>

                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() =>
                          navigate(`/studio/${group.postId}?step=design`)
                        }
                      >
                        <Palette className="h-3.5 w-3.5" />
                        Open in Studio →
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
                      {group.images.map((img) => (
                        <div
                          key={img.id}
                          className="rounded-xl overflow-hidden border border-border-subtle bg-surface-inset flex flex-col"
                        >
                          <button
                            type="button"
                            onClick={() => setZoomGalleryImg(img)}
                            className="relative aspect-[4/5] bg-surface-inset overflow-hidden group"
                          >
                            <img
                              src={resolveMediaUrl(img.image_url)}
                              alt={img.image_prompt}
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                            />
                            <span className="absolute top-1.5 right-1.5 h-6 w-6 rounded-md bg-black/60 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <Maximize2 className="h-3 w-3" />
                            </span>
                            <span className="absolute bottom-1.5 left-1.5 text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/65 text-white">
                              {img.width}×{img.height}
                            </span>
                          </button>
                          <div className="px-2 py-1.5 flex items-center justify-between gap-1">
                            <span className="text-[10px] font-mono font-semibold text-violet-400">
                              {img.slide_number === 0
                                ? 'Cover'
                                : `Slide ${String(img.slide_number).padStart(2, '0')}`}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[9px] text-fg-subtle capitalize">
                                {img.provider}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteGalleryImage(img)}
                                className="text-rose-400 hover:text-rose-300"
                                title="Delete image"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                )
              })}

              {/* Standalone Unattached Assets */}
              {groupedGallery.standalone.length > 0 && (
                <Card className="p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-border-subtle">
                    <div>
                      <h3 className="text-sm font-semibold text-fg-primary">
                        Standalone Assets
                      </h3>
                      <p className="text-[11px] text-fg-subtle">
                        Unattached background images not linked to a specific post.
                      </p>
                    </div>
                    <Badge variant="neutral">
                      {groupedGallery.standalone.length}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
                    {groupedGallery.standalone.map((img) => (
                      <div
                        key={img.id}
                        className="rounded-xl overflow-hidden border border-border-subtle bg-surface-inset flex flex-col"
                      >
                        <button
                          type="button"
                          onClick={() => setZoomGalleryImg(img)}
                          className="relative aspect-[4/5] bg-surface-inset overflow-hidden group"
                        >
                          <img
                            src={resolveMediaUrl(img.image_url)}
                            alt={img.image_prompt}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                          />
                          <span className="absolute bottom-1.5 left-1.5 text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/65 text-white">
                            {img.width}×{img.height}
                          </span>
                        </button>
                        <div className="px-2 py-1.5 flex items-center justify-between gap-1">
                          <span className="text-[10px] text-fg-subtle capitalize truncate">
                            {img.provider} · {img.style}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteGalleryImage(img)}
                            className="text-rose-400 hover:text-rose-300"
                            title="Delete image"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}

          <Modal
            open={Boolean(zoomGalleryImg)}
            onClose={() => setZoomGalleryImg(null)}
            title={
              zoomGalleryImg
                ? zoomGalleryImg.post_id
                  ? `Post #${zoomGalleryImg.post_id} — ${
                      zoomGalleryImg.slide_number === 0
                        ? 'Cover'
                        : `Slide ${String(zoomGalleryImg.slide_number).padStart(2, '0')}`
                    }`
                  : 'Standalone Visual Asset'
                : ''
            }
            description={
              zoomGalleryImg
                ? `${zoomGalleryImg.width}×${zoomGalleryImg.height} · ${zoomGalleryImg.provider} · ${formatDateTime(zoomGalleryImg.created_at)}`
                : ''
            }
            size="lg"
            footer={
              zoomGalleryImg && (
                <>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleDeleteGalleryImage(zoomGalleryImg)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                  {zoomGalleryImg.post_id && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate(`/studio/${zoomGalleryImg.post_id}?step=design`)}
                    >
                      <Palette className="h-3.5 w-3.5" />
                      Open in Editor
                    </Button>
                  )}
                </>
              )
            }
          >
            {zoomGalleryImg && (
              <div className="space-y-3">
                <div className="rounded-xl overflow-hidden bg-surface-inset flex justify-center max-h-[55vh]">
                  <img
                    src={resolveMediaUrl(zoomGalleryImg.image_url)}
                    alt={zoomGalleryImg.image_prompt}
                    className="max-h-[55vh] w-auto object-contain"
                  />
                </div>
                <p className="text-xs text-fg-muted leading-relaxed">
                  {zoomGalleryImg.image_prompt}
                </p>
              </div>
            )}
          </Modal>
        </div>
      ) : (
        <>

      {/* Search, Filters & View Switcher */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="flex-1">
            <Input
              leftIcon={Search}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by topic, title, or niche..."
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {Object.entries(POST_STATUS_CONFIG).map(([key, cfg]) => (
                <option key={key} value={key}>
                  {cfg.label}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Filter by AI provider"
              value={providerFilter}
              onChange={(e) => setProviderFilter(e.target.value)}
            >
              <option value="all">All providers</option>
              <option value="openai">OpenAI</option>
              <option value="gemini">Gemini</option>
            </Select>

            <Select
              aria-label="Filter by creation date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            >
              {DATE_FILTERS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Sort order"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </Select>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-border-subtle">
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-fg-subtle">
              Showing {filteredPosts.length} saved{' '}
              {filteredPosts.length === 1 ? 'post' : 'posts'}
            </span>
            {hasActiveFilters && (
              <Button variant="ghost" size="xs" onClick={resetFilters}>
                <RotateCcw className="h-3 w-3" />
                Reset filters
              </Button>
            )}
          </div>

          <div className="inline-flex items-center p-0.5 rounded-lg bg-surface-inset border border-border-subtle">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              title="Grid view"
              className={cn(
                'h-7 w-7 rounded-md flex items-center justify-center transition-colors',
                viewMode === 'grid'
                  ? 'bg-surface-elevated text-fg-primary shadow-xs'
                  : 'text-fg-subtle hover:text-fg-primary'
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              title="List view"
              className={cn(
                'h-7 w-7 rounded-md flex items-center justify-center transition-colors',
                viewMode === 'list'
                  ? 'bg-surface-elevated text-fg-primary shadow-xs'
                  : 'text-fg-subtle hover:text-fg-primary'
              )}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </Card>

      {/* Content Display */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      ) : filteredPosts.length === 0 ? (
        <EmptyState
          icon={Layers}
          title={hasActiveFilters ? 'No matching posts' : 'Your library is empty'}
          description={
            hasActiveFilters
              ? 'Try clearing your search or adjusting the status, provider, or date filters.'
              : 'Generate your first Instagram carousel to start building your library.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Clear Filters
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate('/create')}
              >
                <Plus className="h-3.5 w-3.5" />
                Create Carousel
              </Button>
            )
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredPosts.map((post) => {
            const statusCfg =
              POST_STATUS_CONFIG[post.status] || POST_STATUS_CONFIG.draft
            const providerCfg = AI_PROVIDER_CONFIG[post.provider_used] || {
              label: post.provider_used,
            }

            return (
              <Card
                key={post.id}
                hover
                className="flex flex-col overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => handleOpenPreview(post)}
                  className="relative p-4 bg-gradient-to-br from-violet-950/40 via-surface-inset to-surface border-b border-border-subtle text-left group"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <Badge
                      variant={statusCfg.variant}
                      dot
                      dotClass={statusCfg.dotClass}
                    >
                      {statusCfg.label}
                    </Badge>
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono text-fg-subtle">
                      <Layers className="h-3 w-3" />
                      {post.slides?.length ?? 0} slides
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-fg-primary line-clamp-2 group-hover:text-violet-400 transition-colors min-h-[2.5rem]">
                    {post.title}
                  </h3>
                  <p className="text-[11px] text-fg-muted line-clamp-2 mt-1.5 leading-relaxed">
                    {post.hook}
                  </p>
                </button>

                <CardContent className="pt-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Badge variant="brand">{providerCfg.label}</Badge>
                      <span className="text-fg-subtle truncate">
                        {post.niche}
                      </span>
                    </div>
                    <span className="text-fg-subtle shrink-0 tabular-nums">
                      {formatRelativeTime(post.created_at)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-2.5 border-t border-border-subtle">
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Preview slides"
                        onClick={() => handleOpenPreview(post)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Open in Studio (Design)"
                        onClick={() => navigate(`/studio/${post.id}?step=design`)}
                      >
                        <Palette className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Generate AI Reel Prompt"
                        onClick={() => setReelPromptTarget(post)}
                      >
                        <Clapperboard className="h-3.5 w-3.5 text-violet-400" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Duplicate post"
                        loading={duplicatingId === post.id}
                        onClick={() => handleDuplicate(post)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() =>
                          navigate(`/studio/${post.id}?step=write`, {
                            state: { post },
                          })
                        }
                      >
                        Open
                        <ExternalLink className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Delete post"
                        className="text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
                        onClick={() => setDeleteTarget(post)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      ) : (
        /* List View */
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-inset/50 text-[11px] font-medium text-fg-subtle uppercase tracking-wider">
                  <th className="py-3 pl-5 pr-3">Carousel</th>
                  <th className="py-3 px-3">Slides</th>
                  <th className="py-3 px-3">Provider</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Created</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filteredPosts.map((post) => {
                  const statusCfg =
                    POST_STATUS_CONFIG[post.status] || POST_STATUS_CONFIG.draft
                  const providerCfg = AI_PROVIDER_CONFIG[post.provider_used] || {
                    label: post.provider_used,
                  }

                  return (
                    <tr
                      key={post.id}
                      className="hover:bg-surface-hover/60 transition-colors"
                    >
                      <td className="py-3.5 pl-5 pr-3 max-w-[320px]">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/studio/${post.id}?step=write`, {
                              state: { post },
                            })
                          }
                          className="text-left block w-full group"
                        >
                          <p className="text-sm font-medium text-fg-primary truncate group-hover:text-violet-400 transition-colors">
                            {post.title}
                          </p>
                          <p className="text-[11px] text-fg-subtle truncate mt-0.5">
                            {post.topic} · {post.niche}
                          </p>
                        </button>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-fg-secondary tabular-nums whitespace-nowrap">
                        {post.slides?.length ?? 0}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <Badge variant="brand">{providerCfg.label}</Badge>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <Badge
                          variant={statusCfg.variant}
                          dot
                          dotClass={statusCfg.dotClass}
                        >
                          {statusCfg.label}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-fg-subtle whitespace-nowrap tabular-nums">
                        {formatDateTime(post.created_at)}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title="Preview slides"
                            onClick={() => handleOpenPreview(post)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title="Open in Studio"
                            onClick={() =>
                              navigate(`/studio/${post.id}?step=design`)
                            }
                          >
                            <Palette className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title="Generate AI Reel Prompt"
                            onClick={() => setReelPromptTarget(post)}
                          >
                            <Clapperboard className="h-3.5 w-3.5 text-violet-400" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title="Duplicate"
                            loading={duplicatingId === post.id}
                            onClick={() => handleDuplicate(post)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title="Delete"
                            className="text-rose-400 hover:bg-rose-500/10"
                            onClick={() => setDeleteTarget(post)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Carousel Preview Modal */}
      <Modal
        open={Boolean(previewPost)}
        onClose={() => setPreviewPost(null)}
        title={previewPost?.title || ''}
        description={
          previewPost
            ? `Slide ${previewSlideIdx + 1} of ${previewPost.slides?.length || 0} · ${previewPost.topic}`
            : ''
        }
        size="md"
        footer={
          previewPost && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPreviewPost(null)}
              >
                Close
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const target = previewPost
                  setPreviewPost(null)
                  setReelPromptTarget(target)
                }}
              >
                <Clapperboard className="h-3.5 w-3.5" />
                Reel Prompt
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  navigate(`/studio/${previewPost.id}?step=write`, {
                    state: { post: previewPost },
                  })
                }
              >
                Write
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  navigate(`/studio/${previewPost.id}?step=design`)
                }
              >
                <Palette className="h-3.5 w-3.5" />
                Open in Studio
              </Button>
            </>
          )
        }
      >
        {previewPost && (
          <div className="flex flex-col items-center gap-3">
            {/* Side Prev / Slide / Next Row (no scrolling needed!) */}
            <div className="w-full flex items-center justify-center gap-3 sm:gap-5">
              <Button
                variant="secondary"
                size="icon"
                disabled={previewSlideIdx === 0}
                aria-label="Previous slide"
                onClick={() => setPreviewSlideIdx((i) => Math.max(0, i - 1))}
                className="shrink-0 rounded-full"
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>

              <div className="w-full max-w-[330px]">
                <SlideLiveCanvas
                  slide={previewPost.slides?.[previewSlideIdx]}
                  index={previewSlideIdx}
                  total={previewPost.slides?.length || 1}
                  styleConfig={resolveSlideStyle(
                    DEFAULT_EDITOR_STYLE,
                    previewPost.slides?.[previewSlideIdx],
                    previewPost.image_style
                  )}
                  backgroundImageUrl={getPreviewBgUrl(previewSlideIdx)}
                />
              </div>

              <Button
                variant="secondary"
                size="icon"
                disabled={
                  previewSlideIdx >= (previewPost.slides?.length || 1) - 1
                }
                aria-label="Next slide"
                onClick={() =>
                  setPreviewSlideIdx((i) =>
                    Math.min((previewPost.slides?.length || 1) - 1, i + 1)
                  )
                }
                className="shrink-0 rounded-full"
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-fg-muted tabular-nums">
                {String(previewSlideIdx + 1).padStart(2, '0')} /{' '}
                {String(previewPost.slides?.length || 1).padStart(2, '0')}
              </span>
              <Badge variant="neutral">
                Template:{' '}
                {EDITOR_TEMPLATES[
                  resolveSlideStyle(
                    DEFAULT_EDITOR_STYLE,
                    previewPost.slides?.[previewSlideIdx],
                    previewPost.image_style
                  ).template
                ]?.name || 'Modern'}
              </Badge>
            </div>
          </div>
        )}
      </Modal>

      {/* Generate AI Reel Prompt from Saved Post Modal */}
      <GenerateReelPromptModal
        open={Boolean(reelPromptTarget)}
        onClose={() => setReelPromptTarget(null)}
        post={reelPromptTarget}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={deleting ? undefined : () => setDeleteTarget(null)}
        title="Delete Saved Post?"
        description={
          deleteTarget
            ? `Permanently delete post #${deleteTarget.id} ("${deleteTarget.title}")?`
            : ''
        }
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deleting}
              onClick={handleConfirmDelete}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </>
        }
      >
        <p className="text-xs text-fg-muted">
          This action cannot be undone. Your post will be removed from PostgreSQL.
        </p>
      </Modal>
        </>
      )}
    </div>
  )
}
