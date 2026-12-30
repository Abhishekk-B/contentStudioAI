import {
  EDITOR_TEMPLATES,
  EDITOR_FONT_FAMILIES,
} from '@/store/useEditorStore'
import { resolveMediaUrl } from '@/services/imageService'
import { cn } from '@/utils/cn'

function getAspectClass(format) {
  if (format === '1:1') return 'aspect-square'
  if (format === '9:16') return 'aspect-[9/16]'
  return 'aspect-[4/5]'
}

/**
 * Live HTML/CSS preview canvas proportionally scaled via CSS container queries
 * (`container-type: inline-size` + `cqw` units) to match the backend Pillow
 * 1080px canvas at ANY width — thumbnails, modals, export preview, or full stage —
 * with zero text overlap or overflow!
 */
export function SlideLiveCanvas({
  slide,
  index = 0,
  total = 6,
  styleConfig,
  backgroundImageUrl = null,
  className,
}) {
  const tpl = EDITOR_TEMPLATES[styleConfig.template] || EDITOR_TEMPLATES.modern
  const bg = styleConfig.background_color || tpl.bg
  const bgEnd = styleConfig.gradient_end_color || tpl.bg_end
  const accent = styleConfig.accent_color || tpl.accent
  const textColor =
    styleConfig.text_color ||
    (backgroundImageUrl && !tpl.is_dark ? '#F8FAFC' : tpl.text)
  const mutedColor =
    backgroundImageUrl && !tpl.is_dark ? '#E2E8F0' : tpl.muted
  const fontFamily =
    EDITOR_FONT_FAMILIES[styleConfig.font] || EDITOR_FONT_FAMILIES.modern_sans

  const hasImage = Boolean(backgroundImageUrl)
  const showText = styleConfig.show_text_overlay !== false
  // Exact ratio relative to Pillow's 1080px canvas width
  const paddingCqw = ((styleConfig.padding || 84) / 1080) * 100

  const backgroundStyle = hasImage
    ? {
        backgroundImage: `url(${resolveMediaUrl(backgroundImageUrl)})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    : styleConfig.background_mode === 'solid'
      ? { backgroundColor: bg }
      : {
          background: `linear-gradient(135deg, ${bg} 0%, ${bgEnd} 100%)`,
        }

  // When text overlay is disabled (e.g. finished AI poster already has text baked in),
  // render the clean poster edge-to-edge with zero scrim and zero duplicate text.
  if (!showText) {
    return (
      <div
        className={cn(
          'relative w-full overflow-hidden select-none rounded-xl border border-white/10 shadow-xl',
          getAspectClass(styleConfig.format),
          className
        )}
        style={{
          ...backgroundStyle,
          containerType: 'inline-size',
        }}
      />
    )
  }

  const alignClass =
    styleConfig.text_align === 'center'
      ? 'items-center text-center'
      : styleConfig.text_align === 'right'
        ? 'items-end text-right'
        : 'items-start text-left'

  const brandPos = styleConfig.logo_placement || 'top-left'
  const slideLabel = `${String(index + 1).padStart(2, '0')} / ${String(
    Math.max(index + 1, total)
  ).padStart(2, '0')}`

  const contentLength = (slide?.content || '').length
  const headingLength = (slide?.heading || '').length
  // Proportionally step down slightly on very wordy slides (matches Pillow's fit_text_block)
  const headingCqw = headingLength > 48 ? 5.6 : headingLength > 32 ? 6.2 : 6.7
  const bodyCqw = contentLength > 240 ? 3.2 : contentLength > 160 ? 3.55 : 3.8

  return (
    <div
      className={cn(
        'relative w-full overflow-hidden select-none rounded-xl border border-white/10 shadow-xl',
        getAspectClass(styleConfig.format),
        className
      )}
      style={{
        ...backgroundStyle,
        fontFamily,
        containerType: 'inline-size',
      }}
    >
      {/* AI Image Readability Scrim */}
      {hasImage && (
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: `rgba(8, 10, 16, ${styleConfig.overlay_opacity ?? 0.62})`,
          }}
        />
      )}

      {/* Template Decorative Layers */}
      {styleConfig.template === 'dark_tech' && (
        <>
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.18) 1px, transparent 1px)',
              backgroundSize: '6cqw 6cqw',
            }}
          />
          <div
            className="pointer-events-none absolute -top-1/4 -right-1/4 w-2/3 h-2/3 rounded-full blur-3xl opacity-30"
            style={{ backgroundColor: accent }}
          />
        </>
      )}

      {styleConfig.template === 'gradient' && (
        <div
          className="pointer-events-none absolute -bottom-1/4 -left-1/4 w-2/3 h-2/3 rounded-full blur-3xl opacity-35"
          style={{ backgroundColor: accent }}
        />
      )}

      {styleConfig.template === 'professional' && (
        <div
          className="pointer-events-none absolute inset-y-0 left-0"
          style={{
            width: '1.7cqw',
            backgroundColor: accent,
          }}
        />
      )}

      {styleConfig.template === 'editorial' && (
        <div
          className="pointer-events-none absolute border"
          style={{
            inset: '4cqw',
            borderColor: `${accent}55`,
            borderWidth: '0.25cqw',
          }}
        />
      )}

      {/* Main Safe Margin Container (scales proportionally via cqw) */}
      <div
        className="relative z-10 w-full h-full flex flex-col justify-between"
        style={{
          padding: `${paddingCqw}cqw`,
          gap: '3cqw',
        }}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2 shrink-0 min-h-[4cqw]">
          <div className="truncate">
            {styleConfig.brand_handle && brandPos === 'top-left' && (
              <span
                className="font-semibold opacity-85 truncate block leading-none"
                style={{ color: textColor, fontSize: '2.5cqw' }}
              >
                {styleConfig.brand_handle}
              </span>
            )}
            {styleConfig.show_page_number && brandPos === 'top-right' && (
              <span
                className="font-mono font-semibold rounded-full border inline-flex items-center leading-none"
                style={{
                  color: textColor,
                  borderColor: `${accent}99`,
                  backgroundColor: `${accent}26`,
                  fontSize: '2.2cqw',
                  padding: '0.8cqw 1.8cqw',
                }}
              >
                {slideLabel}
              </span>
            )}
          </div>

          <div className="shrink-0">
            {styleConfig.brand_handle && brandPos === 'top-right' && (
              <span
                className="font-semibold opacity-85 leading-none"
                style={{ color: textColor, fontSize: '2.5cqw' }}
              >
                {styleConfig.brand_handle}
              </span>
            )}
            {styleConfig.show_page_number && brandPos !== 'top-right' && (
              <span
                className="font-mono font-semibold rounded-full border inline-flex items-center leading-none"
                style={{
                  color: textColor,
                  borderColor: `${accent}99`,
                  backgroundColor: `${accent}26`,
                  fontSize: '2.2cqw',
                  padding: '0.8cqw 1.8cqw',
                }}
              >
                {slideLabel}
              </span>
            )}
          </div>
        </div>

        {/* Center Text Content */}
        <div
          className={cn(
            'flex-1 flex flex-col justify-center min-h-0 overflow-hidden',
            alignClass,
            styleConfig.template === 'infographic' &&
              'rounded-[3cqw] border border-white/15 bg-white/5'
          )}
          style={
            styleConfig.template === 'infographic'
              ? { padding: '5cqw' }
              : undefined
          }
        >
          {styleConfig.template === 'modern' && (
            <div
              className="rounded-full shrink-0"
              style={{
                backgroundColor: accent,
                width: '8cqw',
                height: '0.9cqw',
                marginBottom: '2.4cqw',
              }}
            />
          )}

          {styleConfig.template === 'infographic' && (
            <span
              className="font-mono font-semibold uppercase tracking-widest shrink-0"
              style={{
                color: accent,
                fontSize: '2cqw',
                marginBottom: '1.8cqw',
              }}
            >
              KEY TAKEAWAY #{index + 1}
            </span>
          )}

          <h4
            className="font-bold tracking-tight break-words w-full"
            style={{
              color: textColor,
              fontSize: `${headingCqw}cqw`,
              lineHeight: 1.18,
            }}
          >
            {slide?.heading || 'Untitled slide'}
          </h4>

          <div
            className="rounded-full shrink-0"
            style={{
              backgroundColor: accent,
              width: '8.2cqw',
              height: '0.6cqw',
              margin: '2.8cqw 0',
            }}
          />

          <p
            className="break-words w-full"
            style={{
              color: mutedColor,
              fontSize: `${bodyCqw}cqw`,
              lineHeight: 1.38,
            }}
          >
            {slide?.content || 'Add your concise slide message here.'}
          </p>
        </div>

        {/* Bottom Bar */}
        <div className="flex items-center justify-between gap-2 shrink-0 min-h-[3cqw]">
          <div className="flex items-center">
            {styleConfig.brand_handle && brandPos === 'bottom-left' ? (
              <span
                className="font-semibold opacity-85 leading-none"
                style={{ color: textColor, fontSize: '2.5cqw' }}
              >
                {styleConfig.brand_handle}
              </span>
            ) : (
              total > 1 && (
                <div
                  className="rounded-full overflow-hidden"
                  style={{
                    width: '24cqw',
                    height: '0.75cqw',
                    backgroundColor: `${textColor}30`,
                  }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.round(((index + 1) / total) * 100)}%`,
                      backgroundColor: accent,
                    }}
                  />
                </div>
              )
            )}
          </div>

          <div>
            {styleConfig.brand_handle && brandPos === 'bottom-right' ? (
              <span
                className="font-semibold opacity-85 leading-none"
                style={{ color: textColor, fontSize: '2.5cqw' }}
              >
                {styleConfig.brand_handle}
              </span>
            ) : (
              index + 1 < total && (
                <span
                  className="font-mono font-semibold leading-none whitespace-nowrap"
                  style={{ color: accent, fontSize: '2.1cqw' }}
                >
                  SWIPE →
                </span>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
