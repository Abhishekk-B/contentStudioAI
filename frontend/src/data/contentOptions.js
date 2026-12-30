export const NICHE_OPTIONS = [
  'Technology',
  'AI Engineering',
  'Python & Backend',
  'Web Development',
  'Data Science',
  'DevOps & Cloud',
  'UI/UX Design',
  'Career & Productivity',
]

export const TOPIC_SUGGESTIONS_BY_NICHE = {
  Technology: [
    '7 Git commands that save hours every week',
    'How REST APIs work explained visually',
    '5 system design concepts every developer needs',
    'Monolith vs Microservices: when to choose each',
    'Web security basics every beginner misses',
  ],
  'AI Engineering': [
    'How RAG works in 6 simple steps',
    'Prompt engineering patterns that actually work',
    'AI Agents vs Workflows: key differences',
    '5 mistakes developers make with LLM apps',
    'Structured outputs with Pydantic and JSON mode',
  ],
  'Python & Backend': [
    'FastAPI vs Flask vs Django in 2026',
    '7 Python tricks that make code cleaner',
    'Asyncio explained without the confusion',
    'PostgreSQL indexing basics for faster queries',
    'SQLAlchemy 2.0 best practices for clean APIs',
  ],
  'Web Development': [
    'React patterns that prevent unnecessary re-renders',
    'Tailwind CSS layout tricks for SaaS dashboards',
    'JWT vs Session cookies explained clearly',
    'How browser rendering works step by step',
    '10 accessibility wins you can ship today',
  ],
  'Data Science': [
    'Pandas vs Polars: which should you learn?',
    'Feature engineering tips for better models',
    'Common data visualization mistakes to avoid',
    'SQL window functions made simple',
    'Train, validation, and test splits explained',
  ],
  'DevOps & Cloud': [
    'Shrink your Python Docker image by 75%',
    'CI/CD pipeline essentials for solo builders',
    'Kubernetes concepts explained simply',
    'Environment variables vs Secrets managers',
    'Zero-downtime deployment strategies',
  ],
  'UI/UX Design': [
    'Dark mode design rules for SaaS apps',
    'Typography pairing basics for clean carousels',
    'Visual hierarchy rules that boost saves',
    'Spacing systems: why 4px/8px grids work',
    'Micro-interactions that feel effortless',
  ],
  'Career & Productivity': [
    'How to build portfolio projects that stand out',
    'Code review etiquette for faster team growth',
    'Reading documentation like a senior engineer',
    'Daily habits for consistent learning',
    'Debugging mindset: solve bugs in half the time',
  ],
}

export const TONE_OPTIONS = [
  'Friendly and educational',
  'Concise and punchy',
  'Authoritative and technical',
  'Conversational and relatable',
  'Inspiring and actionable',
  'Beginner-friendly step-by-step',
]

export const LANGUAGE_OPTIONS = [
  'English',
  'Hindi',
  'Hinglish',
  'Spanish',
  'French',
  'German',
]

export const CREATION_MODES = [
  {
    id: 'both',
    title: 'Generate Both',
    badge: 'Recommended',
    subtitle: 'Creates a saved carousel + a complementary AI Reel prompt linked together.',
  },
  {
    id: 'carousel',
    title: 'Instagram Carousel',
    badge: null,
    subtitle: 'Generate a multi-slide educational Instagram carousel post.',
  },
  {
    id: 'reel',
    title: 'AI Reel Prompt',
    badge: null,
    subtitle: 'Generate a copy-paste prompt for an external AI video-generation tool.',
  },
]

export const REEL_DURATION_OPTIONS = [
  { value: 15, label: '15 sec', hint: 'Quick hook / punchy tip' },
  { value: 30, label: '30 sec', hint: 'Optimal Reel length' },
  { value: 45, label: '45 sec', hint: 'Deeper walkthrough' },
  { value: 60, label: '60 sec', hint: 'Full mini-tutorial' },
]

export const REEL_STYLE_OPTIONS = [
  'Cinematic',
  'Educational',
  'Animated',
  'Realistic',
  'Tech/Developer',
]

export const REEL_LANGUAGE_OPTIONS = ['English', 'Hindi', 'Hinglish']

export const REEL_ASPECT_RATIO_OPTIONS = [
  { value: '9:16', label: '9:16 Vertical', hint: 'Reels / Shorts' },
  { value: '16:9', label: '16:9 Landscape', hint: 'YouTube / Wide' },
  { value: '1:1', label: '1:1 Square', hint: 'Feed / Cross-post' },
]

export const PROVIDER_CARDS = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    subtitle: 'Fast structured generation with creative hooks',
    badge: 'Default',
    accentClass: 'border-violet-500/50 bg-violet-500/10',
    dotClass: 'bg-violet-400',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    subtitle: 'Polished educational copy and crisp slide flow',
    badge: 'GPT',
    accentClass: 'border-emerald-500/50 bg-emerald-500/10',
    dotClass: 'bg-emerald-400',
  },
]

export const GENERATION_STAGES = [
  {
    id: 'validate',
    label: 'Preparing prompt & constraints',
    detail: 'Applying niche, tone, slide count, and audience rules.',
  },
  {
    id: 'generate',
    label: 'Generating carousel with AI',
    detail: 'Crafting hook, slides, visual directions, caption & hashtags.',
  },
  {
    id: 'structure',
    label: 'Validating JSON structure',
    detail: 'Checking slide sequence and formatting requirements.',
  },
  {
    id: 'save',
    label: 'Saving draft to PostgreSQL',
    detail: 'Persisting carousel with initial status set to draft.',
  },
]
