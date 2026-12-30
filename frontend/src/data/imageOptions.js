export const IMAGE_STYLE_PRESETS = [
  {
    id: 'Minimalist',
    label: 'Minimalist',
    hint: 'Clean shapes & breathing room',
    swatch: 'from-slate-200 via-zinc-300 to-slate-400',
  },
  {
    id: 'Modern technology',
    label: 'Modern technology',
    hint: 'Dark studio & subtle glow',
    swatch: 'from-indigo-900 via-violet-700 to-cyan-500',
  },
  {
    id: 'Futuristic',
    label: 'Futuristic',
    hint: 'Holographic sci-fi depth',
    swatch: 'from-fuchsia-600 via-violet-700 to-sky-500',
  },
  {
    id: 'Editorial',
    label: 'Editorial',
    hint: 'Magazine polish & texture',
    swatch: 'from-stone-700 via-amber-800 to-stone-900',
  },
  {
    id: '3D illustration',
    label: '3D illustration',
    hint: 'Soft studio matte renders',
    swatch: 'from-purple-500 via-pink-500 to-orange-400',
  },
  {
    id: 'Flat illustration',
    label: 'Flat illustration',
    hint: 'Crisp modern vector style',
    swatch: 'from-emerald-500 via-teal-500 to-sky-500',
  },
  {
    id: 'Gradient',
    label: 'Gradient',
    hint: 'Rich mesh color transitions',
    swatch: 'from-violet-600 via-fuchsia-500 to-rose-500',
  },
  {
    id: 'Photorealistic',
    label: 'Photorealistic',
    hint: 'Natural lighting & lens DOF',
    swatch: 'from-zinc-600 via-slate-700 to-neutral-900',
  },
  {
    id: 'Professional infographic',
    label: 'Professional infographic',
    hint: 'Structured grid backdrop',
    swatch: 'from-blue-600 via-indigo-600 to-slate-800',
  },
]

export const ASPECT_RATIO_OPTIONS = [
  {
    id: '1:1',
    label: 'Square (1:1)',
    dimensions: '1080 × 1080',
    boxClass: 'w-5 h-5',
  },
  {
    id: '4:5',
    label: 'Portrait (4:5)',
    dimensions: '1080 × 1350',
    boxClass: 'w-4 h-5',
  },
  {
    id: '9:16',
    label: 'Story / Reel (9:16)',
    dimensions: '1080 × 1920',
    boxClass: 'w-3.5 h-6',
  },
]

export const IMAGE_PROVIDER_OPTIONS = [
  {
    id: 'openai',
    label: 'OpenAI',
    hint: 'gpt-image-1 series',
    dotClass: 'bg-emerald-400',
  },
  {
    id: 'gemini',
    label: 'Gemini',
    hint: 'Gemini image models',
    dotClass: 'bg-violet-400',
  },
]
