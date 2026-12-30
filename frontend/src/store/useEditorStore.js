import { create } from 'zustand'
import { useUIStore } from '@/store/useUIStore'
import { inferTemplateFromImageStyle } from '@/utils/promptBuilder'

export const DEFAULT_EDITOR_STYLE = {
  template: 'modern',
  format: '4:5',
  font: 'modern_sans',
  text_align: 'left',
  background_mode: 'template',
  background_color: '',
  gradient_end_color: '',
  text_color: '',
  accent_color: '',
  brand_handle: '@contentstudio.ai',
  logo_placement: 'top-left',
  padding: 84,
  show_page_number: true,
  show_text_overlay: true,
  show_background_image: true,
  use_ai_background_if_available: true,
  overlay_opacity: 0.62,
}

export const EDITOR_TEMPLATES = {
  minimal: {
    id: 'minimal',
    name: 'Minimal',
    bg: '#F8F9FB',
    bg_end: '#EEF1F6',
    text: '#0F172A',
    muted: '#475569',
    accent: '#6D28D9',
    default_font: 'modern_sans',
    is_dark: false,
  },
  modern: {
    id: 'modern',
    name: 'Modern',
    bg: '#11131C',
    bg_end: '#1B1E2E',
    text: '#F8FAFC',
    muted: '#CBD5E1',
    accent: '#8B5CF6',
    default_font: 'geometric',
    is_dark: true,
  },
  dark_tech: {
    id: 'dark_tech',
    name: 'Dark Technology',
    bg: '#090B12',
    bg_end: '#131628',
    text: '#F4F5F8',
    muted: '#A6B0C6',
    accent: '#A78BFA',
    default_font: 'modern_sans',
    is_dark: true,
  },
  gradient: {
    id: 'gradient',
    name: 'Gradient',
    bg: '#3B0764',
    bg_end: '#9D174D',
    text: '#FFFFFF',
    muted: '#F3E8FF',
    accent: '#F9A8D4',
    default_font: 'clean_display',
    is_dark: true,
  },
  editorial: {
    id: 'editorial',
    name: 'Editorial',
    bg: '#F7F3EB',
    bg_end: '#EDE6D8',
    text: '#1C1917',
    muted: '#57534E',
    accent: '#B45309',
    default_font: 'editorial_serif',
    is_dark: false,
  },
  professional: {
    id: 'professional',
    name: 'Professional',
    bg: '#0B192C',
    bg_end: '#132B47',
    text: '#F8FAFC',
    muted: '#B8CCE0',
    accent: '#38BDF8',
    default_font: 'classic_sans',
    is_dark: true,
  },
  infographic: {
    id: 'infographic',
    name: 'Infographic',
    bg: '#0D111A',
    bg_end: '#162033',
    text: '#F8FAFC',
    muted: '#CBD5E1',
    accent: '#34D399',
    default_font: 'geometric',
    is_dark: true,
  },
}

export const EDITOR_FONT_FAMILIES = {
  modern_sans: '"Segoe UI", "Inter", system-ui, sans-serif',
  geometric: '"Bahnschrift", "Inter", system-ui, sans-serif',
  editorial_serif: '"Georgia", ui-serif, serif',
  tech_mono: '"Consolas", "JetBrains Mono", ui-monospace, monospace',
  classic_sans: '"Arial", system-ui, sans-serif',
  clean_display: '"Trebuchet MS", "Inter", system-ui, sans-serif',
}

function renumberSlides(slides) {
  return slides.map((slide, idx) => ({ ...slide, slide_number: idx + 1 }))
}

function cloneSlides(slides) {
  return Array.isArray(slides)
    ? slides.map((s) => ({
        ...s,
        ...(s.design ? { design: { ...s.design } } : {}),
      }))
    : []
}

