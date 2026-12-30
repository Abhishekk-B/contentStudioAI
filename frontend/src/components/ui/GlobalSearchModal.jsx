import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Layers, ArrowRight, Plus } from 'lucide-react'
import { Modal, Input, Badge, Button } from '@/components/ui'
import { contentService } from '@/services/contentService'
import { POST_STATUS_CONFIG } from '@/utils/constants'

export function GlobalSearchModal({ open, onClose }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    let active = true
    contentService
      .getPosts({ skip: 0, limit: 100 })
      .then((data) => {
        if (!active) return
        setPosts(Array.isArray(data) ? data : [])
      })
      .catch(() => {})
      .finally(() => {
        if (!active) return
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [open])

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return posts.slice(0, 8)
    return posts
      .filter((p) =>
        `#${p.id} ${p.title || ''} ${p.topic || ''} ${p.niche || ''} ${p.status || ''}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 12)
  }, [posts, query])

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Quick Search"
      description="Jump directly to any saved carousel by topic, title, niche, or #ID."
      size="md"
    >
      <div className="space-y-3">
        <Input
          autoFocus
          leftIcon={Search}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search carousels (e.g., FastAPI, GenAI, #9)..."
        />

        <div className="max-h-72 overflow-y-auto divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-inset/40">
          {loading ? (
            <p className="text-xs text-fg-subtle py-6 text-center">
              Loading posts...
            </p>
          ) : matches.length === 0 ? (
            <div className="py-6 px-4 text-center space-y-2">
              <p className="text-xs text-fg-subtle">
                No carousels match &quot;{query}&quot;.
              </p>
              <Button
                variant="primary"
                size="xs"
                onClick={() => {
                  onClose()
                  navigate('/create')
                }}
              >
                <Plus className="h-3 w-3" />
                Create New Carousel
              </Button>
            </div>
          ) : (
            matches.map((post) => {
              const statusCfg =
                POST_STATUS_CONFIG[post.status] || POST_STATUS_CONFIG.draft
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => {
                    onClose()
                    setQuery('')
                    navigate(`/studio/${post.id}?step=write`, {
                      state: { post },
                    })
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-surface-hover transition-colors group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-fg-subtle">
                        #{post.id}
                      </span>
                      <p className="text-xs font-medium text-fg-primary truncate group-hover:text-violet-400">
                        {post.title}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-[10px] text-fg-subtle">
                      <span className="truncate">{post.topic}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <Layers className="h-2.5 w-2.5" />
                        {post.slides?.length ?? 0}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant={statusCfg.variant}
                      dot
                      dotClass={statusCfg.dotClass}
                    >
                      {statusCfg.label}
                    </Badge>
                    <ArrowRight className="h-3.5 w-3.5 text-fg-subtle group-hover:text-violet-400" />
                  </div>
                </button>
              )
            })
          )}
        </div>
      </div>
    </Modal>
  )
}
