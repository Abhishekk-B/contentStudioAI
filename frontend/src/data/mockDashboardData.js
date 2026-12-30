/**
 * PHASE 1 MOCK DATA — STRICTLY FOR INITIAL UI DEVELOPMENT
 * -----------------------------------------------------------------------------
 * All data in this file is placeholder data matching the shape of the existing
 * FastAPI backend (`GeneratedPostResponse` in `app/schemas/post.py`) plus a
 * frontend `status` field for workflow display.
 *
 * Starting in Phase 2, dashboard metrics and recent posts will be loaded from:
 *   GET /api/v1/content/
 */

const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString()
const daysAgo = (d) => new Date(Date.now() - d * 86400 * 1000).toISOString()

export const MOCK_USER = {
  name: 'Abhishek',
  role: 'Creator Workspace',
  email: 'abhishek@contentstudio.ai',
  handle: '@abhishek.builds',
  initials: 'AB',
}

export const INITIAL_MOCK_NOTIFICATIONS = [
  {
    id: 'n-1',
    title: 'Carousel draft ready',
    message: '"7 FastAPI Patterns Every Dev Should Know" saved as draft.',
    time: '12m ago',
    read: false,
    type: 'success',
  },
  {
    id: 'n-2',
    title: 'Gemini generation complete',
    message: '6 slides generated with visual directions and hashtags.',
    time: '2h ago',
    read: false,
    type: 'info',
  },
  {
    id: 'n-3',
    title: 'FastAPI connected',
    message: 'Dashboard metrics and lifecycle statuses now sync with PostgreSQL.',
    time: 'Just now',
    read: true,
    type: 'success',
  },
]

export const MOCK_STATS = {
  total: 42,
  draft: 14,
  approved: 18,
  published: 10,
  trends: {
    total: '+18%',
    draft: '4 new',
    approved: '+12%',
    published: '+6%',
  },
}

export const MOCK_ACTIVITY = {
  '7d': [
    { label: 'Mon', openai: 2, gemini: 1, total: 3 },
    { label: 'Tue', openai: 3, gemini: 2, total: 5 },
    { label: 'Wed', openai: 1, gemini: 3, total: 4 },
    { label: 'Thu', openai: 4, gemini: 3, total: 7 },
    { label: 'Fri', openai: 3, gemini: 2, total: 5 },
    { label: 'Sat', openai: 2, gemini: 4, total: 6 },
    { label: 'Sun', openai: 3, gemini: 2, total: 5 },
  ],
  '30d': [
    { label: 'Wk 1', openai: 5, gemini: 3, total: 8 },
    { label: 'Wk 2', openai: 6, gemini: 5, total: 11 },
    { label: 'Wk 3', openai: 4, gemini: 6, total: 10 },
    { label: 'Wk 4', openai: 7, gemini: 6, total: 13 },
  ],
}

export const MOCK_PROVIDER_USAGE = [
  {
    provider: 'openai',
    posts: 24,
    percentage: 57,
    avgSlides: 6.4,
    avgLatency: '3.2s',
  },
  {
    provider: 'gemini',
    posts: 18,
    percentage: 43,
    avgSlides: 6.1,
    avgLatency: '2.6s',
  },
]

export const MOCK_POPULAR_TOPICS = [
  { name: 'Python & FastAPI', count: 11, niche: 'Backend' },
  { name: 'AI Agents & LLMs', count: 9, niche: 'AI Engineering' },
  { name: 'React Performance', count: 7, niche: 'Frontend' },
  { name: 'System Design', count: 6, niche: 'Architecture' },
  { name: 'PostgreSQL Tips', count: 5, niche: 'Database' },
  { name: 'Clean Code Habits', count: 4, niche: 'Engineering' },
]

