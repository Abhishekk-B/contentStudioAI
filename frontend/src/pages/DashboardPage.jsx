import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FileStack,
  FilePenLine,
  CheckCircle2,
  CalendarClock,
  Send,
  AlertOctagon,
  RefreshCw,
  Layers,
  Clock,
  AlertTriangle,
  Palette,
} from 'lucide-react'
import { useContent } from '@/hooks/useContent'
import { QuickCreateBanner } from '@/components/dashboard/QuickCreateBanner'
import { StatCard } from '@/components/dashboard/StatCard'
import { ActivityChart } from '@/components/dashboard/ActivityChart'
import { ProviderUsageCard } from '@/components/dashboard/ProviderUsageCard'
import { RecentContentTable } from '@/components/dashboard/RecentContentTable'
import { PopularTopicsCard } from '@/components/dashboard/PopularTopicsCard'
import {
  Button,
  Badge,
  Modal,
  ErrorBanner,
  Input,
  Label,
} from '@/components/ui'
import {
  POST_STATUS_CONFIG,
  AI_PROVIDER_CONFIG,
  ALLOWED_STATUS_TRANSITIONS,
} from '@/utils/constants'
import {
  formatNumber,
  formatRelativeTime,
  formatDateTime,
} from '@/utils/formatters'
import { toast } from '@/store/useToastStore'

