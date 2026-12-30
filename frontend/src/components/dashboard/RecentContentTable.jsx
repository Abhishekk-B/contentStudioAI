import { useNavigate } from 'react-router-dom'
import { ArrowRight, Layers, FileText, Sparkles } from 'lucide-react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Button,
  Skeleton,
  EmptyState,
} from '@/components/ui'
import { POST_STATUS_CONFIG, AI_PROVIDER_CONFIG } from '@/utils/constants'
import { formatRelativeTime } from '@/utils/formatters'
import { cn } from '@/utils/cn'

export function RecentContentTable({
  posts = [],
  loading = false,
  onSelectPost,
}) {
  const navigate = useNavigate()

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <div>
          <CardTitle>Recent Content</CardTitle>
          <CardDescription>
            Latest generated Instagram carousels in your workspace
          </CardDescription>
        </div>

        <Button
          variant="ghost"
          size="xs"
          onClick={() => navigate('/library')}
          className="text-fg-muted hover:text-fg-primary"
        >
          View library
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </CardHeader>

      <CardContent className="px-0 pb-0">
        {loading ? (
          <div className="px-5 pb-5 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-4 py-2">
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="px-5 pb-5">
            <EmptyState
              icon={FileText}
              title="No carousel posts yet"
              description="Generate your first Instagram carousel with OpenAI or Gemini to see it appear here."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => navigate('/create')}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Create first carousel
                </Button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-y border-border-subtle bg-surface-inset/40 text-[11px] font-medium text-fg-subtle uppercase tracking-wider">
                  <th className="py-2.5 pl-5 pr-3">Carousel</th>
                  <th className="py-2.5 px-3">Slides</th>
                  <th className="py-2.5 px-3">Provider</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {posts.map((post) => {
                  const statusCfg =
                    POST_STATUS_CONFIG[post.status] || POST_STATUS_CONFIG.draft
                  const providerCfg = AI_PROVIDER_CONFIG[post.provider_used] || {
                    label: post.provider_used,
                    bgClass: 'bg-zinc-500/12 text-fg-secondary border-border-default',
                  }

                  return (
                    <tr
                      key={post.id}
                      onClick={() => onSelectPost?.(post)}
                      className="group hover:bg-surface-hover/70 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 pl-5 pr-3 max-w-[340px]">
                        <p className="text-sm font-medium text-fg-primary truncate group-hover:text-violet-400 transition-colors">
                          {post.title}
                        </p>
                        <p className="text-[11px] text-fg-subtle truncate mt-0.5">
                          {post.topic} · {post.niche}
                        </p>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs text-fg-secondary tabular-nums">
                          <Layers className="h-3.5 w-3.5 text-fg-subtle" />
                          {post.slides?.length ?? 0}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={cn(
                            'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border',
                            providerCfg.bgClass
                          )}
                        >
                          {providerCfg.label}
                        </span>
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

                      <td className="py-3.5 pl-3 pr-5 text-right text-xs text-fg-subtle whitespace-nowrap tabular-nums">
                        {formatRelativeTime(post.created_at)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
