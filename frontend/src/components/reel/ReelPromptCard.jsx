import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Clapperboard,
  Save,
  RefreshCw,
  Trash2,
  ExternalLink,
  Clock,
  Globe,
  Maximize2,
  Palette,
  Cpu,
} from 'lucide-react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Input,
  Textarea,
  Label,
  Select,
} from '@/components/ui'
import { CopyButton } from '@/components/content/CopyButton'
import {
  REEL_DURATION_OPTIONS,
  REEL_STYLE_OPTIONS,
  REEL_LANGUAGE_OPTIONS,
  REEL_ASPECT_RATIO_OPTIONS,
} from '@/data/contentOptions'
import { reelPromptService } from '@/services/reelPromptService'
import { AI_PROVIDER_CONFIG } from '@/utils/constants'
import { formatDateTime } from '@/utils/formatters'
import { toast } from '@/store/useToastStore'

/**
 * Editable AI Reel Prompt card supporting Copy, Save Changes (PATCH),
 * Regenerate (creates a fresh version via backend), and optional Delete.
 */
export function ReelPromptCard(props) {
  if (!props.reelPrompt) return null
  return (
    <ReelPromptCardInner
      key={`${props.reelPrompt.id}-${props.reelPrompt.updated_at || ''}`}
      {...props}
    />
  )
}

