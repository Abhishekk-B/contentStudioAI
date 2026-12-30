import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui'
import { toast } from '@/store/useToastStore'

export function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied',
  toastTitle = 'Copied to clipboard',
  variant = 'ghost',
  size = 'xs',
  className,
  iconOnly = false,
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text || '')
      setCopied(true)
      toast.success(toastTitle)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error('Copy failed', 'Your browser blocked clipboard access.')
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={iconOnly ? 'icon-sm' : size}
      onClick={handleCopy}
      title={copied ? copiedLabel : label}
      aria-label={copied ? copiedLabel : label}
      className={className}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
      ) : (
        <Copy className="h-3.5 w-3.5 shrink-0" />
      )}
      {!iconOnly && <span>{copied ? copiedLabel : label}</span>}
    </Button>
  )
}
