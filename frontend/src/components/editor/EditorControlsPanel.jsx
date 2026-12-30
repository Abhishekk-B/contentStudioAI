import { useState } from 'react'
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  RotateCcw,
  Check,
  Image as ImageIcon,
  X,
  Upload,
  Sparkles,
} from 'lucide-react'
import {
  Input,
  Textarea,
  Label,
  Select,
  Button,
  Tabs,
} from '@/components/ui'
import {
  EDITOR_TEMPLATES,
  useEditorStore,
} from '@/store/useEditorStore'
import { imageService, resolveMediaUrl } from '@/services/imageService'
import { CopyButton } from '@/components/content/CopyButton'
import { buildSlideImagePrompt } from '@/utils/promptBuilder'
import { toast } from '@/store/useToastStore'
import { cn } from '@/utils/cn'

const ALIGNMENTS = [
  { id: 'left', icon: AlignLeft, label: 'Left' },
  { id: 'center', icon: AlignCenter, label: 'Center' },
  { id: 'right', icon: AlignRight, label: 'Right' },
]

export function EditorControlsPanel() {
  const [tab, setTab] = useState('content') // 'content' | 'design'
  const [uploading, setUploading] = useState(false)
  const [generatingImg, setGeneratingImg] = useState(false)
  const [bgProvider, setBgProvider] = useState('openai')
  const [bgError, setBgError] = useState(null)

  const post = useEditorStore((s) => s.post)
  const slides = useEditorStore((s) => s.slides)
  const baselineSlides = useEditorStore((s) => s.baselineSlides)
  const activeSlideIndex = useEditorStore((s) => s.activeSlideIndex)
  const styleScope = useEditorStore((s) => s.styleScope)
  const setStyleScope = useEditorStore((s) => s.setStyleScope)
  const attachedImages = useEditorStore((s) => s.attachedImages)
  const setAttachedImages = useEditorStore((s) => s.setAttachedImages)
  const slideImageOverrides = useEditorStore((s) => s.slideImageOverrides)
  const getEffectiveSlideStyle = useEditorStore((s) => s.getEffectiveSlideStyle)
  const resetSlideDesign = useEditorStore((s) => s.resetSlideDesign)

  const updateSlide = useEditorStore((s) => s.updateSlide)
  const restoreSlide = useEditorStore((s) => s.restoreSlide)
  const updateStyle = useEditorStore((s) => s.updateStyle)
  const selectTemplate = useEditorStore((s) => s.selectTemplate)
  const setSlideBackgroundOverride = useEditorStore((s) => s.setSlideBackgroundOverride)

  const activeSlide = slides[activeSlideIndex]
  const baselineSlide = baselineSlides[activeSlideIndex]
  const styleConfig = getEffectiveSlideStyle(activeSlideIndex)
  const hasSlideCustomStyle = Boolean(
    activeSlide?.design && Object.keys(activeSlide.design).length > 0
  )

  const activeSlideNumber =
    activeSlide?.slide_number ?? activeSlideIndex + 1

  const handleUploadImage = async (file) => {
    if (!post || !file) return
    setUploading(true)
    setBgError(null)
    try {
      const created = await imageService.uploadManualImage({
        file,
        postId: post.id,
        slideNumber: activeSlideNumber,
        prompt:
          activeSlide?.visual_direction ||
          activeSlide?.heading ||
          'Manually uploaded image',
        style: 'Custom upload',
        aspectRatio: styleConfig.format || '4:5',
      })
      setAttachedImages([created, ...attachedImages])
      setSlideBackgroundOverride(activeSlideIndex, created.image_url)
      toast.success(
        'Image attached!',
        `Added to Slide ${String(activeSlideNumber).padStart(2, '0')}.`
      )
    } catch (err) {
      setBgError(err.message || 'Image upload failed.')
      toast.error('Upload failed', err.message)
    } finally {
      setUploading(false)
    }
  }

  const handleGenerateSlideImage = async () => {
    if (!post || !activeSlide) return
    setGeneratingImg(true)
    setBgError(null)
    try {
      const created = await imageService.generateImage({
        post_id: post.id,
        slide_number: activeSlideNumber,
        prompt:
          activeSlide.visual_direction ||
          `${activeSlide.heading} — ${post.topic}`,
        style: 'Modern technology',
        aspect_ratio: styleConfig.format || '4:5',
        provider: bgProvider,
      })
      setAttachedImages([created, ...attachedImages])
      setSlideBackgroundOverride(activeSlideIndex, created.image_url)
      toast.success('AI image ready!', `Attached to Slide ${activeSlideNumber}.`)
    } catch (err) {
      setBgError(err.message || 'AI image generation failed.')
      toast.error('AI image failed', err.message)
    } finally {
      setGeneratingImg(false)
    }
  }
  const isSlideChanged =
    baselineSlide &&
    activeSlide &&
    (baselineSlide.heading !== activeSlide.heading ||
      baselineSlide.content !== activeSlide.content ||
      baselineSlide.visual_direction !== activeSlide.visual_direction)

  const activeTpl = EDITOR_TEMPLATES[styleConfig.template] || EDITOR_TEMPLATES.dark_tech

  return (
    <div className="flex flex-col h-full rounded-xl bg-surface border border-border-subtle overflow-hidden">
      <div className="p-3 border-b border-border-subtle flex items-center justify-center shrink-0">
        <Tabs
          value={tab}
          onChange={setTab}
          className="w-full"
          tabs={[
            { value: 'content', label: 'Slide Content' },
            { value: 'design', label: 'Design & Style' },
          ]}
        />
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 max-h-[calc(100vh-260px)]">
        {tab === 'content' ? (
          activeSlide ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-semibold text-violet-400">
                  SLIDE {String(activeSlideIndex + 1).padStart(2, '0')}
                </span>
                {isSlideChanged && (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => restoreSlide(activeSlideIndex)}
                  >
                    <RotateCcw className="h-3 w-3" />
                    Restore
                  </Button>
                )}
              </div>

              <div>
                <Label htmlFor="editor-slide-heading">Heading</Label>
                <Input
                  id="editor-slide-heading"
                  value={activeSlide.heading || ''}
                  onChange={(e) =>
                    updateSlide(activeSlideIndex, { heading: e.target.value })
                  }
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label htmlFor="editor-slide-content" className="mb-0">
                    Body Content
                  </Label>
                  <span className="text-[10px] font-mono text-fg-subtle tabular-nums">
                    {(activeSlide.content || '').length} chars
                  </span>
                </div>
                <Textarea
                  id="editor-slide-content"
                  rows={5}
                  value={activeSlide.content || ''}
                  onChange={(e) =>
                    updateSlide(activeSlideIndex, { content: e.target.value })
                  }
                />
              </div>

              <div>
                <Label htmlFor="editor-slide-visual">Visual Direction</Label>
                <Textarea
                  id="editor-slide-visual"
                  rows={3}
                  value={activeSlide.visual_direction || ''}
                  onChange={(e) =>
                    updateSlide(activeSlideIndex, {
                      visual_direction: e.target.value,
                    })
                  }
                />
              </div>

              {/* Inline Background Image Controls: Copy Prompt / Upload / Generate / Pick */}
              <div className="pt-3 border-t border-border-subtle space-y-2.5">
                <div className="flex items-center justify-between">
                  <Label className="mb-0 inline-flex items-center gap-1.5">
                    <ImageIcon className="h-3.5 w-3.5 text-violet-400" />
                    Slide Background
                  </Label>
                  {slideImageOverrides[activeSlideIndex] && (
                    <button
                      type="button"
                      onClick={() => setSlideBackgroundOverride(activeSlideIndex, '')}
                      className="text-[10px] text-rose-400 hover:text-rose-300 inline-flex items-center gap-0.5"
                    >
                      <X className="h-3 w-3" /> Clear
                    </button>
                  )}
                </div>

                <div className="space-y-1.5 rounded-lg bg-surface-inset border border-border-subtle px-2.5 py-2 text-[11px] text-fg-secondary">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={styleConfig.show_text_overlay !== false}
                      onChange={(e) =>
                        updateStyle({ show_text_overlay: e.target.checked })
                      }
                      className="accent-violet-500 rounded"
                    />
                    <span>Show text overlay on this slide</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={styleConfig.show_background_image !== false}
                      onChange={(e) =>
                        updateStyle({ show_background_image: e.target.checked })
                      }
                      className="accent-violet-500 rounded"
                    />
                    <span>Show background image</span>
                  </label>
                  <p className="text-[10px] text-fg-subtle leading-snug pt-0.5">
                    Tip: Uncheck &quot;Show text overlay&quot; if your uploaded poster already contains text.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <CopyButton
                    text={buildSlideImagePrompt(
                      activeSlide,
                      post,
                      post?.image_style || 'Modern technology',
                      styleConfig.format || '4:5'
                    )}
                    label="Copy Prompt"
                    toastTitle="Slide image prompt copied"
                    variant="secondary"
                    size="xs"
                    className="w-full"
                  />
                  <label
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 h-7 px-2.5 text-xs font-medium rounded-md border border-border-default bg-surface-elevated text-fg-primary hover:bg-surface-hover transition-colors cursor-pointer',
                      uploading && 'opacity-50 pointer-events-none'
                    )}
                  >
                    <Upload className="h-3 w-3 shrink-0" />
                    <span>{uploading ? 'Uploading...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handleUploadImage(file)
                        e.target.value = ''
                      }}
                    />
                  </label>
                </div>

                <div className="flex items-center gap-1.5">
                  <Select
                    aria-label="Image generation provider"
                    value={bgProvider}
                    onChange={(e) => setBgProvider(e.target.value)}
                    className="h-7 text-[11px] w-24 pl-2 pr-6"
                  >
                    <option value="openai">OpenAI</option>
                    <option value="gemini">Gemini</option>
                  </Select>
                  <Button
                    variant="secondary"
                    size="xs"
                    loading={generatingImg}
                    onClick={handleGenerateSlideImage}
                    className="flex-1"
                  >
                    <Sparkles className="h-3 w-3 text-violet-400" />
                    Generate BG
                  </Button>
                </div>

                {bgError && (
                  <p className="rounded-lg bg-rose-500/10 border border-rose-500/25 px-2.5 py-2 text-[10px] text-rose-300 leading-snug">
                    {bgError}
                  </p>
                )}

                {attachedImages.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {attachedImages.map((img) => {
                      const active =
                        slideImageOverrides[activeSlideIndex] === img.image_url
                      return (
                        <button
                          key={img.id}
                          type="button"
                          onClick={() => {
                            setSlideBackgroundOverride(
                              activeSlideIndex,
                              active ? '' : img.image_url
                            )
                          }}
                          className={cn(
                            'relative aspect-square rounded-lg overflow-hidden border transition-all',
                            active
                              ? 'border-violet-500 ring-2 ring-violet-500/40'
                              : 'border-border-subtle hover:border-border-default'
                          )}
                        >
                          <img
                            src={resolveMediaUrl(img.image_url)}
                            alt={`Slide ${img.slide_number ?? ''}`}
                            className="w-full h-full object-cover"
                          />
                          {active && (
                            <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-violet-600 text-white flex items-center justify-center">
                              <Check className="h-2.5 w-2.5" />
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            </>
          ) : null
        ) : (
          /* Design & Style Tab */
          <>
            {/* Per-slide vs All-slides Scope Toggle */}
            <div className="rounded-lg bg-surface-inset border border-border-subtle p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
                  Apply changes to
                </span>
                {styleScope === 'slide' && hasSlideCustomStyle && (
                  <button
                    type="button"
                    onClick={() => resetSlideDesign(activeSlideIndex)}
                    className="text-[10px] text-amber-400 hover:text-amber-300"
                  >
                    Reset slide
                  </button>
                )}
              </div>
              <Tabs
                size="xs"
                value={styleScope}
                onChange={setStyleScope}
                className="w-full"
                tabs={[
                  {
                    value: 'slide',
                    label: `Slide ${String(activeSlideIndex + 1).padStart(2, '0')} only`,
                  },
                  { value: 'all', label: 'All slides' },
                ]}
              />
            </div>

            <div>
              <Label className="mb-2">Template</Label>
              <div className="grid grid-cols-2 gap-2">
                {Object.values(EDITOR_TEMPLATES).map((tpl) => {
                  const active = styleConfig.template === tpl.id
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => selectTemplate(tpl.id)}
                      className={cn(
                        'rounded-lg p-2 border text-left transition-all',
                        active
                          ? 'border-violet-500/60 bg-violet-500/10'
                          : 'border-border-subtle bg-surface-inset hover:border-border-default'
                      )}
                    >
                      <div
                        className="h-6 w-full rounded mb-1 border border-white/10"
                        style={{
                          background: `linear-gradient(135deg, ${tpl.bg}, ${tpl.bg_end})`,
                        }}
                      />
                      <span className="text-[11px] font-medium text-fg-primary truncate block">
                        {tpl.name}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label htmlFor="ed-format">Format</Label>
                <Select
                  id="ed-format"
                  value={styleConfig.format}
                  onChange={(e) => updateStyle({ format: e.target.value })}
                >
                  <option value="1:1">1:1 (Square)</option>
                  <option value="4:5">4:5 (Portrait)</option>
                  <option value="9:16">9:16 (Story)</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="ed-bg-mode">Background</Label>
                <Select
                  id="ed-bg-mode"
                  value={styleConfig.background_mode}
                  onChange={(e) =>
                    updateStyle({ background_mode: e.target.value })
                  }
                >
                  <option value="template">Template</option>
                  <option value="gradient">Gradient</option>
                  <option value="solid">Solid</option>
                  <option value="ai_image">AI Image</option>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="ed-font">Typography</Label>
              <Select
                id="ed-font"
                value={styleConfig.font}
                onChange={(e) => updateStyle({ font: e.target.value })}
              >
                <option value="modern_sans">Modern Sans (Segoe UI)</option>
                <option value="geometric">Geometric (Bahnschrift)</option>
                <option value="editorial_serif">Editorial Serif (Georgia)</option>
                <option value="tech_mono">Tech Mono (Consolas)</option>
                <option value="classic_sans">Classic Sans (Arial)</option>
                <option value="clean_display">Clean Display (Trebuchet)</option>
              </Select>
            </div>

            <div>
              <Label>Text Alignment</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {ALIGNMENTS.map((opt) => {
                  const Icon = opt.icon
                  const active = styleConfig.text_align === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateStyle({ text_align: opt.id })}
                      className={cn(
                        'h-9 rounded-lg border flex items-center justify-center transition-colors',
                        active
                          ? 'border-violet-500/60 bg-violet-500/15 text-violet-300'
                          : 'border-border-default bg-surface-inset text-fg-muted hover:text-fg-primary'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label htmlFor="ed-text-color">Text Color</Label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="ed-text-color"
                    type="color"
                    value={styleConfig.text_color || activeTpl.text}
                    onChange={(e) => updateStyle({ text_color: e.target.value })}
                    className="h-8 w-8 rounded border border-border-default bg-surface-inset cursor-pointer shrink-0"
                  />
                  <Input
                    value={styleConfig.text_color}
                    placeholder={activeTpl.text}
                    onChange={(e) => updateStyle({ text_color: e.target.value })}
                    className="h-8 text-[11px] font-mono px-2"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="ed-accent-color">Accent Color</Label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="ed-accent-color"
                    type="color"
                    value={styleConfig.accent_color || activeTpl.accent}
                    onChange={(e) =>
                      updateStyle({ accent_color: e.target.value })
                    }
                    className="h-8 w-8 rounded border border-border-default bg-surface-inset cursor-pointer shrink-0"
                  />
                  <Input
                    value={styleConfig.accent_color}
                    placeholder={activeTpl.accent}
                    onChange={(e) =>
                      updateStyle({ accent_color: e.target.value })
                    }
                    className="h-8 text-[11px] font-mono px-2"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label htmlFor="ed-brand">Brand Handle</Label>
                <Input
                  id="ed-brand"
                  value={styleConfig.brand_handle}
                  onChange={(e) => updateStyle({ brand_handle: e.target.value })}
                  className="h-8 text-xs"
                />
              </div>
              <div>
                <Label htmlFor="ed-logo-pos">Placement</Label>
                <Select
                  id="ed-logo-pos"
                  value={styleConfig.logo_placement}
                  onChange={(e) =>
                    updateStyle({ logo_placement: e.target.value })
                  }
                  className="h-8 text-xs"
                >
                  <option value="top-left">Top Left</option>
                  <option value="top-right">Top Right</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="bottom-right">Bottom Right</option>
                </Select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <Label htmlFor="ed-padding" className="mb-0">
                  Safe Margin
                </Label>
                <span className="text-[10px] font-mono text-violet-400">
                  {styleConfig.padding}px
                </span>
              </div>
              <input
                id="ed-padding"
                type="range"
                min={48}
                max={140}
                step={4}
                value={styleConfig.padding}
                onChange={(e) =>
                  updateStyle({ padding: Number(e.target.value) })
                }
                className="w-full accent-violet-500"
              />
            </div>

            <div className="space-y-2 text-xs text-fg-secondary">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={styleConfig.show_page_number}
                  onChange={(e) =>
                    updateStyle({ show_page_number: e.target.checked })
                  }
                  className="accent-violet-500"
                />
                Show page numbering
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={styleConfig.show_text_overlay !== false}
                  onChange={(e) =>
                    updateStyle({ show_text_overlay: e.target.checked })
                  }
                  className="accent-violet-500"
                />
                Show text overlay
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={styleConfig.show_background_image !== false}
                  onChange={(e) =>
                    updateStyle({ show_background_image: e.target.checked })
                  }
                  className="accent-violet-500"
                />
                Show background image
              </label>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
