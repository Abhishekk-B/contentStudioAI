import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Input, Button } from '@/components/ui'
import { CopyButton } from './CopyButton'

function normalizeTag(raw) {
  const cleaned = raw.trim().replace(/^[#]+/, '').replace(/\s+/g, '')
  return cleaned ? `#${cleaned.toLowerCase()}` : ''
}

export function HashtagsEditor({ tags = [], onChange }) {
  const [draft, setDraft] = useState('')

  const addTags = (rawInput) => {
    const incoming = rawInput
      .split(/[\s,]+/)
      .map(normalizeTag)
      .filter(Boolean)

    if (incoming.length === 0) return

    const existingLower = new Set(tags.map((t) => t.toLowerCase()))
    const uniqueNew = incoming.filter((t) => {
      if (existingLower.has(t.toLowerCase())) return false
      existingLower.add(t.toLowerCase())
      return true
    })

    if (uniqueNew.length > 0) {
      onChange([...tags, ...uniqueNew])
    }
    setDraft('')
  }

  const removeTag = (index) => {
    onChange(tags.filter((_, idx) => idx !== index))
  }

  const formattedAll = tags
    .map((tag) => (tag.startsWith('#') ? tag : `#${tag}`))
    .join(' ')

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add hashtag (Enter or comma)"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault()
              addTags(draft)
            }
          }}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => addTags(draft)}
          className="h-9 shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5 min-h-[36px]">
        {tags.length === 0 ? (
          <p className="text-xs text-fg-subtle py-1">No hashtags yet.</p>
        ) : (
          tags.map((tag, idx) => {
            const label = tag.startsWith('#') ? tag : `#${tag}`
            return (
              <span
                key={`${label}-${idx}`}
                className="inline-flex items-center gap-1 text-xs font-mono px-2.5 py-1 rounded-lg bg-violet-500/10 border border-violet-500/20 text-violet-400"
              >
                <span>{label}</span>
                <button
                  type="button"
                  onClick={() => removeTag(idx)}
                  aria-label={`Remove ${label}`}
                  className="text-violet-400/70 hover:text-rose-400 transition-colors ml-0.5"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )
          })
        )}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-border-subtle">
        <span className="text-[11px] text-fg-subtle tabular-nums">
          {tags.length} hashtags
        </span>
        <CopyButton
          text={formattedAll}
          label="Copy Hashtags"
          toastTitle="Hashtags copied"
          variant="secondary"
          size="xs"
        />
      </div>
    </div>
  )
}
