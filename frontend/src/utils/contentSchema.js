import { z } from 'zod'

/**
 * Zod schema strictly aligned with FastAPI's `ContentGenerationRequest`
 * (`app/schemas/content.py`).
 */
export const contentGenerationSchema = z.object({
  niche: z
    .string()
    .trim()
    .min(2, 'Please enter or select a niche (at least 2 characters).')
    .max(100, 'Niche must be 100 characters or fewer.'),
  topic: z
    .string()
    .trim()
    .max(200, 'Topic must be 200 characters or fewer.')
    .refine(
      (val) => val.length === 0 || val.length >= 4,
      'Enter at least 4 characters, or leave blank for AI to choose a topic.'
    ),
  audience: z
    .string()
    .trim()
    .min(3, 'Describe your target audience (at least 3 characters).')
    .max(255, 'Audience must be 255 characters or fewer.'),
  post_type: z.enum(['carousel']),
  slide_count: z.coerce
    .number()
    .int('Slide count must be a whole number.')
    .min(3, 'Minimum 3 slides required.')
    .max(10, 'Maximum 10 slides allowed.'),
  language: z
    .string()
    .trim()
    .min(2, 'Please select a language.')
    .max(50, 'Language must be 50 characters or fewer.'),
  tone: z
    .string()
    .trim()
    .min(2, 'Please choose or enter a tone.')
    .max(100, 'Tone must be 100 characters or fewer.'),
  provider: z.enum(['openai', 'gemini']),
})

export const DEFAULT_CONTENT_FORM_VALUES = {
  niche: 'Technology',
  topic: '',
  audience: 'Beginner developers',
  post_type: 'carousel',
  slide_count: 6,
  language: 'English',
  tone: 'Friendly and educational',
  provider: 'gemini',
}
