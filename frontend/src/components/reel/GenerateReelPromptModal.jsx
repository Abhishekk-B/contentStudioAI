import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clapperboard, Sparkles } from 'lucide-react'
import {
  Modal,
  Button,
  Label,
  Select,
  Input,
  Badge,
} from '@/components/ui'
import {
  REEL_DURATION_OPTIONS,
  REEL_STYLE_OPTIONS,
  REEL_LANGUAGE_OPTIONS,
  REEL_ASPECT_RATIO_OPTIONS,
} from '@/data/contentOptions'
import { reelPromptService } from '@/services/reelPromptService'
import { toast } from '@/store/useToastStore'

/**
 * Generates a complementary AI Reel Prompt directly from any existing saved
 * carousel post without asking the user to re-enter the topic or content.
 */
export function GenerateReelPromptModal({
  open,
  onClose,
  post,
  onGenerated,
  navigateToResults = true,
}) {
  const navigate = useNavigate()
  const [duration, setDuration] = useState(30)
  const [visualStyle, setVisualStyle] = useState('Tech/Developer')
  const [language, setLanguage] = useState('English')
  const [aspectRatio, setAspectRatio] = useState('9:16')
  const [provider, setProvider] = useState(
    post?.provider_used === 'openai' ? 'openai' : 'gemini'
  )
  const [variationNote, setVariationNote] = useState('')
  const [generating, setGenerating] = useState(false)

  if (!post) return null

  const handleGenerate = async () => {
    setGenerating(true)
    try {
      const created = await reelPromptService.generateFromPost(post.id, {
        duration: Number(duration),
        visual_style: visualStyle,
        language,
        aspect_ratio: aspectRatio,
        provider,
        variation_note: variationNote.trim() || null,
      })
      toast.success(
        'Reel Prompt generated!',
        `Linked to carousel #${post.id} (${created.duration}s · ${created.aspect_ratio}).`
      )
      onGenerated?.(created)
      onClose?.()
      if (navigateToResults) {
        navigate(`/results/${post.id}`, {
          state: { post, reel_prompt: created, justGeneratedPrompt: true },
        })
      }
    } catch (err) {
      toast.error('Reel Prompt generation failed', err.message)
    } finally {
      setGenerating(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={generating ? undefined : onClose}
      title="Generate AI Reel Prompt"
      description={`Uses Carousel #${post.id} as context — no need to re-enter topic or slides.`}
      size="md"
      footer={
        <>
          <Button variant="ghost" size="sm" disabled={generating} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={generating}
            onClick={handleGenerate}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Generate Reel Prompt
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-surface-inset border border-border-subtle p-3.5 space-y-1.5">
          <div className="flex items-center gap-2">
            <Clapperboard className="h-3.5 w-3.5 text-violet-400" />
            <span className="text-[11px] font-mono text-fg-subtle">
              POST #{post.id} · {post.slides?.length || 0} slides
            </span>
            <Badge variant="neutral">{post.niche}</Badge>
          </div>
          <p className="text-sm font-semibold text-fg-primary line-clamp-2">
            {post.title}
          </p>
          <p className="text-[11px] text-fg-muted line-clamp-2">{post.topic}</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="grp-duration">Duration</Label>
            <Select
              id="grp-duration"
              value={duration}
              disabled={generating}
              onChange={(e) => setDuration(Number(e.target.value))}
            >
              {REEL_DURATION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} — {opt.hint}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="grp-style">Visual Style</Label>
            <Select
              id="grp-style"
              value={visualStyle}
              disabled={generating}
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
            <Label htmlFor="grp-lang">Language</Label>
            <Select
              id="grp-lang"
              value={language}
              disabled={generating}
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
            <Label htmlFor="grp-ar">Aspect Ratio</Label>
            <Select
              id="grp-ar"
              value={aspectRatio}
              disabled={generating}
              onChange={(e) => setAspectRatio(e.target.value)}
            >
              {REEL_ASPECT_RATIO_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div>
          <Label htmlFor="grp-provider">AI Provider</Label>
          <Select
            id="grp-provider"
            value={provider}
            disabled={generating}
            onChange={(e) => setProvider(e.target.value)}
          >
            <option value="gemini">Google Gemini</option>
            <option value="openai">OpenAI</option>
          </Select>
        </div>

        <div>
          <Label htmlFor="grp-note">Creative Direction (Optional)</Label>
          <Input
            id="grp-note"
            value={variationNote}
            disabled={generating}
            onChange={(e) => setVariationNote(e.target.value)}
            placeholder="e.g., Punchy myth-busting opening, dark minimalist studio..."
          />
        </div>
      </div>
    </Modal>
  )
}
