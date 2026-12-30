import { Cpu } from 'lucide-react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Skeleton,
} from '@/components/ui'
import { AI_PROVIDER_CONFIG } from '@/utils/constants'
import { cn } from '@/utils/cn'

export function ProviderUsageCard({ usage = [], loading = false }) {
  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <div>
          <CardTitle>AI Provider Usage</CardTitle>
          <CardDescription>Distribution across OpenAI and Gemini</CardDescription>
        </div>
        <div className="h-8 w-8 rounded-lg bg-surface-elevated border border-border-subtle flex items-center justify-center text-fg-muted">
          <Cpu className="h-4 w-4" />
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-between gap-5">
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-3 w-full rounded-full" />
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>
        ) : (
          <>
            {/* Combined segmented bar */}
            <div>
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-surface-inset">
                {usage.map((item) => {
                  const cfg = AI_PROVIDER_CONFIG[item.provider]
                  return (
                    <div
                      key={item.provider}
                      style={{
                        width: `${item.percentage}%`,
                        backgroundColor: cfg?.color || '#8b5cf6',
                      }}
                      className="h-full transition-all duration-500 first:rounded-l-full last:rounded-r-full"
                    />
                  )
                })}
              </div>
              <div className="flex items-center justify-between text-[11px] text-fg-subtle mt-2">
                <span>Total provider split</span>
                <span className="tabular-nums">
                  {usage.reduce((s, u) => s + u.posts, 0)} generations
                </span>
              </div>
            </div>

            {/* Individual provider rows */}
            <div className="space-y-2.5">
              {usage.map((item) => {
                const cfg = AI_PROVIDER_CONFIG[item.provider] || {
                  label: item.provider,
                  modelHint: '',
                  color: '#8b5cf6',
                }
                return (
                  <div
                    key={item.provider}
                    className="rounded-xl border border-border-subtle bg-surface-inset/50 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cfg.color }}
                        />
                        <div>
                          <p className="text-xs font-semibold text-fg-primary">
                            {cfg.label}
                          </p>
                          <p className="text-[10px] text-fg-subtle">
                            {cfg.modelHint}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-fg-primary tabular-nums">
                          {item.percentage}%
                        </p>
                        <p className="text-[10px] text-fg-subtle tabular-nums">
                          {item.posts} posts
                        </p>
                      </div>
                    </div>

                    <div className="mt-2.5 h-1.5 w-full rounded-full bg-surface-hover overflow-hidden">
                      <div
                        className={cn('h-full rounded-full transition-all duration-500')}
                        style={{
                          width: `${item.percentage}%`,
                          backgroundColor: cfg.color,
                        }}
                      />
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[10px] text-fg-subtle">
                      <span>Avg slides: {item.avgSlides}</span>
                      <span>{item.posts === 1 ? '1 post' : `${item.posts} posts`}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
