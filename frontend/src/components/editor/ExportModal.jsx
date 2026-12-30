import { useState } from 'react'
import { Download, FileArchive, Image as ImageIcon, CheckCircle2 } from 'lucide-react'
import { Modal, Button, Badge } from '@/components/ui'
import { SlideLiveCanvas } from './SlideLiveCanvas'
import { exportService, toFilenameSlug } from '@/services/exportService'
import { toast } from '@/store/useToastStore'
import { cn } from '@/utils/cn'

function formatBytes(bytes) {
  if (!bytes) return '—'
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function ExportModal({
  open,
  onClose,
  post,
  activeSlide,
  activeSlideIndex = 0,
  totalSlides = 1,
  styleConfig,
  backgroundImageUrl = null,
}) {
  const [fileFormat, setFileFormat] = useState('png')
  const [includeCaption, setIncludeCaption] = useState(true)
  const [exportingType, setExportingType] = useState(null) // 'slide' | 'zip'
  const [progress, setProgress] = useState(0)
  const [lastDownload, setLastDownload] = useState(null)

  if (!post) return null

  const slideNumber = Number(activeSlide?.slide_number ?? activeSlideIndex + 1)
  const slug = toFilenameSlug(post.topic)
  const slideFilename = `${slug}_slide_${String(slideNumber).padStart(2, '0')}.${fileFormat}`
  const zipFilename = `${slug}_carousel.zip`

  const buildNormalizedOptions = () => ({
    template: styleConfig.template,
    format: styleConfig.format,
    font: styleConfig.font,
    text_align: styleConfig.text_align,
    background_mode: styleConfig.background_mode,
    background_color: styleConfig.background_color || null,
    gradient_end_color: styleConfig.gradient_end_color || null,
    text_color: styleConfig.text_color || null,
    accent_color: styleConfig.accent_color || null,
    brand_handle: styleConfig.brand_handle,
    logo_placement: styleConfig.logo_placement,
    padding: Number(styleConfig.padding),
    show_page_number: styleConfig.show_page_number,
    show_text_overlay: styleConfig.show_text_overlay !== false,
    show_background_image: styleConfig.show_background_image !== false,
    use_ai_background_if_available: styleConfig.use_ai_background_if_available,
    overlay_opacity: styleConfig.overlay_opacity ?? 0.62,
  })

  const handleDownloadSlide = async () => {
    setExportingType('slide')
    setLastDownload(null)
    try {
      const result = await exportService.downloadSlide(
        {
          post_id: post.id,
          slide_number: slideNumber,
          file_format: fileFormat,
          options: buildNormalizedOptions(),
        },
        slideFilename
      )
      setLastDownload(result)
      toast.success(
        'Slide downloaded',
        `${result.filename} (${formatBytes(result.size)})`
      )
    } catch (err) {
      toast.error('Export failed', err.message || 'Could not export slide.')
    } finally {
      setExportingType(null)
    }
  }

  const handleDownloadZip = async () => {
    setExportingType('zip')
    setProgress(12)
    setLastDownload(null)
    try {
      const result = await exportService.downloadCarouselZip(
        {
          post_id: post.id,
          file_format: fileFormat,
          include_caption_txt: includeCaption,
          options: buildNormalizedOptions(),
        },
        zipFilename,
        (pct) => setProgress(Math.max(20, pct))
      )
      setProgress(100)
      setLastDownload(result)
      toast.success(
        'Carousel ZIP ready!',
        `${result.filename} (${formatBytes(result.size)}) downloaded.`
      )
    } catch (err) {
      toast.error('ZIP export failed', err.message || 'Could not package carousel.')
    } finally {
      setExportingType(null)
      window.setTimeout(() => setProgress(0), 1200)
    }
  }

  const busy = exportingType !== null

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title="Export Carousel"
      description="Download crisp high-resolution slides for manual upload to Instagram."
      size="lg"
      footer={
        <Button variant="ghost" size="sm" disabled={busy} onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        {/* Preview Thumbnail */}
        <div className="md:col-span-5 flex flex-col items-center gap-2">
          <div
            className="w-full"
            style={{ maxWidth: styleConfig.format === '9:16' ? '180px' : '240px' }}
          >
            <SlideLiveCanvas
              slide={activeSlide}
              index={activeSlideIndex}
              total={totalSlides}
              styleConfig={styleConfig}
              backgroundImageUrl={backgroundImageUrl}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Badge variant="brand">{styleConfig.format}</Badge>
            <Badge variant="neutral">
              Slide {String(slideNumber).padStart(2, '0')} preview
            </Badge>
          </div>
        </div>

        {/* Export Settings & Actions */}
        <div className="md:col-span-7 space-y-4">
          {/* Format Toggle */}
          <div>
            <p className="text-xs font-medium text-fg-secondary mb-2">
              Image Format
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                {
                  id: 'png',
                  label: 'PNG',
                  hint: 'Lossless, sharpest text',
                },
                {
                  id: 'jpg',
                  label: 'JPG (95%)',
                  hint: 'Smaller file, 4:4:4 crisp',
                },
              ].map((opt) => {
                const active = fileFormat === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={busy}
                    onClick={() => setFileFormat(opt.id)}
                    className={cn(
                      'rounded-xl border p-3 text-left transition-all',
                      active
                        ? 'border-violet-500/60 bg-violet-500/10'
                        : 'border-border-subtle bg-surface-inset hover:border-border-default'
                    )}
                  >
                    <p className="text-xs font-semibold text-fg-primary">
                      {opt.label}
                    </p>
                    <p className="text-[10px] text-fg-subtle mt-0.5">
                      {opt.hint}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Caption TXT Option */}
          <label className="flex items-center gap-2 text-xs text-fg-secondary cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeCaption}
              disabled={busy}
              onChange={(e) => setIncludeCaption(e.target.checked)}
              className="accent-violet-500 rounded"
            />
            Include <code className="font-mono text-fg-primary">caption.txt</code>{' '}
            (title, caption, CTA &amp; hashtags) inside ZIP
          </label>

          {/* Filename Preview */}
          <div className="rounded-xl bg-surface-inset border border-border-subtle p-3 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-fg-subtle">Single slide:</span>
              <code className="font-mono text-fg-primary truncate">
                {slideFilename}
              </code>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-fg-subtle">ZIP archive ({totalSlides} slides):</span>
              <code className="font-mono text-fg-primary truncate">
                {zipFilename}
              </code>
            </div>
          </div>

          {/* Progress Bar */}
          {exportingType && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-violet-400">
                <span>
                  {exportingType === 'zip'
                    ? 'Rendering & packaging ZIP archive...'
                    : `Rendering slide ${slideNumber} as ${fileFormat.toUpperCase()}...`}
                </span>
                {exportingType === 'zip' && progress > 0 && (
                  <span className="font-mono">{progress}%</span>
                )}
              </div>
              <div className="h-1.5 w-full rounded-full bg-surface-inset overflow-hidden">
                <div
                  className="h-full rounded-full brand-gradient-bg transition-all duration-300"
                  style={{
                    width: exportingType === 'zip' ? `${Math.max(25, progress)}%` : '65%',
                  }}
                />
              </div>
            </div>
          )}

          {/* Success Confirmation */}
          {lastDownload && !exportingType && (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span className="truncate">
                Downloaded <strong>{lastDownload.filename}</strong> ({formatBytes(lastDownload.size)})
              </span>
            </div>
          )}

          {/* Download Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <Button
              variant="secondary"
              size="md"
              loading={exportingType === 'slide'}
              disabled={busy}
              onClick={handleDownloadSlide}
            >
              <ImageIcon className="h-4 w-4" />
              Slide {String(slideNumber).padStart(2, '0')} (.{fileFormat.toUpperCase()})
            </Button>

            <Button
              variant="primary"
              size="md"
              loading={exportingType === 'zip'}
              disabled={busy}
              onClick={handleDownloadZip}
            >
              {exportingType === 'zip' ? (
                <Download className="h-4 w-4" />
              ) : (
                <FileArchive className="h-4 w-4" />
              )}
              All Slides (.ZIP)
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
