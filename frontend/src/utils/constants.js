import {
  LayoutDashboard,
  Sparkles,
  Library,
  Settings,
  ImagePlus,
  Clapperboard,
} from 'lucide-react'

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8001'

export const NAV_ITEMS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/',
    icon: LayoutDashboard,
    description: 'Overview of your content pipeline and AI generation metrics.',
  },
  {
    id: 'create',
    label: 'Create',
    path: '/create',
    icon: Sparkles,
    badge: 'AI',
    description: 'Generate a carousel with AI or import JSON for free.',
  },
  {
    id: 'posters',
    label: 'Direct Posters',
    path: '/direct-posters',
    icon: ImagePlus,
    description: 'Create or bulk-upload finished AI slides with text baked in.',
  },
  {
    id: 'reel-prompts',
    label: 'Reel Prompts',
    path: '/reel-prompts',
    icon: Clapperboard,
    description: 'Manage, edit, copy, and regenerate saved AI video prompts.',
  },
  {
    id: 'library',
    label: 'Library',
    path: '/library',
    icon: Library,
    description: 'Manage saved carousels and browse your visual image gallery.',
  },
  {
    id: 'settings',
    label: 'Profile & Settings',
    path: '/settings',
    icon: Settings,
    description: 'Niches, smart topic bank, default Brand Kit, and theme.',
  },
]

export const POST_STATUS_CONFIG = {
  draft: {
    label: 'Draft',
    description: 'Generated, not yet reviewed',
    variant: 'neutral',
    dotClass: 'bg-zinc-400',
  },
  approved: {
    label: 'Approved',
    description: 'Reviewed and ready',
    variant: 'info',
    dotClass: 'bg-sky-400',
  },
  scheduled: {
    label: 'Scheduled',
    description: 'Assigned a publishing date/time',
    variant: 'brand',
    dotClass: 'bg-violet-400',
  },
  published: {
    label: 'Published',
    description: 'Successfully published',
    variant: 'success',
    dotClass: 'bg-emerald-400',
  },
  failed: {
    label: 'Failed',
    description: 'Publishing attempt failed',
    variant: 'danger',
    dotClass: 'bg-rose-400',
  },
}

export const ALLOWED_STATUS_TRANSITIONS = {
  draft: ['approved'],
  approved: ['draft', 'scheduled', 'published', 'failed'],
  scheduled: ['approved', 'draft', 'published', 'failed'],
  published: [],
  failed: ['draft', 'approved', 'scheduled'],
}

export const AI_PROVIDER_CONFIG = {
  openai: {
    label: 'OpenAI',
    modelHint: 'GPT-4o series',
    color: '#10b981',
    bgClass: 'bg-emerald-500/12 text-emerald-400 border-emerald-500/20',
  },
  gemini: {
    label: 'Gemini',
    modelHint: 'Google Gemini',
    color: '#8b5cf6',
    bgClass: 'bg-violet-500/12 text-violet-400 border-violet-500/20',
  },
}
