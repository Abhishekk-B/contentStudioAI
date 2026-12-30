import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sparkles, FileText, Image as ImageIcon, Upload } from 'lucide-react'
import { Modal, Button, Tabs, Select, Label, Textarea } from '@/components/ui'
import { CopyButton } from './CopyButton'
import {
  buildAllImagePromptsPack,
  buildCoverImagePrompt,
  buildManualContentGenerationPrompt,
  buildSlideImagePrompt,
} from '@/utils/promptBuilder'
import { IMAGE_STYLE_PRESETS } from '@/data/imageOptions'
import { contentService } from '@/services/contentService'
import { toast } from '@/store/useToastStore'

function parsePastedJson(raw) {
  let cleaned = (raw || '').trim()
  // Strip optional ```json ... ``` markdown fences copied from ChatGPT/Gemini Web
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  return JSON.parse(cleaned)
}

export function PromptPackModal({
  open,
  onClose,
  post = null,
  initialTab = 'images',
  brief = null,
  defaultStyle = 'Modern technology',
  defaultAspectRatio = '4:5',
}) {
  const navigate = useNavigate()
  const [tab, setTab] = useState(post ? initialTab : 'content')
  const [aspectRatio, setAspectRatio] = useState(defaultAspectRatio)
  const [style, setStyle] = useState(defaultStyle)

  const [jsonInput, setJsonInput] = useState('')
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState(null)

  const allImagesPrompt = post
    ? buildAllImagePromptsPack(post, style, aspectRatio)
    : ''

  const textGenPrompt = buildManualContentGenerationPrompt({
    niche: post?.niche || brief?.niche || 'Technology',
    topic: post?.topic || brief?.topic || '',
    audience: post?.audience || brief?.audience || 'Beginner developers',
    slideCount: post?.slides?.length || brief?.slide_count || 6,
    language: brief?.language || 'English',
    tone: brief?.tone || 'Friendly and educational',
  })

  const handleImportJson = async () => {
    setImportError(null)
    if (!jsonInput.trim()) {
      setImportError('Paste the JSON returned by ChatGPT, Gemini Web, or Claude first.')
      return
    }

    let parsed
    try {
      parsed = parsePastedJson(jsonInput)
    } catch {
      setImportError(
        'Invalid JSON format. Copy only the JSON block returned by the AI tool (code fences are stripped automatically).'
      )
      return
    }

    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.slides)) {
      setImportError('JSON must contain a valid "slides" array matching the schema above.')
      return
    }

    setImporting(true)
    try {
      const created = await contentService.importPost({
        post: parsed,
        niche: post?.niche || brief?.niche || 'Technology',
        audience: post?.audience || brief?.audience || 'Beginner developers',
        provider_used: 'manual',
      })
      toast.success(
        'Carousel imported!',
        `Saved as draft (#${created.id}) with ${created.slides?.length ?? 0} slides.`
      )
      setJsonInput('')
      onClose?.()
      navigate(`/studio/${created.id}?step=write`, {
        state: { post: created, justGenerated: true },
      })
    } catch (err) {
      setImportError(err.message || 'Could not import JSON post.')
      toast.error('Import failed', err.message)
    } finally {
      setImporting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={importing ? undefined : onClose}
      title="Manual Prompt Pack (Quota-Free Workflow)"
      description="Create carousels & images for free using ChatGPT, Gemini Web, or Claude — then import them straight into your studio."
      size="xl"
      footer={
        <Button variant="secondary" size="sm" disabled={importing} onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              ...(post
                ? [
                    {
                      value: 'images',
                      label: (
                        <span className="inline-flex items-center gap-1.5">
                          <ImageIcon className="h-3.5 w-3.5" />
                          Slide Image Prompts
                        </span>
                      ),
                    },
                  ]
                : []),
              {
                value: 'content',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5" />
                    Text Prompt &amp; Import JSON
                  </span>
                ),
              },
            ]}
          />

          {tab === 'images' && post && (
            <CopyButton
              text={allImagesPrompt}
              label="Copy All Prompts"
              toastTitle="All slide image prompts copied!"
              variant="primary"
              size="sm"
            />
          )}
        </div>

        {tab === 'images' && post ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-surface-inset border border-border-subtle p-3">
              <div>
                <Label htmlFor="pp-style">Art Direction Style</Label>
                <Select
                  id="pp-style"
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                >
                  {IMAGE_STYLE_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="pp-ratio">Aspect Ratio</Label>
                <Select
                  id="pp-ratio"
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                >
                  <option value="1:1">1:1 (Square — 1080×1080)</option>
                  <option value="4:5">4:5 (Portrait — 1080×1350)</option>
                  <option value="9:16">9:16 (Story — 1080×1920)</option>
                </Select>
              </div>
            </div>

            {/* Cover Prompt */}
            <div className="rounded-xl border border-violet-500/25 bg-violet-500/6 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Cover Image Prompt
                </span>
                <CopyButton
                  text={buildCoverImagePrompt(post, style, aspectRatio)}
                  label="Copy Cover"
                  toastTitle="Cover prompt copied"
                  variant="secondary"
                  size="xs"
                />
              </div>
              <pre className="text-[11px] font-mono text-fg-secondary whitespace-pre-wrap leading-relaxed">
                {buildCoverImagePrompt(post, style, aspectRatio)}
              </pre>
            </div>

            {/* Slide Prompts */}
            <div className="space-y-2.5 max-h-[42vh] overflow-y-auto pr-1">
              {(post.slides || []).map((slide, idx) => {
                const num = String(slide.slide_number ?? idx + 1).padStart(2, '0')
                const prompt = buildSlideImagePrompt(slide, post, style, aspectRatio)
                return (
                  <div
                    key={num}
                    className="rounded-xl border border-border-subtle bg-surface-inset p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-fg-primary truncate">
                        Slide {num}: {slide.heading}
                      </span>
                      <CopyButton
                        text={prompt}
                        label="Copy"
                        toastTitle={`Slide ${num} image prompt copied`}
                        variant="secondary"
                        size="xs"
                      />
                    </div>
                    <pre className="text-[11px] font-mono text-fg-muted whitespace-pre-wrap leading-relaxed">
                      {prompt}
                    </pre>
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Simple 3-step explanation */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
              <div className="rounded-lg bg-surface-inset border border-border-subtle p-2.5">
                <p className="font-semibold text-violet-400">Step 1</p>
                <p className="text-fg-muted mt-0.5">
                  Copy the prompt below and paste it into free Gemini Web, ChatGPT, or Claude.
                </p>
              </div>
              <div className="rounded-lg bg-surface-inset border border-border-subtle p-2.5">
                <p className="font-semibold text-violet-400">Step 2</p>
                <p className="text-fg-muted mt-0.5">
                  Copy the JSON response the AI gives back.
                </p>
              </div>
              <div className="rounded-lg bg-surface-inset border border-border-subtle p-2.5">
                <p className="font-semibold text-violet-400">Step 3</p>
                <p className="text-fg-muted mt-0.5">
                  Paste it below and click <strong>Import as Draft</strong> to save &amp; design it!
                </p>
              </div>
            </div>

            {/* Step 1: Copy Prompt */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label className="mb-0">Prompt to Copy</Label>
                <CopyButton
                  text={textGenPrompt}
                  label="Copy Text Prompt"
                  toastTitle="Text generation prompt copied"
                  variant="secondary"
                  size="xs"
                />
              </div>
              <pre className="rounded-xl border border-border-subtle bg-surface-inset p-3 text-[11px] font-mono text-fg-secondary whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                {textGenPrompt}
              </pre>
            </div>

            {/* Step 3: Paste JSON or Upload .json File */}
            <div className="space-y-2 pt-2 border-t border-border-subtle">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="import-json-textarea" className="mb-0">
                  Paste AI JSON Response (or upload a .json file)
                </Label>
                <label className="inline-flex items-center gap-1.5 h-7 px-2.5 text-xs font-medium rounded-md border border-border-default bg-surface-elevated text-fg-primary hover:bg-surface-hover transition-colors cursor-pointer">
                  <Upload className="h-3 w-3 shrink-0" />
                  <span>Load .json file</span>
                  <input
                    type="file"
                    accept=".json,application/json,text/plain"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      const reader = new FileReader()
                      reader.onload = () => {
                        setJsonInput(String(reader.result || ''))
                        setImportError(null)
                        toast.info('JSON loaded', `Loaded ${file.name} — click Import JSON as Draft.`)
                      }
                      reader.readAsText(file)
                      e.target.value = ''
                    }}
                  />
                </label>
              </div>
              <Textarea
                id="import-json-textarea"
                rows={6}
                disabled={importing}
                value={jsonInput}
                onChange={(e) => {
                  setJsonInput(e.target.value)
                  if (importError) setImportError(null)
                }}
                placeholder='{"topic": "...", "title": "...", "hook": "...", "slides": [...], "caption": "...", "hashtags": [...], "call_to_action": "...", "image_style": "..."}'
                className="font-mono text-xs"
              />
              {importError && (
                <p className="text-[11px] text-rose-400">{importError}</p>
              )}
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  size="sm"
                  loading={importing}
                  onClick={handleImportJson}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import JSON as Draft
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
