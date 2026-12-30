import { useState } from 'react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Tabs,
  Skeleton,
} from '@/components/ui'
import { cn } from '@/utils/cn'

const TIMEFRAME_TABS = [
  { label: '7D', value: '7d' },
  { label: '30D', value: '30d' },
]

export function ActivityChart({ data, loading = false }) {
  const [range, setRange] = useState('7d')
  const [hoveredIndex, setHoveredIndex] = useState(null)

  const points = data?.[range] || []
  const maxVal = Math.max(1, ...points.map((d) => d.total))
  const totalInRange = points.reduce((sum, item) => sum + item.total, 0)

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="pb-4">
        <div>
          <CardTitle>Content Generation Activity</CardTitle>
          <CardDescription>
            {loading
              ? 'Loading activity metrics...'
              : `${totalInRange} carousels generated in the last ${
                  range === '7d' ? '7 days' : '30 days'
                }`}
          </CardDescription>
        </div>

        <Tabs
          tabs={TIMEFRAME_TABS}
          value={range}
          onChange={(val) => {
            setRange(val)
            setHoveredIndex(null)
          }}
          size="xs"
        />
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-between">
        {loading ? (
          <div className="h-52 flex items-end justify-between gap-3 pt-4">
            {Array.from({ length: 7 }).map((_, idx) => (
              <Skeleton
                key={idx}
                className="flex-1 rounded-t-md"
                style={{ height: `${35 + (idx % 4) * 18}%` }}
              />
            ))}
          </div>
        ) : (
          <>
            {/* Legend */}
            <div className="flex items-center gap-4 mb-4 text-[11px] text-fg-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-emerald-500" />
                OpenAI
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-violet-500" />
                Gemini
              </span>
            </div>

            {/* Stacked Bar Chart */}
            <div className="relative h-48 flex items-end gap-3 sm:gap-4 pt-6 border-b border-border-subtle">
              {/* Subtle horizontal grid lines */}
              <div className="pointer-events-none absolute inset-x-0 top-6 bottom-0 flex flex-col justify-between">
                <div className="border-t border-dashed border-border-subtle w-full" />
                <div className="border-t border-dashed border-border-subtle w-full" />
                <div className="border-t border-dashed border-border-subtle w-full" />
              </div>

              {points.map((item, idx) => {
                const openaiHeight = (item.openai / maxVal) * 100
                const geminiHeight = (item.gemini / maxVal) * 100
                const isHovered = hoveredIndex === idx

                return (
                  <div
                    key={item.label}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    className="relative z-10 flex-1 h-full flex flex-col items-center justify-end group"
                  >
                    {/* Hover Tooltip */}
                    {isHovered && (
                      <div className="absolute -top-2 -translate-y-full px-2.5 py-1.5 rounded-lg bg-surface-elevated border border-border-default studio-elevated text-[10px] whitespace-nowrap z-20 pointer-events-none">
                        <p className="font-semibold text-fg-primary mb-0.5">
                          {item.label}: {item.total} posts
                        </p>
                        <p className="text-emerald-400">OpenAI: {item.openai}</p>
                        <p className="text-violet-400">Gemini: {item.gemini}</p>
                      </div>
                    )}

                    <div
                      className={cn(
                        'w-full max-w-[44px] h-[calc(100%-24px)] flex flex-col justify-end transition-opacity duration-150',
                        hoveredIndex !== null && !isHovered && 'opacity-50'
                      )}
                    >
                        <div
                          className="w-full flex flex-col overflow-hidden rounded-t-md transition-all duration-300"
                          style={{
                            height:
                              item.total === 0
                                ? '4px'
                                : `${Math.max(10, openaiHeight + geminiHeight)}%`,
                          }}
                        >
                          {item.total === 0 ? (
                            <div className="w-full h-full bg-surface-hover rounded-t-sm" />
                          ) : (
                            <>
                              <div
                                className="w-full bg-violet-500/90 group-hover:bg-violet-400 transition-colors"
                                style={{
                                  flex: item.gemini,
                                }}
                              />
                              <div
                                className="w-full bg-emerald-500/85 group-hover:bg-emerald-400 transition-colors"
                                style={{
                                  flex: item.openai,
                                }}
                              />
                            </>
                          )}
                        </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* X-axis Labels */}
            <div className="flex items-center gap-3 sm:gap-4 pt-2.5">
              {points.map((item, idx) => (
                <span
                  key={item.label}
                  className={cn(
                    'flex-1 text-center text-[11px] transition-colors',
                    hoveredIndex === idx
                      ? 'text-fg-primary font-medium'
                      : 'text-fg-subtle'
                  )}
                >
                  {item.label}
                </span>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
