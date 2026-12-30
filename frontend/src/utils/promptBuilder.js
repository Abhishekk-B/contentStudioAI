/**
 * Smart prompt builders for manual image / content creation when free-tier
 * AI API quotas are exhausted (copy & paste into Gemini Web, ChatGPT, Ideogram,
 * Midjourney, Canva, etc., then upload the finished visual back into the slide).
 */

export function inferTemplateFromImageStyle(imageStyle = '') {
  const s = (imageStyle || '').toLowerCase()
  if (s.includes('minimal')) return 'minimal'
  if (s.includes('editorial') || s.includes('magazine') || s.includes('serif')) return 'editorial'
  if (s.includes('gradient') || s.includes('vibrant') || s.includes('mesh')) return 'gradient'
  if (s.includes('infographic') || s.includes('diagram') || s.includes('educational')) return 'infographic'
  if (s.includes('corporate') || s.includes('professional') || s.includes('navy') || s.includes('business')) return 'professional'
  if (s.includes('modern')) return 'modern'
  return 'modern'
}

export function buildCoverImagePrompt(post, style = 'Modern technology', aspectRatio = '4:5') {
  if (!post) return ''
  return [
    `Create a high-craft Instagram carousel COVER background illustration (${aspectRatio} aspect ratio).`,
    `Topic: ${post.title || post.topic}.`,
    `Hook mood: ${post.hook || ''}`.trim(),
    `Visual style: ${style || post.image_style || 'Modern technology'}.`,
    'Leave clean balanced negative space in the center for bold overlaid typography.',
    'IMPORTANT: Do NOT include any text, letters, words, numbers, logos, or watermarks in the image.',
  ].join('\n')
}

export function buildSlideImagePrompt(
  slide,
  post,
  style = 'Modern technology',
  aspectRatio = '4:5'
) {
  if (!slide) return ''
  const slideNum = slide.slide_number ?? 1
  const visual = (slide.visual_direction || '').trim()
  return [
    `Create a high-craft Instagram carousel background visual for Slide ${String(slideNum).padStart(2, '0')} (${aspectRatio} aspect ratio).`,
    `Concept: ${visual || slide.heading || post?.topic || 'Clean tech illustration'}.`,
    `Context: ${slide.heading || ''} — ${post?.topic || ''}.`,
    `Visual style: ${style || post?.image_style || 'Modern technology'}.`,
    'Composition: cohesive studio lighting, clean negative space for readable text overlay.',
    'IMPORTANT: Do NOT include any text, letters, words, numbers, logos, or watermarks in the image.',
  ].join('\n')
}

export function buildAllImagePromptsPack(post, style, aspectRatio = '4:5') {
  if (!post) return ''
  const effectiveStyle = style || post.image_style || 'Modern technology'
  const blocks = [
    `=== INSTAGRAM CAROUSEL IMAGE PROMPT PACK ===`,
    `Post: ${post.title}`,
    `Topic: ${post.topic}`,
    `Style: ${effectiveStyle} | Aspect Ratio: ${aspectRatio}`,
    '',
    `DELIVERY INSTRUCTIONS:`,
    `1. Generate ALL images below in one batch with consistent ${effectiveStyle} styling (${aspectRatio}).`,
    `2. Save them with exact filenames: cover.png, ${(post.slides || []).map((s, i) => `slide_${String(s.slide_number ?? i + 1).padStart(2, '0')}.png`).join(', ')}.`,
    `3. If your interface supports file creation/code execution, compress all generated images into a SINGLE downloadable ZIP archive named carousel_images.zip so I can download everything in one click.`,
    '',
    `--- COVER (save as: cover.png) ---`,
    buildCoverImagePrompt(post, effectiveStyle, aspectRatio),
  ]

  for (const [idx, slide] of (post.slides || []).entries()) {
    const num = String(slide.slide_number ?? idx + 1).padStart(2, '0')
    blocks.push(
      '',
      `--- SLIDE ${num} (save as: slide_${num}.png): ${slide.heading || ''} ---`,
      buildSlideImagePrompt(slide, post, effectiveStyle, aspectRatio)
    )
  }

  return blocks.join('\n')
}

