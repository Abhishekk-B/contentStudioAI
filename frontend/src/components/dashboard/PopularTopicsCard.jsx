import { Hash, TrendingUp } from 'lucide-react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Skeleton,
} from '@/components/ui'

export function PopularTopicsCard({ topics = [], loading = false }) {
  const maxCount = Math.max(1, ...topics.map((t) => t.count))

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <div>
          <CardTitle>Popular Topics</CardTitle>
          <CardDescription>Most generated themes across your library</CardDescription>
        </div>
        <div className="h-8 w-8 rounded-lg bg-surface-elevated border border-border-subtle flex items-center justify-center text-fg-muted">
          <TrendingUp className="h-4 w-4" />
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-3">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-lg" />
          ))
        ) : topics.length === 0 ? (
          <div className="h-full min-h-[160px] flex items-center justify-center text-center px-4">
            <p className="text-xs text-fg-subtle leading-relaxed">
              Topics will appear here once carousel posts are generated.
            </p>
          </div>
        ) : (
          topics.map((topic) => (
              <div
                key={topic.name}
                className="group rounded-lg px-3 py-2.5 border border-transparent hover:border-border-subtle hover:bg-surface-hover/70 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Hash className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                    <span className="text-xs font-medium text-fg-primary truncate">
                      {topic.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-fg-subtle hidden sm:inline">
                      {topic.niche}
                    </span>
                    <span className="text-xs font-semibold text-fg-secondary tabular-nums">
                      {topic.count}
                    </span>
                  </div>
                </div>
                <div className="h-1 w-full rounded-full bg-surface-inset overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-500"
                    style={{ width: `${(topic.count / maxCount) * 100}%` }}
                  />
                </div>
              </div>
            ))
        )}
      </CardContent>
    </Card>
  )
}
