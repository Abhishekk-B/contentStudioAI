import { useCallback, useEffect, useMemo, useState } from 'react'
import { contentService } from '@/services/contentService'
import { useUIStore } from '@/store/useUIStore'
import { toast } from '@/store/useToastStore'

function computeStats(posts) {
  const counts = {
    total: posts.length,
    draft: 0,
    approved: 0,
    scheduled: 0,
    published: 0,
    failed: 0,
  }

  for (const post of posts) {
    const key = post.status || 'draft'
    if (key in counts) {
      counts[key] += 1
    } else {
      counts.draft += 1
    }
  }

  return counts
}

function computeProviderUsage(posts) {
  const buckets = {
    openai: { posts: 0, slidesTotal: 0 },
    gemini: { posts: 0, slidesTotal: 0 },
  }

  for (const post of posts) {
    const provider = (post.provider_used || 'gemini').toLowerCase()
    if (!buckets[provider]) {
      buckets[provider] = { posts: 0, slidesTotal: 0 }
    }
    buckets[provider].posts += 1
    buckets[provider].slidesTotal += Array.isArray(post.slides)
      ? post.slides.length
      : 0
  }

  const total = posts.length || 1
  return Object.entries(buckets).map(([provider, info]) => ({
    provider,
    posts: info.posts,
    percentage: posts.length === 0 ? 0 : Math.round((info.posts / total) * 100),
    avgSlides: info.posts > 0 ? (info.slidesTotal / info.posts).toFixed(1) : '0.0',
  }))
}

function computePopularTopics(posts) {
  const topicMap = new Map()

  for (const post of posts) {
    const key = (post.topic || 'Untitled').trim()
    const current = topicMap.get(key) || {
      name: key,
      count: 0,
      niche: post.niche || 'General',
    }
    current.count += 1
    topicMap.set(key, current)
  }

  return Array.from(topicMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
}

function computeActivity(posts) {
  const now = new Date()

  // Last 7 days (daily buckets)
  const daily = []
  for (let i = 6; i >= 0; i -= 1) {
    const day = new Date(now)
    day.setHours(0, 0, 0, 0)
    day.setDate(day.getDate() - i)
    const key = day.toISOString().slice(0, 10)
    const label = day.toLocaleDateString('en-US', { weekday: 'short' })
    daily.push({ key, label, openai: 0, gemini: 0, total: 0 })
  }

  // Last 4 weeks (weekly buckets)
  const weekly = Array.from({ length: 4 }, (_, idx) => ({
    label: `Wk ${idx + 1}`,
    openai: 0,
    gemini: 0,
    total: 0,
  }))

  const dailyByKey = new Map(daily.map((d) => [d.key, d]))

  for (const post of posts) {
    if (!post.created_at) continue
    const created = new Date(post.created_at)
    const provider = (post.provider_used || 'gemini').toLowerCase()

    const dayKey = new Date(
      created.getFullYear(),
      created.getMonth(),
      created.getDate()
    )
      .toISOString()
      .slice(0, 10)

    const dayBucket = dailyByKey.get(dayKey)
    if (dayBucket) {
      if (provider === 'openai') dayBucket.openai += 1
      else dayBucket.gemini += 1
      dayBucket.total += 1
    }

    const diffDays = Math.floor((now.getTime() - created.getTime()) / 86400000)
    if (diffDays >= 0 && diffDays < 28) {
      const weekIndex = 3 - Math.floor(diffDays / 7)
      const wkBucket = weekly[weekIndex]
      if (wkBucket) {
        if (provider === 'openai') wkBucket.openai += 1
        else wkBucket.gemini += 1
        wkBucket.total += 1
      }
    }
  }

  return {
    '7d': daily.map(({ key: _key, ...rest }) => rest),
    '30d': weekly,
  }
}

export function useContent({ autoFetch = true, limit = 100 } = {}) {
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(autoFetch)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)
  const setApiStatus = useUIStore((s) => s.setApiStatus)

  const fetchPosts = useCallback(
    async ({ silent = false, filters = {} } = {}) => {
      if (silent) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }
      setError(null)

      try {
        const data = await contentService.getPosts({
          skip: 0,
          limit,
          ...filters,
        })
        setPosts(Array.isArray(data) ? data : [])
        setApiStatus('connected')
      } catch (err) {
        setError(err.message || 'Failed to load posts from FastAPI.')
        setApiStatus('offline')
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [limit, setApiStatus]
  )

  useEffect(() => {
    if (!autoFetch) return
    let active = true

    contentService
      .getPosts({ skip: 0, limit })
      .then((data) => {
        if (!active) return
        setPosts(Array.isArray(data) ? data : [])
        setError(null)
        setApiStatus('connected')
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Failed to load posts from FastAPI.')
        setApiStatus('offline')
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [autoFetch, limit, setApiStatus])

  const updatePostStatus = useCallback(async (postId, payload) => {
    try {
      const updated = await contentService.updatePostStatus(postId, payload)
      setPosts((prev) =>
        prev.map((post) => (post.id === postId ? updated : post))
      )
      toast.success(
        'Status updated',
        `Post #${postId} moved to ${updated.status}.`
      )
      return updated
    } catch (err) {
      toast.error('Could not update status', err.message)
      throw err
    }
  }, [])

  const deletePost = useCallback(async (postId) => {
    try {
      await contentService.deletePost(postId)
      setPosts((prev) => prev.filter((post) => post.id !== postId))
      toast.success('Post deleted', `Post #${postId} was removed.`)
    } catch (err) {
      toast.error('Could not delete post', err.message)
      throw err
    }
  }, [])

  const stats = useMemo(() => computeStats(posts), [posts])
  const providerUsage = useMemo(() => computeProviderUsage(posts), [posts])
  const popularTopics = useMemo(() => computePopularTopics(posts), [posts])
  const activity = useMemo(() => computeActivity(posts), [posts])

  return {
    posts,
    loading,
    refreshing,
    error,
    stats,
    providerUsage,
    popularTopics,
    activity,
    fetchPosts,
    refresh: () => fetchPosts({ silent: true }),
    updatePostStatus,
    deletePost,
  }
}