function toLocalDatetimeInput(value) {
  const date = value ? new Date(value) : new Date(Date.now() + 24 * 3600 * 1000)
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function DashboardPage() {
  const navigate = useNavigate()
  const {
    posts,
    loading,
    refreshing,
    error,
    stats,
    providerUsage,
    popularTopics,
    activity,
    refresh,
    updatePostStatus,
  } = useContent({ autoFetch: true, limit: 100 })

  const [selectedPost, setSelectedPost] = useState(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [scheduleInput, setScheduleInput] = useState(() => toLocalDatetimeInput())
  const [showSchedulePicker, setShowSchedulePicker] = useState(false)

  const handleOpenPost = (post) => {
    setSelectedPost(post)
    setShowSchedulePicker(false)
    setScheduleInput(toLocalDatetimeInput(post.scheduled_at))
  }

  const handleStatusChange = async (targetStatus) => {
    if (!selectedPost) return

    if (targetStatus === 'scheduled' && !showSchedulePicker) {
      setShowSchedulePicker(true)
      return
    }

    const payload = { status: targetStatus }
    if (targetStatus === 'scheduled') {
      const parsed = new Date(scheduleInput)
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
        toast.warning(
          'Invalid schedule time',
          'Please pick a future date and time to schedule this post.'
        )
        return
      }
      payload.scheduled_at = parsed.toISOString()
    }

    setUpdatingStatus(true)
    try {
      const updated = await updatePostStatus(selectedPost.id, payload)
      setSelectedPost(updated)
      setShowSchedulePicker(false)
    } catch {
      // Error toast already handled in useContent
    } finally {
      setUpdatingStatus(false)
    }
  }

  const allowedNextStatuses = selectedPost
    ? ALLOWED_STATUS_TRANSITIONS[selectedPost.status] || []
    : []

  const recentPosts = posts.slice(0, 8)
  const showSkeleton = loading && !refreshing

  return (
    <div className="space-y-6">
      {/* Page Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-fg-primary">
            Content Studio Dashboard
          </h2>
          <p className="text-xs sm:text-sm text-fg-muted mt-0.5">
            Live metrics synced from PostgreSQL via FastAPI.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {stats.failed > 0 && (
            <Badge variant="danger" dot dotClass="bg-rose-400">
              <AlertOctagon className="h-3 w-3" />
              {stats.failed} failed
            </Badge>
          )}
          <Button
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={async () => {
              await refresh()
              toast.success('Synced with backend', 'Dashboard metrics updated.')
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <ErrorBanner
          title="Could not connect to FastAPI backend"
          message={error}
          onRetry={refresh}
        />
      )}

      {/* Quick Create Hero */}
      <QuickCreateBanner />

      {/* KPI Cards — Full Post Lifecycle */}
      <section
        aria-label="Content metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4"
      >
        <StatCard
          label="Total Posts"
          value={formatNumber(stats.total)}
          helper="All saved carousels"
          icon={FileStack}
          accent="violet"
          loading={showSkeleton}
        />
        <StatCard
          label="Draft"
          value={formatNumber(stats.draft)}
          helper="Not yet reviewed"
          icon={FilePenLine}
          accent="zinc"
          loading={showSkeleton}
        />
        <StatCard
          label="Approved"
          value={formatNumber(stats.approved)}
          helper="Reviewed & ready"
          icon={CheckCircle2}
          accent="sky"
          loading={showSkeleton}
        />
        <StatCard
          label="Scheduled"
          value={formatNumber(stats.scheduled)}
          helper="Queued for future publish"
          icon={CalendarClock}
          accent="violet"
          loading={showSkeleton}
        />
        <StatCard
          label="Published"
          value={formatNumber(stats.published)}
          helper="Successfully posted"
          icon={Send}
          accent="emerald"
          loading={showSkeleton}
        />
      </section>

      {/* Activity & AI Provider Usage */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2">
          <ActivityChart data={activity} loading={showSkeleton} />
        </div>
        <div>
          <ProviderUsageCard usage={providerUsage} loading={showSkeleton} />
        </div>
      </section>

      {/* Recent Content & Popular Topics */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2">
          <RecentContentTable
            posts={recentPosts}
            loading={showSkeleton}
            onSelectPost={handleOpenPost}
          />
        </div>
        <div>
          <PopularTopicsCard topics={popularTopics} loading={showSkeleton} />
        </div>
      </section>

      {/* Post Preview + Live Status Lifecycle Modal */}
      <Modal
        open={Boolean(selectedPost)}
        onClose={() => {
          setSelectedPost(null)
          setShowSchedulePicker(false)
        }}
        title={selectedPost?.title || ''}
        description={
          selectedPost
            ? `Post #${selectedPost.id} · ${selectedPost.topic} · Created ${formatRelativeTime(
                selectedPost.created_at
              )}`
            : ''
        }
        size="lg"
        footer={
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedPost(null)
                setShowSchedulePicker(false)
              }}
            >
              Close
            </Button>
            {selectedPost && (
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  navigate(`/studio/${selectedPost.id}?step=design`, {
                    state: { post: selectedPost },
                  })
                }
              >
                <Palette className="h-3.5 w-3.5" />
                Open in Studio
              </Button>
            )}
          </div>
        }
      >
        {selectedPost && (
          <div className="space-y-4">
            {/* Badges Row */}
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  POST_STATUS_CONFIG[selectedPost.status]?.variant || 'neutral'
                }
                dot
                dotClass={POST_STATUS_CONFIG[selectedPost.status]?.dotClass}
              >
                {POST_STATUS_CONFIG[selectedPost.status]?.label ||
                  selectedPost.status}
              </Badge>
              <Badge variant="brand">
                {AI_PROVIDER_CONFIG[selectedPost.provider_used]?.label ||
                  selectedPost.provider_used}
              </Badge>
              <Badge variant="neutral">
                <Layers className="h-3 w-3" />
                {selectedPost.slides?.length ?? 0} slides
              </Badge>
              <Badge variant="neutral">{selectedPost.image_style}</Badge>
            </div>

            {/* Scheduling / Published / Error Metadata */}
            {selectedPost.scheduled_at && (
              <div className="flex items-center gap-2 rounded-lg bg-violet-500/10 border border-violet-500/20 px-3.5 py-2 text-xs text-violet-300">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Scheduled for{' '}
                  <strong>{formatDateTime(selectedPost.scheduled_at)}</strong>
                </span>
              </div>
            )}

            {selectedPost.published_at && (
              <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2 text-xs text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Published on{' '}
                  <strong>{formatDateTime(selectedPost.published_at)}</strong>
                </span>
              </div>
            )}

            {selectedPost.publish_error && (
              <div className="flex items-start gap-2 rounded-lg bg-rose-500/10 border border-rose-500/20 px-3.5 py-2 text-xs text-rose-300">
                <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <span>
                  Last error: {selectedPost.publish_error}
                </span>
              </div>
            )}

            {/* Lifecycle Transition Controls */}
            <div className="rounded-xl bg-surface-inset border border-border-subtle p-4 space-y-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
                  Workflow Status
                </p>
                <p className="text-xs text-fg-muted mt-0.5">
                  {POST_STATUS_CONFIG[selectedPost.status]?.description ||
                    'Update the post lifecycle status.'}
                </p>
              </div>

              {allowedNextStatuses.length === 0 ? (
                <p className="text-xs text-emerald-400">
                  This post is published (final lifecycle state).
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {allowedNextStatuses.map((next) => (
                    <Button
                      key={next}
                      size="xs"
                      variant={
                        next === 'approved' || next === 'scheduled'
                          ? 'primary'
                          : next === 'failed'
                            ? 'danger'
                            : 'secondary'
                      }
                      loading={updatingStatus}
                      onClick={() => handleStatusChange(next)}
                    >
                      Mark as {POST_STATUS_CONFIG[next]?.label || next}
                    </Button>
                  ))}
                </div>
              )}

              {showSchedulePicker && (
                <div className="pt-2 border-t border-border-subtle flex flex-col sm:flex-row sm:items-end gap-2.5">
                  <div className="flex-1">
                    <Label htmlFor="schedule-datetime">
                      Schedule date &amp; time
                    </Label>
                    <Input
                      id="schedule-datetime"
                      type="datetime-local"
                      value={scheduleInput}
                      onChange={(e) => setScheduleInput(e.target.value)}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setShowSchedulePicker(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      loading={updatingStatus}
                      onClick={() => handleStatusChange('scheduled')}
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                      Confirm Schedule
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Hook & Caption Preview */}
            <div className="rounded-xl bg-surface-inset border border-border-subtle p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                Hook
              </p>
              <p className="text-sm text-fg-primary leading-relaxed">
                {selectedPost.hook}
              </p>
            </div>

            <div className="rounded-xl bg-surface-inset border border-border-subtle p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                Caption Preview
              </p>
              <p className="text-sm text-fg-secondary leading-relaxed">
                {selectedPost.caption}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {selectedPost.hashtags?.map((tag) => (
                  <span
                    key={tag}
                    className="text-[11px] font-mono px-2 py-0.5 rounded bg-violet-500/10 text-violet-400"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
