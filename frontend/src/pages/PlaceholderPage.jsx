import { useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import { Card, Badge, Button } from '@/components/ui'

export function PlaceholderPage({
  icon: Icon,
  phase,
  title,
  description,
  plannedFeatures = [],
}) {
  const navigate = useNavigate()

  return (
    <div className="max-w-3xl mx-auto py-8">
      <Card className="p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-violet-500/12 border border-violet-500/25 flex items-center justify-center text-violet-400 shrink-0">
            <Icon className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <Badge variant="brand" className="mb-2">
              {phase}
            </Badge>
            <h2 className="text-xl font-semibold tracking-tight text-fg-primary">
              {title}
            </h2>
            <p className="text-sm text-fg-muted mt-1.5 leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        {plannedFeatures.length > 0 && (
          <div className="mt-6 pt-6 border-t border-border-subtle">
            <p className="text-xs font-semibold uppercase tracking-wider text-fg-subtle mb-3">
              Planned Capabilities
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {plannedFeatures.map((feature) => (
                <li
                  key={feature}
                  className="flex items-center gap-2 text-xs text-fg-secondary rounded-lg bg-surface-inset border border-border-subtle px-3 py-2"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 flex items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => navigate('/')}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Button>
        </div>
      </Card>
    </div>
  )
}
