import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Sparkles,
  Lightbulb,
  Layers,
  Users,
  Globe,
  MessageSquareText,
  RotateCcw,
  ArrowRight,
  Cpu,
  Check,
  Shuffle,
  FileCode2,
  AlertCircle,
  Tag,
  Clapperboard,
  GalleryHorizontalEnd,
} from 'lucide-react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  Label,
  Select,
  Badge,
  ErrorBanner,
} from '@/components/ui'
import { GenerationProgress } from '@/components/content/GenerationProgress'
import { PromptPackModal } from '@/components/content/PromptPackModal'
import { ReelPromptCard } from '@/components/reel/ReelPromptCard'
import {
  NICHE_OPTIONS,
  TONE_OPTIONS,
  LANGUAGE_OPTIONS,
  PROVIDER_CARDS,
  CREATION_MODES,
  REEL_DURATION_OPTIONS,
  REEL_STYLE_OPTIONS,
  REEL_LANGUAGE_OPTIONS,
  REEL_ASPECT_RATIO_OPTIONS,
} from '@/data/contentOptions'
import {
  contentGenerationSchema,
  DEFAULT_CONTENT_FORM_VALUES,
} from '@/utils/contentSchema'
import { contentService } from '@/services/contentService'
import { reelPromptService } from '@/services/reelPromptService'
import { nicheService } from '@/services/nicheService'
import { useUIStore } from '@/store/useUIStore'
import { toast } from '@/store/useToastStore'
import { cn } from '@/utils/cn'

const MODE_ICON = {
  both: Sparkles,
  carousel: GalleryHorizontalEnd,
  reel: Clapperboard,
}