export function resolveSlideStyle(baseStyle, slide, fallbackImageStyle = '') {
  const smartDefault = inferTemplateFromImageStyle(fallbackImageStyle)
  const effectiveBase = {
    ...DEFAULT_EDITOR_STYLE,
    template: smartDefault,
    ...baseStyle,
  }
  if (!slide?.design || typeof slide.design !== 'object') {
    return effectiveBase
  }
  return {
    ...effectiveBase,
    ...Object.fromEntries(
      Object.entries(slide.design).filter(([, v]) => v !== undefined && v !== null)
    ),
  }
}

export const useEditorStore = create((set, get) => ({
  post: null,
  baselineSlides: [],
  slides: [],
  activeSlideIndex: 0,
  styleScope: 'slide', // 'slide' | 'all'
  styleConfig: { ...DEFAULT_EDITOR_STYLE },
  attachedImages: [],
  slideImageOverrides: {}, // { [slideIndex]: imageUrl }
  dirty: false,

  hydratePost: (post, images = []) => {
    const brandKit = useUIStore.getState().brandKit
    const inferred = inferTemplateFromImageStyle(post?.image_style)
    const preferredTpl = brandKit?.defaultTemplate || inferred
    const preset = EDITOR_TEMPLATES[preferredTpl] || EDITOR_TEMPLATES.modern
    set({
      post,
      baselineSlides: renumberSlides(cloneSlides(post?.slides)),
      slides: renumberSlides(cloneSlides(post?.slides)),
      activeSlideIndex: 0,
      styleScope: 'slide',
      styleConfig: {
        ...DEFAULT_EDITOR_STYLE,
        template: preset.id,
        font: brandKit?.defaultFont || preset.default_font,
        format: brandKit?.defaultFormat || '4:5',
        brand_handle: brandKit?.handle || '@contentstudio.ai',
        accent_color: brandKit?.defaultAccentColor || '',
        show_page_number: brandKit?.showPageNumber ?? true,
      },
      attachedImages: Array.isArray(images) ? images : [],
      slideImageOverrides: {},
      dirty: false,
    })
  },

  setAttachedImages: (images) =>
    set({ attachedImages: Array.isArray(images) ? images : [] }),

  setStyleScope: (scope) => set({ styleScope: scope }),

  markSaved: (savedPost) =>
    set((state) => ({
      post: savedPost,
      baselineSlides: renumberSlides(cloneSlides(savedPost?.slides ?? state.slides)),
      slides: renumberSlides(cloneSlides(savedPost?.slides ?? state.slides)),
      dirty: false,
    })),

  setActiveSlideIndex: (idx) =>
    set((state) => ({
      activeSlideIndex: Math.max(0, Math.min(idx, Math.max(0, state.slides.length - 1))),
    })),

  updateSlide: (index, partial) =>
    set((state) => ({
      slides: state.slides.map((s, i) => (i === index ? { ...s, ...partial } : s)),
      dirty: true,
    })),

  addSlide: () =>
    set((state) => {
      const nextNum = state.slides.length + 1
      const newSlide = {
        slide_number: nextNum,
        heading: `New Slide ${nextNum}`,
        content: 'Add your concise takeaway or visual breakdown here.',
        visual_direction: 'Clean abstract tech background with subtle accent glow.',
      }
      const nextSlides = renumberSlides([...state.slides, newSlide])
      return {
        slides: nextSlides,
        activeSlideIndex: nextSlides.length - 1,
        dirty: true,
      }
    }),

  removeSlide: (index) =>
    set((state) => {
      if (state.slides.length <= 1) return state
      const filtered = renumberSlides(state.slides.filter((_, i) => i !== index))
      return {
        slides: filtered,
        activeSlideIndex: Math.min(state.activeSlideIndex, filtered.length - 1),
        dirty: true,
      }
    }),

  moveSlide: (fromIndex, toIndex) =>
    set((state) => {
      if (
        toIndex < 0 ||
        toIndex >= state.slides.length ||
        fromIndex === toIndex
      ) {
        return state
      }
      const copy = [...state.slides]
      const [moved] = copy.splice(fromIndex, 1)
      copy.splice(toIndex, 0, moved)
      return {
        slides: renumberSlides(copy),
        activeSlideIndex: toIndex,
        dirty: true,
      }
    }),

  restoreSlide: (index) =>
    set((state) => {
      const original = state.baselineSlides[index]
      if (!original) return state
      return {
        slides: state.slides.map((s, i) => (i === index ? { ...original } : s)),
      }
    }),

  restoreAllSlides: () =>
    set((state) => ({
      slides: renumberSlides(cloneSlides(state.baselineSlides)),
      activeSlideIndex: 0,
      dirty: false,
    })),

  /**
   * Update style either for ONLY the active slide (`slide.design`, persisted in DB!)
   * or globally across all slides depending on `styleScope`.
   */
  updateStyle: (partial) =>
    set((state) => {
      const isGlobalOnly =
        'format' in partial ||
        'brand_handle' in partial ||
        'use_ai_background_if_available' in partial

      if (state.styleScope === 'all' || isGlobalOnly) {
        // Clear matching per-slide overrides when explicitly applying to ALL slides
        const nextSlides =
          state.styleScope === 'all' && !isGlobalOnly
            ? state.slides.map((s) => {
                if (!s.design) return s
                const nextDesign = { ...s.design }
                for (const key of Object.keys(partial)) {
                  delete nextDesign[key]
                }
                return { ...s, design: nextDesign }
              })
            : state.slides
        return {
          styleConfig: { ...state.styleConfig, ...partial },
          slides: nextSlides,
          dirty: state.styleScope === 'all' && !isGlobalOnly ? true : state.dirty,
        }
      }

      // Per-slide override
      const idx = state.activeSlideIndex
      return {
        slides: state.slides.map((s, i) =>
          i === idx
            ? { ...s, design: { ...(s.design || {}), ...partial } }
            : s
        ),
        dirty: true,
      }
    }),

  selectTemplate: (templateId) => {
    const preset = EDITOR_TEMPLATES[templateId]
    const patch = {
      template: templateId,
      font: preset?.default_font || 'modern_sans',
      text_color: '',
      accent_color: '',
      background_color: '',
      gradient_end_color: '',
    }
    get().updateStyle(patch)
  },

  resetSlideDesign: (index) =>
    set((state) => ({
      slides: state.slides.map((s, i) => {
        if (i !== index) return s
        const { design: _design, ...rest } = s
        return rest
      }),
      dirty: true,
    })),

  getEffectiveSlideStyle: (index) => {
    const { styleConfig, slides, post } = get()
    return resolveSlideStyle(styleConfig, slides[index], post?.image_style)
  },

  setSlideBackgroundOverride: (slideIndex, imageUrl) =>
    set((state) => ({
      slideImageOverrides: {
        ...state.slideImageOverrides,
        [slideIndex]: imageUrl,
      },
    })),

  getSlideBackgroundUrl: (slideIndex) => {
    const {
      slideImageOverrides,
      attachedImages,
      slides,
      getEffectiveSlideStyle,
    } = get()
    const effective = getEffectiveSlideStyle(slideIndex)
    if (effective.show_background_image === false) {
      return null
    }
    if (effective.background_mode === 'solid' || effective.background_mode === 'gradient') {
      return null
    }
    if (effective.background_mode === 'template' && !effective.use_ai_background_if_available) {
      return null
    }
    if (slideImageOverrides[slideIndex] !== undefined) {
      return slideImageOverrides[slideIndex] || null
    }
    const targetNum = slides[slideIndex]?.slide_number ?? slideIndex + 1
    let match = attachedImages.find((img) => img.slide_number === targetNum)
    // Fall back to the Cover image (slide_number 0) for Slide 01 when no dedicated Slide 01 image exists
    if (!match && targetNum === 1) {
      match = attachedImages.find((img) => img.slide_number === 0)
    }
    return match?.image_url || null
  },
}))
