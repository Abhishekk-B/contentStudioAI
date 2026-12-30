import { useState } from 'react'
import {
  Sun,
  Moon,
  Server,
  Palette,
  ShieldCheck,
  Database,
  CheckCircle2,
  XCircle,
  Bookmark,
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
  Label,
  Select,
} from '@/components/ui'
import { EDITOR_TEMPLATES } from '@/store/useEditorStore'
import { NicheManager } from '@/components/profile/NicheManager'
import { useUIStore } from '@/store/useUIStore'
import { contentService } from '@/services/contentService'
import { toast } from '@/store/useToastStore'
import { API_BASE_URL } from '@/utils/constants'
import { cn } from '@/utils/cn'

export function SettingsPage() {
  const theme = useUIStore((s) => s.theme)
  const setTheme = useUIStore((s) => s.setTheme)
  const brandKit = useUIStore((s) => s.brandKit)
  const updateBrandKit = useUIStore((s) => s.updateBrandKit)
  const setApiStatus = useUIStore((s) => s.setApiStatus)

  const [testing, setTesting] = useState(false)
  const [healthResult, setHealthResult] = useState(null)

  const handleTestConnection = async () => {
    setTesting(true)
    try {
      const [apiHealth, dbHealth] = await Promise.all([
        contentService.checkHealth(),
        contentService.checkDbHealth(),
      ])
      setHealthResult({
        ok: true,
        api: apiHealth?.status || 'healthy',
        database: dbHealth?.database || 'connected',
      })
      setApiStatus('connected')
      toast.success(
        'Backend connected',
        'FastAPI and PostgreSQL health checks passed.'
      )
    } catch (err) {
      setHealthResult({
        ok: false,
        error: err.message,
      })
      setApiStatus('offline')
      toast.error('Connection failed', err.message)
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-fg-primary">
          Profile &amp; Settings
        </h2>
        <p className="text-xs sm:text-sm text-fg-muted mt-0.5">
          Manage your niches &amp; smart topic bank, default Brand Kit, appearance, and backend connectivity.
        </p>
      </div>

      {/* Niche & Smart Topic Management */}
      <NicheManager />

      {/* Appearance */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-violet-500/12 text-violet-400 flex items-center justify-center">
              <Palette className="h-4 w-4" />
            </div>
            <div>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>
                Choose your preferred workspace theme. Dark mode is default.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                id: 'dark',
                label: 'Dark Mode',
                hint: 'Low-glare studio workspace (default)',
                icon: Moon,
              },
              {
                id: 'light',
                label: 'Light Mode',
                hint: 'Clean high-contrast daylight theme',
                icon: Sun,
              },
            ].map((option) => {
              const Icon = option.icon
              const active = theme === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setTheme(option.id)}
                  className={cn(
                    'flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all',
                    active
                      ? 'border-violet-500/50 bg-violet-500/8'
                      : 'border-border-subtle bg-surface-inset/50 hover:border-border-default'
                  )}
                >
                  <div
                    className={cn(
                      'h-9 w-9 rounded-lg flex items-center justify-center shrink-0',
                      active
                        ? 'bg-violet-500/20 text-violet-400'
                        : 'bg-surface-elevated text-fg-muted'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-fg-primary">
                      {option.label}
                    </p>
                    <p className="text-[11px] text-fg-subtle">{option.hint}</p>
                  </div>
                  {active && <Badge variant="brand">Active</Badge>}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Default Brand Kit */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-violet-500/12 text-violet-400 flex items-center justify-center">
              <Bookmark className="h-4 w-4" />
            </div>
            <div>
              <CardTitle>Default Brand Kit</CardTitle>
              <CardDescription>
                Automatically applied whenever you open a carousel in the 3-step studio.
              </CardDescription>
            </div>
          </div>
          <Badge variant="brand">Auto-saved</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="bk-handle">Instagram Handle</Label>
              <Input
                id="bk-handle"
                value={brandKit.handle}
                onChange={(e) => updateBrandKit({ handle: e.target.value })}
                placeholder="@yourhandle"
              />
            </div>
            <div>
              <Label htmlFor="bk-format">Default Format</Label>
              <Select
                id="bk-format"
                value={brandKit.defaultFormat}
                onChange={(e) =>
                  updateBrandKit({ defaultFormat: e.target.value })
                }
              >
                <option value="4:5">4:5 — Portrait (1080 × 1350)</option>
                <option value="1:1">1:1 — Square (1080 × 1080)</option>
                <option value="9:16">9:16 — Story (1080 × 1920)</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="bk-template">Default Template</Label>
              <Select
                id="bk-template"
                value={brandKit.defaultTemplate}
                onChange={(e) =>
                  updateBrandKit({ defaultTemplate: e.target.value })
                }
              >
                {Object.values(EDITOR_TEMPLATES).map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} ({tpl.is_dark ? 'Dark' : 'Light'})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="bk-font">Default Font</Label>
              <Select
                id="bk-font"
                value={brandKit.defaultFont}
                onChange={(e) =>
                  updateBrandKit({ defaultFont: e.target.value })
                }
              >
                <option value="modern_sans">Modern Sans (Segoe UI)</option>
                <option value="geometric">Geometric (Bahnschrift)</option>
                <option value="editorial_serif">Editorial Serif (Georgia)</option>
                <option value="tech_mono">Tech Mono (Consolas)</option>
                <option value="classic_sans">Classic Sans (Arial)</option>
                <option value="clean_display">Clean Display (Trebuchet)</option>
              </Select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-fg-secondary cursor-pointer select-none">
            <input
              type="checkbox"
              checked={brandKit.showPageNumber}
              onChange={(e) =>
                updateBrandKit({ showPageNumber: e.target.checked })
              }
              className="accent-violet-500 rounded"
            />
            Show slide page numbers (01 / 06) by default
          </label>
        </CardContent>
      </Card>

      {/* Backend Connection */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-surface-elevated border border-border-subtle text-fg-muted flex items-center justify-center">
              <Server className="h-4 w-4" />
            </div>
            <div>
              <CardTitle>FastAPI Backend Configuration</CardTitle>
              <CardDescription>
                Verify connectivity to your API and PostgreSQL database.
              </CardDescription>
            </div>
          </div>
          <Badge variant={healthResult?.ok ? 'success' : healthResult ? 'danger' : 'info'}>
            {healthResult?.ok ? 'Connected' : healthResult ? 'Offline' : 'Ready'}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-surface-inset border border-border-subtle px-3.5 py-2.5">
            <span className="text-xs text-fg-muted">VITE_API_BASE_URL</span>
            <code className="text-xs font-mono text-fg-primary">
              {API_BASE_URL}
            </code>
          </div>

          {healthResult && (
            <div
              className={cn(
                'rounded-lg border px-3.5 py-3 text-xs space-y-1.5',
                healthResult.ok
                  ? 'bg-emerald-500/8 border-emerald-500/20 text-emerald-300'
                  : 'bg-rose-500/8 border-rose-500/20 text-rose-300'
              )}
            >
              {healthResult.ok ? (
                <>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>API Health: {healthResult.api}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Database className="h-3.5 w-3.5" />
                    <span>PostgreSQL: {healthResult.database}</span>
                  </div>
                </>
              ) : (
                <div className="flex items-start gap-2">
                  <XCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  <span>{healthResult.error}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-lg bg-emerald-500/8 border border-emerald-500/20 px-3.5 py-2.5">
            <ShieldCheck className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
            <p className="text-xs text-fg-secondary leading-relaxed">
              Private OpenAI and Gemini API keys remain strictly on the FastAPI backend. No secrets are exposed in frontend bundles.
            </p>
          </div>
          <div className="pt-1">
            <Button
              variant="secondary"
              size="sm"
              loading={testing}
              onClick={handleTestConnection}
            >
              Test Backend Connection
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
