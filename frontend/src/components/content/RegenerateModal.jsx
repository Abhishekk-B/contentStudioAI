import { useState } from 'react'
import { RefreshCw, Check } from 'lucide-react'
import { Modal, Button, Select, Label, Input } from '@/components/ui'
import { PROVIDER_CARDS, TONE_OPTIONS, LANGUAGE_OPTIONS } from '@/data/contentOptions'
import { cn } from '@/utils/cn'

export function RegenerateModal({
  open,
  onClose,
  post,
  loading = false,
  onConfirm,
}) {
  const [provider, setProvider] = useState(post?.provider_used || 'gemini')
  const [tone, setTone] = useState(TONE_OPTIONS[0])
  const [language, setLanguage] = useState(LANGUAGE_OPTIONS[0])
  const [topic, setTopic] = useState(post?.topic || '')

  if (!post) return null

  const handleSubmit = (e) => {
    e.preventDefault()
    onConfirm({
      niche: post.niche || 'Technology',
      topic: topic.trim() || post.topic || null,
      audience: post.audience || 'Beginner developers',
      post_type: 'carousel',
      slide_count: Math.min(10, Math.max(3, post.slides?.length || 6)),
      language,
      tone,
      provider,
    })
  }

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title="Regenerate Carousel"
      description="Creates a fresh draft in PostgreSQL using this post's brief. Your current post stays safely intact."
      size="md"
      footer={
        <>
          <Button variant="ghost" size="sm" disabled={loading} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={loading}
            onClick={handleSubmit}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Generate New Draft
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="regen-topic">Topic</Label>
          <Input
            id="regen-topic"
            value={topic}
            disabled={loading}
            onChange={(e) => setTopic(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label htmlFor="regen-tone">Tone</Label>
            <Select
              id="regen-tone"
              value={tone}
              disabled={loading}
              onChange={(e) => setTone(e.target.value)}
            >
              {TONE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="regen-lang">Language</Label>
            <Select
              id="regen-lang"
              value={language}
              disabled={loading}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {LANGUAGE_OPTIONS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div>
          <Label>AI Provider</Label>
          <div className="grid grid-cols-2 gap-2.5">
            {PROVIDER_CARDS.map((card) => {
              const active = provider === card.id
              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={loading}
                  onClick={() => setProvider(card.id)}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-all',
                    active
                      ? card.accentClass
                      : 'border-border-subtle bg-surface-inset hover:border-border-default'
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn('h-2 w-2 rounded-full shrink-0', card.dotClass)}
                    />
                    <span className="text-xs font-semibold text-fg-primary truncate">
                      {card.name}
                    </span>
                  </div>
                  {active && <Check className="h-3.5 w-3.5 text-fg-primary shrink-0" />}
                </button>
              )
            })}
          </div>
        </div>
      </form>
    </Modal>
  )
}
