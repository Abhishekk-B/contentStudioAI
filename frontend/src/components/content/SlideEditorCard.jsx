import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Image as ImageIcon,
} from 'lucide-react'
import {
  Card,
  CardHeader,
  CardContent,
  CardFooter,
  Badge,
  Button,
  Input,
  Textarea,
  Label,
} from '@/components/ui'
import { CopyButton } from './CopyButton'

export function SlideEditorCard({
  slide,
  index,
  total,
  isEdited,
  onChange,
  onRestore,
  onPrev,
  onNext,
}) {
  if (!slide) return null

  const slideLabel = String(slide.slide_number ?? index + 1).padStart(2, '0')
  const copyText = [
    `Slide ${slideLabel}: ${slide.heading || ''}`,
    '',
    slide.content || '',
    slide.visual_direction ? `\nVisual direction: ${slide.visual_direction}` : '',
  ]
    .join('\n')
    .trim()

  const contentLength = (slide.content || '').length

  return (
    <Card className="flex flex-col">
      <CardHeader className="border-b border-border-subtle pb-4 items-center">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono font-semibold text-violet-400">
            SLIDE {slideLabel} / {String(total).padStart(2, '0')}
          </span>
          {isEdited ? (
            <Badge variant="warning" dot dotClass="bg-amber-400">
              Edited
            </Badge>
          ) : (
            <Badge variant="neutral">Generated</Badge>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {isEdited && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onRestore}
              title="Restore original generated slide"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore
            </Button>
          )}
          <CopyButton
            text={copyText}
            label="Copy Slide"
            toastTitle={`Slide ${slideLabel} copied`}
            variant="secondary"
            size="xs"
          />
        </div>
      </CardHeader>

      <CardContent className="pt-5 space-y-4">
        <div>
          <Label htmlFor={`slide-heading-${index}`}>Slide Heading</Label>
          <Input
            id={`slide-heading-${index}`}
            value={slide.heading || ''}
            placeholder="Short, punchy headline"
            onChange={(e) => onChange({ heading: e.target.value })}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <Label htmlFor={`slide-content-${index}`} className="mb-0">
              Slide Body Content
            </Label>
            <span className="text-[10px] font-mono text-fg-subtle tabular-nums">
              {contentLength} chars
            </span>
          </div>
          <Textarea
            id={`slide-content-${index}`}
            rows={5}
            value={slide.content || ''}
            placeholder="Clear, scannable educational takeaway for this slide"
            onChange={(e) => onChange({ content: e.target.value })}
          />
          <p className="text-[10px] text-fg-subtle mt-1">
            Tip: Keep slide body concise (under ~220 chars) for crisp readability in Instagram carousels.
          </p>
        </div>

        <div className="rounded-xl bg-surface-inset border border-border-subtle p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-fg-secondary">
            <ImageIcon className="h-3.5 w-3.5 text-violet-400" />
            <Label htmlFor={`slide-visual-${index}`} className="mb-0">
              Visual Direction
            </Label>
          </div>
          <Textarea
            id={`slide-visual-${index}`}
            rows={3}
            value={slide.visual_direction || ''}
            placeholder="Describe the background image, layout, or visual mood for this slide"
            onChange={(e) => onChange({ visual_direction: e.target.value })}
          />
          <p className="text-[10px] text-fg-subtle">
            Used as the image prompt seed in AI Image Studio (Phase 5).
          </p>
        </div>
      </CardContent>

      <CardFooter>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={index === 0}
          onClick={onPrev}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </Button>

        <span className="text-[11px] text-fg-subtle tabular-nums">
          {index + 1} of {total}
        </span>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={index >= total - 1}
          onClick={onNext}
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </CardFooter>
    </Card>
  )
}
