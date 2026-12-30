import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Clapperboard,
  Plus,
  Search,
  RefreshCw,
  ExternalLink,
  Trash2,
} from 'lucide-react'
import {
  Card,
  Button,
  Badge,
  Input,
  Select,
  Skeleton,
  EmptyState,
  ErrorBanner,
} from '@/components/ui'
import { ReelPromptCard } from '@/components/reel/ReelPromptCard'
import {
  REEL_STYLE_OPTIONS,
  REEL_ASPECT_RATIO_OPTIONS,
} from '@/data/contentOptions'
import { reelPromptService } from '@/services/reelPromptService'
import { formatRelativeTime } from '@/utils/formatters'
import { toast } from '@/store/useToastStore'
import { cn } from '@/utils/cn'

/**
 * Saved AI Reel Prompts workspace: browse standalone & carousel-linked prompts,
 * search/filter, edit, copy, regenerate new versions, and delete.
 */
export function ReelPromptsPage() {
  const navigate = useNavigate()

  const [prompts, setPrompts] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)

  const [selectedId, setSelectedId] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [styleFilter, setStyleFilter] = useState('all')
  const [ratioFilter, setRatioFilter] = useState('all')
  const [linkFilter, setLinkFilter] = useState('all') // 'all' | 'linked' | 'standalone'

  const loadPrompts = async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true)
    else setLoading(true)
    setError(null)
    try {
      const data = await reelPromptService.listPrompts({ limit: 100 })
      const arr = Array.isArray(data) ? data : []
      setPrompts(arr)
      setSelectedId((prev) =>
        prev && arr.some((p) => p.id === prev) ? prev : arr[0]?.id || null
      )
    } catch (err) {
      setError(err.message || 'Could not load saved Reel prompts.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    let active = true
    reelPromptService
      .listPrompts({ limit: 100 })
      .then((data) => {
        if (!active) return
        const arr = Array.isArray(data) ? data : []
        setPrompts(arr)
        setSelectedId(arr[0]?.id || null)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Could not load saved Reel prompts.')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return prompts.filter((item) => {
      if (styleFilter !== 'all' && item.visual_style !== styleFilter) return false
      if (ratioFilter !== 'all' && item.aspect_ratio !== ratioFilter) return false
      if (linkFilter === 'linked' && !item.original_post_id) return false
      if (linkFilter === 'standalone' && item.original_post_id) return false
      if (q) {
        const hay = `${item.topic || ''} ${item.prompt || ''} ${item.original_post_title || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [prompts, searchQuery, styleFilter, ratioFilter, linkFilter])

  const selectedPrompt =
    filtered.find((p) => p.id === selectedId) || filtered[0] || null

  const handleQuickDelete = async (e, id) => {
    e.stopPropagation()
    try {
      await reelPromptService.deletePrompt(id)
      setPrompts((prev) => prev.filter((p) => p.id !== id))
      if (selectedId === id) setSelectedId(null)
      toast.success('Prompt deleted', `Removed Reel Prompt #${id}.`)
    } catch (err) {
      toast.error('Delete failed', err.message)
    }
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight text-fg-primary">
              AI Reel Prompts
            </h2>
            <Badge variant="neutral" className="tabular-nums">
              {filtered.length} / {prompts.length}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-fg-muted mt-0.5">
            Copy-paste text prompts for external AI video tools — edit, regenerate versions, or link back to carousels.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={() => loadPrompts({ silent: true })}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/create?mode=reel')}
          >
            <Plus className="h-3.5 w-3.5" />
            New Reel Prompt
          </Button>
        </div>
      </div>

      {error && (
        <ErrorBanner
          title="Could not load Reel Prompts"
          message={error}
          onRetry={() => loadPrompts()}
        />
      )}

      {/* Filters */}
      <Card className="p-4 flex flex-col lg:flex-row gap-3">
        <div className="flex-1">
          <Input
            leftIcon={Search}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Reel prompts by topic, text, or linked carousel..."
          />
        </div>
        <div className="grid grid-cols-3 gap-2 shrink-0">
          <Select
            aria-label="Filter by source"
            value={linkFilter}
            onChange={(e) => setLinkFilter(e.target.value)}
          >
            <option value="all">All types</option>
            <option value="linked">Linked to Carousel</option>
            <option value="standalone">Standalone</option>
          </Select>
          <Select
            aria-label="Filter by style"
            value={styleFilter}
            onChange={(e) => setStyleFilter(e.target.value)}
          >
            <option value="all">All styles</option>
            {REEL_STYLE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by ratio"
            value={ratioFilter}
            onChange={(e) => setRatioFilter(e.target.value)}
          >
            <option value="all">All ratios</option>
            {REEL_ASPECT_RATIO_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.value}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Skeleton className="lg:col-span-4 h-96 rounded-xl" />
          <Skeleton className="lg:col-span-8 h-96 rounded-xl" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Clapperboard}
          title={prompts.length === 0 ? 'No Reel Prompts yet' : 'No matching prompts'}
          description={
            prompts.length === 0
              ? 'Generate a standalone AI Reel Prompt or use "Generate Both" on the Create page.'
              : 'Try adjusting your search or filter selections.'
          }
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate('/create?mode=both')}
            >
              <Plus className="h-3.5 w-3.5" />
              Create Content
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Prompt List */}
          <div className="lg:col-span-4 space-y-2.5">
            {filtered.map((item) => {
              const active = item.id === selectedPrompt?.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={cn(
                    'w-full text-left rounded-xl border p-3.5 transition-all space-y-1.5',
                    active
                      ? 'border-violet-500/60 bg-violet-500/10'
                      : 'border-border-subtle bg-surface hover:border-border-default hover:bg-surface-hover/60'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge variant={item.original_post_id ? 'brand' : 'neutral'}>
                        {item.duration}s · {item.aspect_ratio}
                      </Badge>
                      <span className="text-[10px] text-fg-subtle">
                        {item.visual_style}
                      </span>
                    </div>
                    <button
                      type="button"
                      title="Delete prompt"
                      onClick={(e) => handleQuickDelete(e, item.id)}
                      className="text-fg-subtle hover:text-rose-400 p-1 rounded"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                  <p className="text-sm font-medium text-fg-primary line-clamp-2">
                    {item.topic}
                  </p>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-fg-subtle">
                    <span className="truncate">
                      {item.original_post_id ? (
                        <span className="inline-flex items-center gap-1 text-violet-400">
                          Post #{item.original_post_id}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </span>
                      ) : (
                        'Standalone'
                      )}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatRelativeTime(item.created_at)}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Editable Detail Workspace */}
          <div className="lg:col-span-8">
            {selectedPrompt && (
              <ReelPromptCard
                reelPrompt={selectedPrompt}
                onUpdated={(updated) =>
                  setPrompts((prev) =>
                    prev.map((p) => (p.id === updated.id ? updated : p))
                  )
                }
                onRegenerated={(created) => {
                  setPrompts((prev) => [created, ...prev])
                  setSelectedId(created.id)
                }}
                onDeleted={(deletedId) => {
                  setPrompts((prev) => {
                    const next = prev.filter((p) => p.id !== deletedId)
                    setSelectedId(next[0]?.id || null)
                    return next
                  })
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