export function CreateContentPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const setApiStatus = useUIStore((s) => s.setApiStatus)

  const initialModeParam = searchParams.get('mode')
  const [mode, setMode] = useState(
    initialModeParam === 'carousel' || initialModeParam === 'reel' || initialModeParam === 'both'
      ? initialModeParam
      : 'both'
  )

  // Reel prompt settings
  const [reelDuration, setReelDuration] = useState(30)
  const [reelVisualStyle, setReelVisualStyle] = useState('Tech/Developer')
  const [reelLanguage, setReelLanguage] = useState('English')
  const [reelAspectRatio, setReelAspectRatio] = useState('9:16')

  // Standalone reel prompt result displayed inline right after generation
  const [standalonePrompt, setStandalonePrompt] = useState(null)

  const [isGenerating, setIsGenerating] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [showImportModal, setShowImportModal] = useState(false)

  // Profile-based niches & smart unused topics state
  const [profileNiches, setProfileNiches] = useState([])
  const [loadingNiches, setLoadingNiches] = useState(true)
  const [selectedNicheId, setSelectedNicheId] = useState(null)
  const [unusedTopics, setUnusedTopics] = useState([])
  const [loadingTopics, setLoadingTopics] = useState(false)
  const [selectedTopicId, setSelectedTopicId] = useState(null)
  const [generatingBatch, setGeneratingBatch] = useState(false)

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(contentGenerationSchema),
    defaultValues: DEFAULT_CONTENT_FORM_VALUES,
    mode: 'onBlur',
  })

  const watchedValues = useWatch({ control })
  const selectedNiche = watchedValues.niche || 'Technology'
  const selectedProvider = watchedValues.provider || 'gemini'
  const selectedSlideCount = Number(watchedValues.slide_count) || 6
  const selectedTopic = watchedValues.topic || ''

  const hasProfileNiches = profileNiches.length > 0
  const needsCarousel = mode === 'carousel' || mode === 'both'
  const needsReel = mode === 'reel' || mode === 'both'

  const handleModeChange = (nextMode) => {
    setMode(nextMode)
    setSubmitError(null)
    setSearchParams({ mode: nextMode }, { replace: true })
  }

  const fetchUnusedTopicsForNiche = useCallback(
    async (nicheObj, { autoSelect = true } = {}) => {
      if (!nicheObj) {
        setUnusedTopics([])
        setSelectedTopicId(null)
        return
      }
      setLoadingTopics(true)
      try {
        const list = await nicheService.getTopics(nicheObj.id, 'unused')
        const arr = Array.isArray(list) ? list : []
        setUnusedTopics(arr)

        if (autoSelect) {
          if (arr.length > 0) {
            const pick = arr[Math.floor(Math.random() * arr.length)]
            setSelectedTopicId(pick.id)
            setValue('topic', pick.title, { shouldValidate: true })
          } else {
            setSelectedTopicId(null)
            setValue('topic', '', { shouldValidate: false })
          }
        }
      } catch (err) {
        toast.error('Could not load unused topics', err.message)
      } finally {
        setLoadingTopics(false)
      }
    },
    [setValue]
  )

  useEffect(() => {
    let active = true
    nicheService
      .getNiches()
      .then((data) => {
        if (!active) return
        const list = Array.isArray(data) ? data : []
        setProfileNiches(list)
        setApiStatus('connected')
        if (list.length > 0) {
          const first = list[0]
          setSelectedNicheId(first.id)
          setValue('niche', first.name, { shouldValidate: true })
          fetchUnusedTopicsForNiche(first, { autoSelect: true })
        }
      })
      .catch(() => {
        // Gracefully keep manual fallback dropdown if backend is unreachable
      })
      .finally(() => {
        if (!active) return
        setLoadingNiches(false)
      })
    return () => {
      active = false
    }
  }, [setApiStatus, setValue, fetchUnusedTopicsForNiche])

  const handleProfileNicheChange = (nicheIdStr) => {
    const id = Number(nicheIdStr)
    const found = profileNiches.find((n) => n.id === id)
    if (!found) return
    setSelectedNicheId(found.id)
    setValue('niche', found.name, { shouldValidate: true })
    fetchUnusedTopicsForNiche(found, { autoSelect: true })
  }

  const handlePickAnotherTopic = () => {
    if (unusedTopics.length === 0) return
    const others = unusedTopics.filter((t) => t.id !== selectedTopicId)
    const pool = others.length > 0 ? others : unusedTopics
    const pick = pool[Math.floor(Math.random() * pool.length)]
    setSelectedTopicId(pick.id)
    setValue('topic', pick.title, { shouldValidate: true, shouldDirty: true })
  }

  const handleTopicDropdownChange = (topicIdStr) => {
    if (!topicIdStr) {
      setSelectedTopicId(null)
      return
    }
    const id = Number(topicIdStr)
    const found = unusedTopics.find((t) => t.id === id)
    if (found) {
      setSelectedTopicId(found.id)
      setValue('topic', found.title, { shouldValidate: true, shouldDirty: true })
    }
  }

  const handleQuickGenerateTopics = async () => {
    if (!selectedNicheId) return
    setGeneratingBatch(true)
    try {
      const res = await nicheService.generateTopics(selectedNicheId, {
        count: 20,
        provider: selectedProvider,
        replace_unused: false,
      })
      toast.success(
        `Added ${res.created_count} new topics!`,
        `Ready to select for "${res.niche_name}".`
      )
      const nicheObj = profileNiches.find((n) => n.id === selectedNicheId)
      if (nicheObj) {
        await fetchUnusedTopicsForNiche(nicheObj, { autoSelect: true })
      }
      const updatedNiches = await nicheService.getNiches()
      if (Array.isArray(updatedNiches)) setProfileNiches(updatedNiches)
    } catch (err) {
      toast.error('Could not generate topics', err.message)
    } finally {
      setGeneratingBatch(false)
    }
  }

  const topicRegister = register('topic')

  const onSubmit = async (formData) => {
    setSubmitError(null)

    if (mode === 'reel' && (!formData.topic || formData.topic.trim().length < 3)) {
      setSubmitError('Please enter or select a topic (at least 3 characters) for your AI Reel Prompt.')
      return
    }

    setIsGenerating(true)

    try {
      if (mode === 'carousel') {
        const payload = {
          niche: formData.niche,
          topic: formData.topic ? formData.topic : null,
          topic_id: selectedTopicId || null,
          audience: formData.audience,
          post_type: 'carousel',
          slide_count: Number(formData.slide_count),
          language: formData.language,
          tone: formData.tone,
          provider: formData.provider,
        }
        const createdPost = await contentService.generateContent(payload)
        setApiStatus('connected')
        toast.success(
          'Carousel generated!',
          selectedTopicId
            ? `Saved as draft (#${createdPost.id}) and marked topic as used.`
            : `Saved as draft (#${createdPost.id}) with ${createdPost.slides?.length ?? payload.slide_count} slides.`
        )
        navigate(`/studio/${createdPost.id}?step=write`, {
          state: { post: createdPost, justGenerated: true },
        })
        return
      }

      if (mode === 'reel') {
        const payload = {
          niche: formData.niche,
          topic: formData.topic.trim(),
          topic_id: selectedTopicId || null,
          audience: formData.audience,
          tone: formData.tone,
          duration: Number(reelDuration),
          visual_style: reelVisualStyle,
          language: reelLanguage,
          aspect_ratio: reelAspectRatio,
          provider: formData.provider,
        }
        const createdPrompt = await reelPromptService.generateStandalone(payload)
        setApiStatus('connected')
        setStandalonePrompt(createdPrompt)
        toast.success(
          'AI Reel Prompt generated!',
          selectedTopicId
            ? `Saved (#${createdPrompt.id}) and marked topic as used.`
            : `Saved as Reel Prompt #${createdPrompt.id}.`
        )
        // Refresh unused topic bank cleanly so the consumed topic disappears
        if (selectedTopicId && selectedNicheId) {
          const nicheObj = profileNiches.find((n) => n.id === selectedNicheId)
          if (nicheObj) fetchUnusedTopicsForNiche(nicheObj, { autoSelect: true })
          nicheService.getNiches().then((d) => Array.isArray(d) && setProfileNiches(d)).catch(() => {})
        }
        return
      }

      // mode === 'both' (recommended)
      const bothPayload = {
        niche: formData.niche,
        topic: formData.topic ? formData.topic : null,
        topic_id: selectedTopicId || null,
        audience: formData.audience,
        post_type: 'carousel',
        slide_count: Number(formData.slide_count),
        language: formData.language,
        tone: formData.tone,
        provider: formData.provider,
        duration: Number(reelDuration),
        visual_style: reelVisualStyle,
        reel_language: reelLanguage,
        aspect_ratio: reelAspectRatio,
        reel_provider: formData.provider,
      }
      const result = await reelPromptService.generateBoth(bothPayload)
      setApiStatus('connected')

      if (result.partial_success) {
        toast.warning(
          'Carousel saved — Reel Prompt failed',
          'Your carousel is safe. Click Retry Reel Prompt on the results page.'
        )
      } else {
        toast.success(
          'Carousel & AI Reel Prompt generated!',
          `Saved Post #${result.post.id} and linked Reel Prompt #${result.reel_prompt.id}.`
        )
      }

      navigate(`/results/${result.post.id}`, {
        state: {
          post: result.post,
          reel_prompt: result.reel_prompt,
          reel_prompt_error: result.reel_prompt_error,
          partial_success: result.partial_success,
          justGenerated: true,
        },
      })
    } catch (err) {
      setSubmitError(err.message || 'Generation failed.')
      if (!err.status && err.code !== 'ECONNABORTED') {
        setApiStatus('offline')
      }
      toast.error(
        'Generation failed',
        selectedTopicId
          ? `${err.message} Your selected topic was kept unused.`
          : err.message
      )
    } finally {
      setIsGenerating(false)
    }
  }

  const submitLabel =
    mode === 'both'
      ? 'Generate Both'
      : mode === 'reel'
        ? 'Generate Reel Prompt'
        : 'Generate Carousel'

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight text-fg-primary">
              Create Content
            </h2>
            <Badge variant="brand">3 Modes</Badge>
          </div>
          <p className="text-xs sm:text-sm text-fg-muted mt-0.5">
            Create an Instagram carousel, a copy-paste AI Reel prompt, or both together from one topic.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {needsCarousel && (
            <Button
              variant="secondary"
              size="sm"
              disabled={isGenerating}
              onClick={() => setShowImportModal(true)}
            >
              <FileCode2 className="h-3.5 w-3.5" />
              Prompt / Import JSON
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            disabled={isGenerating}
            onClick={() => {
              reset(DEFAULT_CONTENT_FORM_VALUES)
              setSubmitError(null)
              setStandalonePrompt(null)
              if (profileNiches.length > 0) {
                const first = profileNiches[0]
                setSelectedNicheId(first.id)
                setValue('niche', first.name)
                fetchUnusedTopicsForNiche(first, { autoSelect: true })
              } else {
                setSelectedTopicId(null)
              }
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>
      </div>

      {/* Mode Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {CREATION_MODES.map((m) => {
          const Icon = MODE_ICON[m.id] || Sparkles
          const active = mode === m.id
          return (
            <button
              key={m.id}
              type="button"
              disabled={isGenerating}
              onClick={() => handleModeChange(m.id)}
              className={cn(
                'relative flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all duration-150',
                active
                  ? 'border-violet-500/60 bg-violet-500/10 shadow-sm shadow-violet-950/20'
                  : 'border-border-subtle bg-surface hover:border-border-default hover:bg-surface-hover/50',
                'disabled:opacity-60'
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <div
                  className={cn(
                    'h-8 w-8 rounded-lg flex items-center justify-center',
                    active ? 'brand-gradient-bg text-white' : 'bg-surface-inset text-fg-muted'
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-1.5">
                  {m.badge && <Badge variant="brand">{m.badge}</Badge>}
                  {active && (
                    <span className="h-5 w-5 rounded-full bg-violet-500/20 text-violet-400 flex items-center justify-center">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
              </div>
              <div>
                <p className="text-sm font-semibold text-fg-primary">{m.title}</p>
                <p className="text-[11px] text-fg-muted mt-0.5 leading-snug">
                  {m.subtitle}
                </p>
              </div>
            </button>
          )
        })}
      </div>

      {submitError && (
        <ErrorBanner
          title="Could not complete generation"
          message={submitError}
          onRetry={handleSubmit(onSubmit)}
        />
      )}

      {!loadingNiches && !hasProfileNiches && (
        <div className="rounded-xl border border-violet-500/25 bg-violet-500/8 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-fg-secondary">
            <Tag className="h-4 w-4 text-violet-400 shrink-0 mt-0.5" />
            <span>
              Add your niches and generate a unique topic bank in{' '}
              <strong className="text-fg-primary">Profile &amp; Settings</strong>{' '}
              to enable automatic unused topic selection.
            </span>
          </div>
          <Button variant="secondary" size="xs" onClick={() => navigate('/settings')}>
            Manage Niches →
          </Button>
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start"
        noValidate
      >
        {/* Left: Form Workspace */}
        <div className="xl:col-span-8 space-y-5">
          {/* Card 1: Niche & Smart Topic Selection */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>1. Niche &amp; Smart Topic Selection</CardTitle>
                <CardDescription>
                  Select a saved niche to auto-pick an unused topic, switch from the list, or enter a custom topic manually.
                </CardDescription>
              </div>
              <Badge variant="neutral">
                {mode === 'both' ? 'Shared Topic' : mode === 'reel' ? 'Reel Prompt' : 'Carousel'}
              </Badge>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="niche" required>
                    Niche
                  </Label>
                  {hasProfileNiches ? (
                    <Select
                      id="niche"
                      disabled={isGenerating}
                      value={selectedNicheId ?? ''}
                      onChange={(e) => handleProfileNicheChange(e.target.value)}
                    >
                      {profileNiches.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name} ({n.unused_topics} unused)
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Select
                      id="niche"
                      disabled={isGenerating}
                      error={errors.niche}
                      {...register('niche')}
                    >
                      {NICHE_OPTIONS.map((niche) => (
                        <option key={niche} value={niche}>
                          {niche}
                        </option>
                      ))}
                    </Select>
                  )}
                  {errors.niche && (
                    <p className="text-[11px] text-rose-400 mt-1">
                      {errors.niche.message}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="audience" required>
                    Target Audience
                  </Label>
                  <Input
                    id="audience"
                    leftIcon={Users}
                    placeholder="e.g., Beginner Python developers learning APIs"
                    disabled={isGenerating}
                    error={errors.audience}
                    {...register('audience')}
                  />
                  {errors.audience && (
                    <p className="text-[11px] text-rose-400 mt-1">
                      {errors.audience.message}
                    </p>
                  )}
                </div>
              </div>

              {hasProfileNiches && (
                <div className="rounded-xl bg-surface-inset border border-border-subtle p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-fg-secondary">
                      <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                      {loadingTopics
                        ? 'Loading unused topics...'
                        : `${unusedTopics.length} unused ${
                            unusedTopics.length === 1 ? 'topic' : 'topics'
                          } available`}
                    </span>

                    {unusedTopics.length > 1 && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="xs"
                        disabled={isGenerating}
                        onClick={handlePickAnotherTopic}
                      >
                        <Shuffle className="h-3 w-3" />
                        Generate Another Topic
                      </Button>
                    )}
                  </div>

                  {!loadingTopics && unusedTopics.length === 0 ? (
                    <div className="rounded-lg bg-amber-500/8 border border-amber-500/20 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2 text-xs text-amber-300">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>
                          No unused topics available. Generate more topics from your Profile.
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          variant="secondary"
                          size="xs"
                          loading={generatingBatch}
                          onClick={handleQuickGenerateTopics}
                        >
                          <Sparkles className="h-3 w-3" />
                          +20 Topics
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => navigate('/settings')}
                        >
                          Open Profile
                        </Button>
                      </div>
                    </div>
                  ) : (
                    unusedTopics.length > 0 && (
                      <div>
                        <Label htmlFor="unused-topic-select">
                          Choose from unused topics
                        </Label>
                        <Select
                          id="unused-topic-select"
                          value={selectedTopicId ?? ''}
                          disabled={isGenerating || loadingTopics}
                          onChange={(e) => handleTopicDropdownChange(e.target.value)}
                        >
                          <option value="">— Enter a custom topic below —</option>
                          {unusedTopics.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.title}
                            </option>
                          ))}
                        </Select>
                      </div>
                    )
                  )}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <Label htmlFor="topic" className="mb-0" required={mode === 'reel'}>
                    Selected / Custom Topic
                  </Label>
                  {selectedTopicId ? (
                    <Badge variant="success">From topic bank (#{selectedTopicId})</Badge>
                  ) : selectedTopic ? (
                    <Badge variant="neutral">Custom topic</Badge>
                  ) : null}
                </div>

                <Input
                  id="topic"
                  placeholder={
                    mode === 'reel'
                      ? 'e.g., Python decorators explained with a real example'
                      : 'Enter a custom topic or select an unused topic above'
                  }
                  disabled={isGenerating}
                  error={errors.topic}
                  {...topicRegister}
                  onChange={(e) => {
                    topicRegister.onChange(e)
                    const val = e.target.value
                    const matching = unusedTopics.find(
                      (t) => t.title.toLowerCase() === val.trim().toLowerCase()
                    )
                    setSelectedTopicId(matching ? matching.id : null)
                  }}
                />
                {errors.topic && (
                  <p className="text-[11px] text-rose-400 mt-1">
                    {errors.topic.message}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Carousel Settings (Carousel & Generate Both) */}
          {needsCarousel && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>2. Carousel Structure &amp; Voice</CardTitle>
                  <CardDescription>
                    Configure slide count, carousel writing language, and brand tone.
                  </CardDescription>
                </div>
                <GalleryHorizontalEnd className="h-4 w-4 text-fg-subtle" />
              </CardHeader>

              <CardContent className="space-y-5">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label htmlFor="slide_count" className="mb-0" required>
                      Number of Slides
                    </Label>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-violet-500/12 border border-violet-500/25 text-xs font-semibold text-violet-400 tabular-nums">
                      <Layers className="h-3 w-3" />
                      {selectedSlideCount} slides
                    </span>
                  </div>

                  <input
                    id="slide_count"
                    type="range"
                    min={3}
                    max={10}
                    step={1}
                    disabled={isGenerating}
                    className="w-full accent-violet-500 cursor-pointer"
                    {...register('slide_count', { valueAsNumber: true })}
                  />
                  <div className="flex justify-between text-[10px] text-fg-subtle mt-1 tabular-nums">
                    <span>3 (Short)</span>
                    <span>6 (Optimal)</span>
                    <span>10 (Deep Dive)</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="language" required>
                      Carousel Language
                    </Label>
                    <Select
                      id="language"
                      disabled={isGenerating}
                      error={errors.language}
                      {...register('language')}
                    >
                      {LANGUAGE_OPTIONS.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="tone" required>
                      Tone
                    </Label>
                    <Select
                      id="tone"
                      disabled={isGenerating}
                      error={errors.tone}
                      {...register('tone')}
                    >
                      {TONE_OPTIONS.map((tone) => (
                        <option key={tone} value={tone}>
                          {tone}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Card 3: AI Reel Prompt Settings (Reel & Generate Both) */}
          {needsReel && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>
                    {needsCarousel ? '3.' : '2.'} AI Reel Prompt Settings
                  </CardTitle>
                  <CardDescription>
                    Generates a detailed text prompt you can copy into any external AI video tool (no video rendering inside this app).
                  </CardDescription>
                </div>
                <Clapperboard className="h-4 w-4 text-violet-400" />
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="reel-duration">Duration</Label>
                    <Select
                      id="reel-duration"
                      value={reelDuration}
                      disabled={isGenerating}
                      onChange={(e) => setReelDuration(Number(e.target.value))}
                    >
                      {REEL_DURATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label} — {opt.hint}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="reel-style">Visual Style</Label>
                    <Select
                      id="reel-style"
                      value={reelVisualStyle}
                      disabled={isGenerating}
                      onChange={(e) => setReelVisualStyle(e.target.value)}
                    >
                      {REEL_STYLE_OPTIONS.map((style) => (
                        <option key={style} value={style}>
                          {style}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="reel-language">Reel Voiceover / Text Language</Label>
                    <Select
                      id="reel-language"
                      value={reelLanguage}
                      disabled={isGenerating}
                      onChange={(e) => setReelLanguage(e.target.value)}
                    >
                      {REEL_LANGUAGE_OPTIONS.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="reel-aspect">Aspect Ratio</Label>
                    <Select
                      id="reel-aspect"
                      value={reelAspectRatio}
                      disabled={isGenerating}
                      onChange={(e) => setReelAspectRatio(e.target.value)}
                    >
                      {REEL_ASPECT_RATIO_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label} — {opt.hint}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                {!needsCarousel && (
                  <div>
                    <Label htmlFor="tone-standalone">Tone</Label>
                    <Select
                      id="tone-standalone"
                      disabled={isGenerating}
                      {...register('tone')}
                    >
                      {TONE_OPTIONS.map((tone) => (
                        <option key={tone} value={tone}>
                          {tone}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* AI Provider Card */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  {mode === 'both' ? '4.' : '3.'} AI Provider
                </CardTitle>
                <CardDescription>
                  Reuses your backend OpenAI / Gemini setup. API keys stay strictly on FastAPI.
                </CardDescription>
              </div>
              <Cpu className="h-4 w-4 text-fg-subtle" />
            </CardHeader>

            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PROVIDER_CARDS.map((card) => {
                  const active = selectedProvider === card.id
                  return (
                    <button
                      key={card.id}
                      type="button"
                      disabled={isGenerating}
                      onClick={() =>
                        setValue('provider', card.id, { shouldValidate: true })
                      }
                      className={cn(
                        'relative flex items-start gap-3 p-4 rounded-xl border text-left transition-all duration-150',
                        active
                          ? card.accentClass
                          : 'border-border-subtle bg-surface-inset/50 hover:border-border-default',
                        'disabled:opacity-60'
                      )}
                    >
                      <span
                        className={cn(
                          'mt-1 h-2.5 w-2.5 rounded-full shrink-0',
                          card.dotClass
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-fg-primary">
                            {card.name}
                          </span>
                          <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-surface-elevated border border-border-subtle text-fg-muted">
                            {card.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-fg-muted mt-1 leading-snug">
                          {card.subtitle}
                        </p>
                      </div>
                      {active && (
                        <div className="h-5 w-5 rounded-full bg-fg-primary/10 flex items-center justify-center shrink-0">
                          <Check className="h-3 w-3 text-fg-primary" />
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Sticky Summary & Generate Panel */}
        <div className="xl:col-span-4 space-y-4 xl:sticky xl:top-22">
          {isGenerating ? (
            <GenerationProgress
              mode={mode}
              provider={selectedProvider}
              slideCount={selectedSlideCount}
              duration={reelDuration}
              topic={selectedTopic}
            />
          ) : (
            <Card className="p-5 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-fg-primary">
                  Generation Brief
                </h3>
                <p className="text-xs text-fg-muted mt-0.5">
                  Review your settings before sending to FastAPI.
                </p>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-subtle">
                  <span className="text-fg-subtle">Mode</span>
                  <Badge variant="brand">
                    {mode === 'both'
                      ? 'Generate Both'
                      : mode === 'reel'
                        ? 'AI Reel Prompt'
                        : 'Carousel'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-subtle">
                  <span className="text-fg-subtle">Niche</span>
                  <span className="font-medium text-fg-primary truncate">
                    {selectedNiche}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-3 py-1.5 border-b border-border-subtle">
                  <span className="text-fg-subtle shrink-0">Topic</span>
                  <span className="font-medium text-fg-primary text-right line-clamp-2">
                    {selectedTopic || (mode === 'reel' ? 'Required for Reel Prompt' : 'AI chooses best topic')}
                  </span>
                </div>
                {needsCarousel && (
                  <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-subtle">
                    <span className="text-fg-subtle inline-flex items-center gap-1.5">
                      <Layers className="h-3 w-3" /> Carousel
                    </span>
                    <span className="font-medium text-fg-primary tabular-nums">
                      {selectedSlideCount} slides · {watchedValues.language}
                    </span>
                  </div>
                )}
                {needsReel && (
                  <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-subtle">
                    <span className="text-fg-subtle inline-flex items-center gap-1.5">
                      <Clapperboard className="h-3 w-3" /> Reel Prompt
                    </span>
                    <span className="font-medium text-fg-primary text-right">
                      {reelDuration}s · {reelAspectRatio} · {reelVisualStyle}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-subtle">
                  <span className="text-fg-subtle inline-flex items-center gap-1.5">
                    <MessageSquareText className="h-3 w-3" /> Tone
                  </span>
                  <span className="font-medium text-fg-primary text-right truncate max-w-[180px]">
                    {watchedValues.tone}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-subtle">
                  <span className="text-fg-subtle inline-flex items-center gap-1.5">
                    <Globe className="h-3 w-3" /> Reel Lang
                  </span>
                  <span className="font-medium text-fg-primary">
                    {needsReel ? reelLanguage : watchedValues.language}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-1.5">
                  <span className="text-fg-subtle inline-flex items-center gap-1.5">
                    <Cpu className="h-3 w-3" /> Provider
                  </span>
                  <Badge variant={selectedProvider === 'openai' ? 'success' : 'brand'}>
                    {selectedProvider === 'openai' ? 'OpenAI' : 'Gemini'}
                  </Badge>
                </div>
              </div>

              <div className="rounded-xl bg-surface-inset border border-border-subtle p-3.5 text-[11px] text-fg-muted leading-relaxed">
                {mode === 'both' ? (
                  <>
                    If the carousel saves successfully but the Reel Prompt fails, your carousel is{' '}
                    <strong className="text-fg-secondary">never lost</strong> — you can retry only the missing Reel Prompt.
                  </>
                ) : selectedTopicId ? (
                  <>
                    Topic <code className="font-mono text-emerald-400">#{selectedTopicId}</code>{' '}
                    is marked <code className="font-mono">used</code> only after generation and PostgreSQL save succeed.
                  </>
                ) : (
                  <>
                    Outputs are saved to PostgreSQL so you can edit, copy, regenerate, and organize anytime.
                  </>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={isGenerating}
                className="w-full"
              >
                <Sparkles className="h-4 w-4" />
                {submitLabel}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Card>
          )}
        </div>
      </form>

      {/* Inline Editable Standalone Reel Prompt Result */}
      {mode === 'reel' && standalonePrompt && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-fg-primary">
              Generated AI Reel Prompt
            </h3>
            <Button
              variant="secondary"
              size="xs"
              onClick={() => navigate('/reel-prompts')}
            >
              View All Saved Prompts →
            </Button>
          </div>
          <ReelPromptCard
            reelPrompt={standalonePrompt}
            onUpdated={(updated) => setStandalonePrompt(updated)}
            onRegenerated={(created) => setStandalonePrompt(created)}
            onDeleted={() => setStandalonePrompt(null)}
          />
        </div>
      )}

      <PromptPackModal
        key={`${selectedNiche}-${selectedTopic}-${selectedSlideCount}`}
        open={showImportModal}
        onClose={() => setShowImportModal(false)}
        initialTab="content"
        brief={watchedValues}
      />
    </div>
  )
}