export function buildDirectPosterPrompt(
  slide,
  post,
  {
    style = 'Modern technology',
    aspectRatio = '4:5',
    brandHandle = '@contentstudio.ai',
    index = 0,
    total = 6,
    isCover = false,
  } = {}
) {
  if (!post) return ''
  const num = String(isCover ? 1 : (slide?.slide_number ?? index + 1)).padStart(2, '0')
  const totalStr = String(Math.max(1, total)).padStart(2, '0')
  const heading = isCover ? post.title : (slide?.heading || `Slide ${num}`)
  const body = isCover ? post.hook : (slide?.content || '')
  const visual = isCover
    ? (post.image_style || 'Clean modern developer illustration')
    : (slide?.visual_direction || 'Clean modern abstract visual')

  return [
    `Design a COMPLETE, publish-ready Instagram carousel slide poster (${aspectRatio} aspect ratio).`,
    `Slide number badge (top-right): "${isCover ? 'COVER' : `${num} / ${totalStr}`}"`,
    brandHandle ? `Brand handle (top-left, subtle): "${brandHandle}"` : '',
    `EXACT HEADING TEXT (bold, crisp, spelled verbatim): "${heading}"`,
    body ? `EXACT BODY TEXT (clean readable font, spelled verbatim): "${body}"` : '',
    `Background & visual art direction: ${visual}. Style: ${style}.`,
    'Rules: Maintain cohesive colors, typography, spacing, and visual branding across the entire carousel series. Ensure high contrast between text and background. Zero typos, zero extra random words, zero watermarks.',
  ]
    .filter(Boolean)
    .join('\n')
}

export function buildAllDirectPosterPrompts(post, opts = {}) {
  if (!post) return ''
  const slides = post.slides || []
  const total = slides.length
  const ratio = opts.aspectRatio || '4:5'
  const style = opts.style || 'Modern technology'

  const fileList = [
    'cover.png',
    ...slides.map((s, i) => `slide_${String(s.slide_number ?? i + 1).padStart(2, '0')}.png`),
  ].join(', ')

  const sections = [
    `=== FINISHED INSTAGRAM CAROUSEL POSTER PROMPTS (WITH TEXT) ===`,
    `Please generate ${total + 1} matching Instagram carousel images (${ratio}) in one cohesive ${style} design system, spelling all quoted text verbatim.`,
    `Post: ${post.title}`,
    '',
    `DELIVERY INSTRUCTIONS:`,
    `1. Generate ALL ${total + 1} slide posters below with identical colors, typography, margins, and visual branding.`,
    `2. Name each image exactly: ${fileList}.`,
    `3. If you support file export / Python code execution, package ALL generated images into a SINGLE compressed downloadable ZIP archive named carousel_posters.zip so I can download every slide in one click.`,
    '',
    `--- IMAGE 00: COVER (save as: cover.png) ---`,
    buildDirectPosterPrompt(null, post, { ...opts, isCover: true, total }),
  ]

  slides.forEach((slide, idx) => {
    const num = String(slide.slide_number ?? idx + 1).padStart(2, '0')
    sections.push(
      '',
      `--- IMAGE ${num}: SLIDE ${num} (save as: slide_${num}.png) ---`,
      buildDirectPosterPrompt(slide, post, { ...opts, index: idx, total, isCover: false })
    )
  })

  return sections.join('\n')
}

export function buildManualContentGenerationPrompt({
  niche = 'Technology',
  topic = '',
  audience = 'Beginner developers',
  slideCount = 6,
  language = 'English',
  tone = 'Friendly and educational',
} = {}) {
  return `You are an expert Instagram technology content strategist.
Create a ${slideCount}-slide educational Instagram carousel and return ONLY a single valid, downloadable JSON object (save it as carousel.json if your interface supports file downloads, or wrap it in one \`\`\`json code block) matching this exact schema:

{
  "topic": "${topic || 'Choose an evergreen topic'}",
  "title": "Engaging carousel title",
  "hook": "Strong opening hook",
  "slides": [
    {
      "slide_number": 1,
      "heading": "Short punchy heading",
      "content": "Concise single-idea explanation (under 220 characters)",
      "visual_direction": "Text-free visual background prompt for this slide"
    }
  ],
  "caption": "Engaging Instagram caption",
  "hashtags": ["#tag1", "#tag2", "#tag3"],
  "call_to_action": "Clear CTA",
  "image_style": "Consistent visual aesthetic"
}

Brief:
- Niche: ${niche}
- Topic: ${topic || 'Choose a useful evergreen topic'}
- Target audience: ${audience}
- Slides: exactly ${slideCount}
- Language: ${language}
- Tone: ${tone}
`
}