export const MOCK_RECENT_POSTS = [
  {
    id: 101,
    topic: 'FastAPI Async Patterns',
    title: '7 FastAPI Patterns Every Backend Dev Should Know',
    hook: 'Stop blocking your event loop with these sneaky FastAPI mistakes.',
    slides: Array.from({ length: 7 }, (_, i) => ({
      slide_number: i + 1,
      heading: `Pattern ${i + 1}`,
      content: 'Concise educational breakdown for carousel rendering.',
      visual_direction: 'Dark technical diagram with subtle violet accents.',
    })),
    caption: 'Save this carousel for your next FastAPI API refactor.',
    hashtags: ['#fastapi', '#python', '#backend', '#webdev'],
    call_to_action: 'Save for later and share with your team.',
    image_style: 'Dark technology',
    provider_used: 'openai',
    niche: 'Technology',
    audience: 'Intermediate Python developers',
    status: 'draft',
    created_at: hoursAgo(2),
  },
  {
    id: 102,
    topic: 'PostgreSQL Indexing',
    title: 'Why Your Postgres Queries Are Slow (And 5 Fixes)',
    hook: 'A single missing index turned a 4s query into 8ms.',
    slides: Array.from({ length: 6 }, (_, i) => ({
      slide_number: i + 1,
      heading: `Index Tip ${i + 1}`,
      content: 'Practical database optimization advice.',
      visual_direction: 'Minimalist split comparison graphic.',
    })),
    caption: 'Understand B-Tree, GIN, and partial indexes in 6 slides.',
    hashtags: ['#postgresql', '#database', '#sql', '#backend'],
    call_to_action: 'Follow for weekly backend deep dives.',
    image_style: 'Minimalist',
    provider_used: 'gemini',
    niche: 'Database',
    audience: 'Full-stack developers',
    status: 'approved',
    created_at: hoursAgo(9),
  },
  {
    id: 103,
    topic: 'AI Agents Roadmap',
    title: 'Build Production AI Agents Without the Hype',
    hook: 'Most agent demos fail in prod. Here is the architecture that sticks.',
    slides: Array.from({ length: 8 }, (_, i) => ({
      slide_number: i + 1,
      heading: `Layer ${i + 1}`,
      content: 'Structured AI engineering concept.',
      visual_direction: 'Modern futuristic node workflow illustration.',
    })),
    caption: 'Tool calling, evals, retries, and guardrails explained simply.',
    hashtags: ['#ai', '#llm', '#aiengineering', '#python'],
    call_to_action: 'Bookmark this blueprint before building.',
    image_style: 'Futuristic',
    provider_used: 'openai',
    niche: 'AI Engineering',
    audience: 'Developers exploring AI',
    status: 'published',
    created_at: daysAgo(1),
  },
  {
    id: 104,
    topic: 'React 19 Patterns',
    title: '6 Clean React Habits That Cut Re-renders in Half',
    hook: 'You probably do not need useMemo everywhere.',
    slides: Array.from({ length: 6 }, (_, i) => ({
      slide_number: i + 1,
      heading: `Habit ${i + 1}`,
      content: 'Actionable React architecture insight.',
      visual_direction: 'Clean editorial card with syntax highlights.',
    })),
    caption: 'Write calmer, faster React components with less boilerplate.',
    hashtags: ['#reactjs', '#javascript', '#frontend', '#coding'],
    call_to_action: 'Which habit do you use most? Comment below.',
    image_style: 'Editorial',
    provider_used: 'gemini',
    niche: 'Frontend',
    audience: 'Beginner to mid React developers',
    status: 'approved',
    created_at: daysAgo(2),
  },
  {
    id: 105,
    topic: 'Docker Optimization',
    title: 'Shrink Your Python Docker Image by 75%',
    hook: 'Stop shipping 1.2GB containers to production.',
    slides: Array.from({ length: 5 }, (_, i) => ({
      slide_number: i + 1,
      heading: `Step ${i + 1}`,
      content: 'Multi-stage builds and slim base image guidance.',
      visual_direction: 'Gradient infographic with file size bars.',
    })),
    caption: 'Faster CI builds, smaller attack surface, happier ops.',
    hashtags: ['#docker', '#devops', '#python', '#cloud'],
    call_to_action: 'Share this with someone waiting on CI.',
    image_style: 'Professional infographic',
    provider_used: 'openai',
    niche: 'DevOps',
    audience: 'Backend & DevOps engineers',
    status: 'published',
    created_at: daysAgo(3),
  },
]