function ReelPromptCardInner({
  reelPrompt,
  onUpdated,
  onRegenerated,
  onDeleted,
  showPostLink = true,
  compact = false,
}) {
  const navigate = useNavigate()

  const [topic, setTopic] = useState(reelPrompt?.topic || '')
  const [promptText, setPromptText] = useState(reelPrompt?.prompt || '')
  const [duration, setDuration] = useState(Number(reelPrompt?.duration) || 30)
  const [visualStyle, setVisualStyle] = useState(
    reelPrompt?.visual_style || 'Tech/Developer'
  )
  const [language, setLanguage] = useState(reelPrompt?.language || 'English')
  const [aspectRatio, setAspectRatio] = useState(
    reelPrompt?.aspect_ratio || '9:16'
  )

  const [saving, setSaving] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [showRegenOptions, setShowRegenOptions] = useState(false)
  const [variationNote, setVariationNote] = useState('')
  const [regenProvider, setRegenProvider] = useState(
    reelPrompt?.provider_used || 'gemini'
  )

  const dirty =
    topic !== (reelPrompt.topic || '') ||
    promptText !== (reelPrompt.prompt || '') ||
    Number(duration) !== Number(reelPrompt.duration) ||
    visualStyle !== reelPrompt.visual_style ||
    language !== reelPrompt.language ||
    aspectRatio !== reelPrompt.aspect_ratio

  const providerCfg = AI_PROVIDER_CONFIG[reelPrompt.provider_used] || {
    label: reelPrompt.provider_used || 'AI',
  }

  const handleSave = async () => {
    if (!promptText.trim() || promptText.trim().length < 10) {
      toast.warning('Prompt too short', 'Please enter at least 10 characters.')
      return
    }
    setSaving(true)
    try {
      const updated = await reelPromptService.updatePrompt(reelPrompt.id, {
        topic: topic.trim(),
        prompt: promptText.trim(),
        duration: Number(duration),
        visual_style: visualStyle,
        language,
        aspect_ratio: aspectRatio,
      })
      toast.success('Prompt saved!', `Updated Reel Prompt #${updated.id}.`)
      onUpdated?.(updated)
    } catch (err) {
      toast.error('Save failed', err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleRegenerate = async () => {
    setRegenerating(true)
    try {
      let created
      if (reelPrompt.original_post_id) {
        created = await reelPromptService.generateFromPost(
          reelPrompt.original_post_id,
          {
            duration: Number(duration),
            visual_style: visualStyle,
            language,
            aspect_ratio: aspectRatio,
            provider: regenProvider === 'manual' ? null : regenProvider,
            variation_note: variationNote.trim() || null,
          }
        )
      } else {
        created = await reelPromptService.generateStandalone({
          topic: topic.trim() || reelPrompt.topic,
          niche: 'Technology',
          audience: 'Beginner developers',
          tone: 'Friendly and educational',
          duration: Number(duration),
          visual_style: visualStyle,
          language,
          aspect_ratio: aspectRatio,
          provider: regenProvider === 'manual' ? null : regenProvider,
          variation_note: variationNote.trim() || null,
        })
      }
      toast.success(
        'New prompt version generated!',
        reelPrompt.original_post_id
          ? `Linked to carousel #${reelPrompt.original_post_id} (no duplicate created).`
          : `Saved as Reel Prompt #${created.id}.`
      )
      setShowRegenOptions(false)
      setVariationNote('')
      onRegenerated?.(created)
    } catch (err) {
      toast.error('Regeneration failed', err.message)
    } finally {
      setRegenerating(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await reelPromptService.deletePrompt(reelPrompt.id)
      toast.success('Prompt deleted', `Removed Reel Prompt #${reelPrompt.id}.`)
      onDeleted?.(reelPrompt.id)
    } catch (err) {
      toast.error('Delete failed', err.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-col sm:flex-row sm:items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-violet-400 font-semibold">
              <Clapperboard className="h-3.5 w-3.5" />
              REEL PROMPT #{reelPrompt.id}
            </span>
            <Badge variant="brand">
              <Clock className="h-2.5 w-2.5 mr-1" />
              {reelPrompt.duration}s
            </Badge>
            <Badge variant="neutral">
              <Maximize2 className="h-2.5 w-2.5 mr-1" />
              {reelPrompt.aspect_ratio}
            </Badge>
            <Badge variant="neutral">
              <Palette className="h-2.5 w-2.5 mr-1" />
              {reelPrompt.visual_style}
            </Badge>
            <Badge variant="neutral">
              <Globe className="h-2.5 w-2.5 mr-1" />
              {reelPrompt.language}
            </Badge>
            <Badge variant={reelPrompt.provider_used === 'openai' ? 'success' : 'info'}>
              <Cpu className="h-2.5 w-2.5 mr-1" />
              {providerCfg.label}
            </Badge>
            {dirty && (
              <Badge variant="warning" dot dotClass="bg-amber-400">
                Unsaved edits
              </Badge>
            )}
          </div>

          <CardTitle className="text-base truncate">{reelPrompt.topic}</CardTitle>
          <CardDescription className="flex flex-wrap items-center gap-2 text-[11px]">
            <span>Updated {formatDateTime(reelPrompt.updated_at || reelPrompt.created_at)}</span>
            {showPostLink && reelPrompt.original_post_id && (
              <button
                type="button"
                onClick={() => navigate(`/results/${reelPrompt.original_post_id}`)}
                className="inline-flex items-center gap-1 text-violet-400 hover:text-violet-300 font-medium"
              >
                Linked to Carousel #{reelPrompt.original_post_id}
                {reelPrompt.original_post_title
                  ? ` — ${reelPrompt.original_post_title}`
                  : ''}
                <ExternalLink className="h-3 w-3 shrink-0" />
              </button>
            )}
            {!reelPrompt.original_post_id && (
              <Badge variant="neutral">Standalone</Badge>
            )}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <CopyButton
            text={promptText}
            label="Copy Prompt"
            copiedLabel="Copied!"
            toastTitle="Reel prompt copied — paste into your AI video tool!"
            variant="primary"
            size="sm"
          />
          <Button
            variant="secondary"
            size="sm"
            disabled={!dirty}
            loading={saving}
            onClick={handleSave}
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </Button>
          <Button
            variant="ghost"
            size="sm"
            loading={regenerating}
            onClick={() => setShowRegenOptions((v) => !v)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Regenerate
          </Button>
          {onDeleted && (
            <Button
              variant="ghost"
              size="icon-sm"
              loading={deleting}
              title="Delete prompt"
              className="text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
              onClick={handleDelete}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {showRegenOptions && (
          <div className="rounded-xl bg-surface-inset border border-violet-500/25 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-fg-primary">
                Generate New Prompt Version
              </p>
              <span className="text-[10px] text-fg-subtle">
                {reelPrompt.original_post_id
                  ? 'Creates a new version linked to this carousel (never duplicates it).'
                  : 'Creates a new standalone Reel Prompt version.'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div>
                <Label htmlFor={`rg-dur-${reelPrompt.id}`}>Duration</Label>
                <Select
                  id={`rg-dur-${reelPrompt.id}`}
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                >
                  {REEL_DURATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor={`rg-style-${reelPrompt.id}`}>Style</Label>
                <Select
                  id={`rg-style-${reelPrompt.id}`}
                  value={visualStyle}
                  onChange={(e) => setVisualStyle(e.target.value)}
                >
                  {REEL_STYLE_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor={`rg-lang-${reelPrompt.id}`}>Language</Label>
                <Select
                  id={`rg-lang-${reelPrompt.id}`}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  {REEL_LANGUAGE_OPTIONS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor={`rg-ar-${reelPrompt.id}`}>Ratio</Label>
                <Select
                  id={`rg-ar-${reelPrompt.id}`}
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                >
                  {REEL_ASPECT_RATIO_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.value}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor={`rg-prov-${reelPrompt.id}`}>Provider</Label>
                <Select
                  id={`rg-prov-${reelPrompt.id}`}
                  value={regenProvider}
                  onChange={(e) => setRegenProvider(e.target.value)}
                >
                  <option value="gemini">Gemini</option>
                  <option value="openai">OpenAI</option>
                </Select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Input
                value={variationNote}
                onChange={(e) => setVariationNote(e.target.value)}
                placeholder="Optional direction (e.g., faster hook, focus on analogy, darker studio look)..."
                className="flex-1"
              />
              <Button
                variant="primary"
                size="sm"
                loading={regenerating}
                onClick={handleRegenerate}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Generate Variation
              </Button>
            </div>
          </div>
        )}

        <div>
          <Label htmlFor={`rp-topic-${reelPrompt.id}`}>Prompt Title</Label>
          <Input
            id={`rp-topic-${reelPrompt.id}`}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <Label htmlFor={`rp-text-${reelPrompt.id}`} className="mb-0">
              AI Video-Generation Prompt (Editable)
            </Label>
            <span className="text-[10px] font-mono text-fg-subtle tabular-nums">
              {promptText.length.toLocaleString()} chars
            </span>
          </div>
          <Textarea
            id={`rp-text-${reelPrompt.id}`}
            rows={compact ? 12 : 18}
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            className="font-mono text-xs leading-relaxed"
          />
          <p className="text-[11px] text-fg-subtle mt-1.5">
            Edit any scene, timestamp, voiceover line, or camera note before copying into your external AI video tool. No video is rendered inside this app.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
