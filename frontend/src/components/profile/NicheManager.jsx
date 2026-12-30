import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  Pencil,
  Trash2,
  Sparkles,
  Tag,
  Check,
  X,
  RefreshCw,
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
  Textarea,
  Label,
  Select,
  Modal,
  Skeleton,
  EmptyState,
  Tabs,
} from '@/components/ui'
import { nicheService } from '@/services/nicheService'
import { toast } from '@/store/useToastStore'
import { cn } from '@/utils/cn'

const TOPIC_COUNTS = [10, 20, 30, 50]

export function NicheManager() {
  const navigate = useNavigate()

  const [niches, setNiches] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState(null)

  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [autoGenOnCreate, setAutoGenOnCreate] = useState(true)
  const [batchCount, setBatchCount] = useState(20)
  const [provider, setProvider] = useState('gemini')
  const [creating, setCreating] = useState(false)

  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  const [topics, setTopics] = useState([])
  const [loadingTopics, setLoadingTopics] = useState(false)
  const [topicFilter, setTopicFilter] = useState('all')
  const [generating, setGenerating] = useState(false)
  const [replaceUnused, setReplaceUnused] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const refreshNiches = async (preferId = null) => {
    try {
      const list = await nicheService.getNiches()
      const arr = Array.isArray(list) ? list : []
      setNiches(arr)
      if (preferId !== null) {
        setSelectedId(preferId)
      } else if (arr.length > 0 && !arr.some((n) => n.id === selectedId)) {
        setSelectedId(arr[0].id)
      } else if (arr.length === 0) {
        setSelectedId(null)
      }
    } catch (err) {
      toast.error('Could not load niches', err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    nicheService
      .getNiches()
      .then((list) => {
        if (!active) return
        const arr = Array.isArray(list) ? list : []
        setNiches(arr)
        if (arr.length > 0) setSelectedId(arr[0].id)
      })
      .catch((err) => {
        if (!active) return
        toast.error('Could not load niches', err.message)
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!selectedId) return
    let active = true
    nicheService
      .getTopics(selectedId, topicFilter === 'all' ? null : topicFilter)
      .then((list) => {
        if (!active) return
        setTopics(Array.isArray(list) ? list : [])
      })
      .catch((err) => {
        if (!active) return
        toast.error('Could not load topics', err.message)
      })
      .finally(() => {
        if (!active) return
        setLoadingTopics(false)
      })
    return () => {
      active = false
    }
  }, [selectedId, topicFilter])

  const selectedNiche = niches.find((n) => n.id === selectedId) || null

  const handleAddNiche = async (e) => {
    e.preventDefault()
    const clean = newName.trim()
    if (clean.length < 2) {
      toast.warning('Enter a niche name', 'At least 2 characters required.')
      return
    }

    setCreating(true)
    try {
      const created = await nicheService.createNiche({
        name: clean,
        description: newDesc.trim() || null,
      })
      setNewName('')
      setNewDesc('')
      toast.success('Niche added', `"${created.name}" saved to your Profile.`)

      if (autoGenOnCreate) {
        setGenerating(true)
        try {
          const gen = await nicheService.generateTopics(created.id, {
            count: batchCount,
            provider,
            replace_unused: false,
          })
          toast.success(
            'Topics generated!',
            `Added ${gen.created_count} unique topics for "${created.name}".`
          )
        } catch (genErr) {
          toast.warning(
            'Niche saved, topics pending',
            genErr.message || 'You can generate topics anytime below.'
          )
        } finally {
          setGenerating(false)
        }
      }

      await refreshNiches(created.id)
      setLoadingTopics(true)
      const tList = await nicheService.getTopics(created.id)
      setTopics(Array.isArray(tList) ? tList : [])
      setLoadingTopics(false)
    } catch (err) {
      toast.error('Could not add niche', err.message)
    } finally {
      setCreating(false)
    }
  }

  const startEdit = (niche) => {
    setEditingId(niche.id)
    setEditName(niche.name)
    setEditDesc(niche.description || '')
  }

  const handleSaveEdit = async () => {
    if (!editingId || editName.trim().length < 2) return
    setSavingEdit(true)
    try {
      await nicheService.updateNiche(editingId, {
        name: editName.trim(),
        description: editDesc.trim() || null,
      })
      setEditingId(null)
      await refreshNiches(editingId)
      toast.success('Niche updated', 'You can regenerate topics for this niche anytime.')
    } catch (err) {
      toast.error('Update failed', err.message)
    } finally {
      setSavingEdit(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await nicheService.deleteNiche(deleteTarget.id)
      toast.success('Niche deleted', `Removed "${deleteTarget.name}" and its topics.`)
      const remaining = niches.filter((n) => n.id !== deleteTarget.id)
      setNiches(remaining)
      if (selectedId === deleteTarget.id) {
        setSelectedId(remaining[0]?.id ?? null)
        setTopics([])
      }
    } catch (err) {
      toast.error('Delete failed', err.message)
    } finally {
      setDeleting(false)
      setDeleteTarget(null)
    }
  }

  const handleGenerateTopics = async () => {
    if (!selectedNiche) return
    setGenerating(true)
    try {
      const result = await nicheService.generateTopics(selectedNiche.id, {
        count: batchCount,
        provider,
        replace_unused: replaceUnused,
      })
      toast.success(
        `Generated ${result.created_count} unique topics`,
        result.skipped_duplicates > 0
          ? `Skipped ${result.skipped_duplicates} duplicate(s).`
          : `Saved under "${selectedNiche.name}".`
      )
      setReplaceUnused(false)
      await refreshNiches(selectedNiche.id)
      const list = await nicheService.getTopics(
        selectedNiche.id,
        topicFilter === 'all' ? null : topicFilter
      )
      setTopics(Array.isArray(list) ? list : [])
    } catch (err) {
      toast.error('Topic generation failed', err.message)
    } finally {
      setGenerating(false)
    }
  }

  const handleDeleteTopic = async (topic) => {
    if (!selectedNiche) return
    try {
      await nicheService.deleteTopic(selectedNiche.id, topic.id)
      setTopics((prev) => prev.filter((t) => t.id !== topic.id))
      await refreshNiches(selectedNiche.id)
    } catch (err) {
      toast.error('Could not delete topic', err.message)
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-violet-500/12 text-violet-400 flex items-center justify-center">
            <Tag className="h-4 w-4" />
          </div>
          <div>
            <CardTitle>Niche &amp; Smart Topic Management</CardTitle>
            <CardDescription>
              Save your niches and generate unique, non-repeating carousel topic batches stored in PostgreSQL.
            </CardDescription>
          </div>
        </div>
        <Badge variant="neutral" className="tabular-nums">
          {niches.length} {niches.length === 1 ? 'niche' : 'niches'}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Add Niche Form */}
        <form
          onSubmit={handleAddNiche}
          className="rounded-xl bg-surface-inset border border-border-subtle p-4 space-y-3"
        >
          <p className="text-xs font-semibold text-fg-primary">Add New Niche</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="niche-name" required>
                Niche Name
              </Label>
              <Input
                id="niche-name"
                value={newName}
                disabled={creating || generating}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Python, AI, Data Engineering, Finance"
              />
            </div>
            <div>
              <Label htmlFor="niche-desc">Description (optional)</Label>
              <Input
                id="niche-desc"
                value={newDesc}
                disabled={creating || generating}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Focus area, target level, or style"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-fg-secondary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoGenOnCreate}
                onChange={(e) => setAutoGenOnCreate(e.target.checked)}
                className="accent-violet-500 rounded"
              />
              Generate initial topic batch ({batchCount} topics) on add
            </label>

            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={creating}
              disabled={generating}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Niche
            </Button>
          </div>
        </form>

        {/* Niches List + Selected Niche Topics */}
        {loading ? (
          <Skeleton className="h-36 w-full rounded-xl" />
        ) : niches.length === 0 ? (
          <EmptyState
            icon={Tag}
            title="No niches added yet"
            description="Add your first niche above (like Python, AI, or Finance) and generate a batch of unique topics."
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left: Niche List */}
            <div className="lg:col-span-5 space-y-2">
              {niches.map((niche) => {
                const active = niche.id === selectedId
                const isEditing = editingId === niche.id

                return (
                  <div
                    key={niche.id}
                    className={cn(
                      'rounded-xl border p-3 transition-all',
                      active
                        ? 'border-violet-500/50 bg-violet-500/8'
                        : 'border-border-subtle bg-surface-inset/40 hover:border-border-default'
                    )}
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <Input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Niche name"
                          className="h-8 text-xs"
                        />
                        <Textarea
                          rows={2}
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          placeholder="Description (optional)"
                          className="text-xs"
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() => setEditingId(null)}
                          >
                            <X className="h-3 w-3" />
                            Cancel
                          </Button>
                          <Button
                            size="xs"
                            variant="primary"
                            loading={savingEdit}
                            onClick={handleSaveEdit}
                          >
                            <Check className="h-3 w-3" />
                            Save
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (niche.id !== selectedId) {
                              setLoadingTopics(true)
                              setSelectedId(niche.id)
                            }
                          }}
                          className="flex-1 min-w-0 text-left"
                        >
                          <p className="text-xs font-semibold text-fg-primary truncate">
                            {niche.name}
                          </p>
                          {niche.description && (
                            <p className="text-[11px] text-fg-subtle line-clamp-1 mt-0.5">
                              {niche.description}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            <Badge variant="success" className="tabular-nums">
                              {niche.unused_topics} unused
                            </Badge>
                            <Badge variant="neutral" className="tabular-nums">
                              {niche.used_topics} used
                            </Badge>
                          </div>
                        </button>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title="Edit niche"
                            onClick={() => startEdit(niche)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            title="Delete niche"
                            className="text-rose-400 hover:bg-rose-500/10"
                            onClick={() => setDeleteTarget(niche)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Right: Selected Niche Topic Generator & List */}
            {selectedNiche && (
              <div className="lg:col-span-7 rounded-xl border border-border-subtle bg-surface-inset/40 p-4 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-border-subtle">
                  <div>
                    <h4 className="text-sm font-semibold text-fg-primary">
                      {selectedNiche.name} — Topics
                    </h4>
                    <p className="text-[11px] text-fg-subtle">
                      {selectedNiche.unused_topics} unused · {selectedNiche.used_topics} used · {selectedNiche.total_topics} total
                    </p>
                  </div>
                  <Tabs
                    size="xs"
                    value={topicFilter}
                    onChange={(val) => {
                      setLoadingTopics(true)
                      setTopicFilter(val)
                    }}
                    tabs={[
                      { value: 'all', label: 'All' },
                      { value: 'unused', label: 'Unused' },
                      { value: 'used', label: 'Used' },
                    ]}
                  />
                </div>

                {/* Generate Topics Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-3">
                    <Label htmlFor="topic-count">Batch Size</Label>
                    <Select
                      id="topic-count"
                      value={batchCount}
                      disabled={generating}
                      onChange={(e) => setBatchCount(Number(e.target.value))}
                      className="h-8 text-xs"
                    >
                      {TOPIC_COUNTS.map((c) => (
                        <option key={c} value={c}>
                          {c} topics
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="sm:col-span-4">
                    <Label htmlFor="topic-provider">AI Provider</Label>
                    <Select
                      id="topic-provider"
                      value={provider}
                      disabled={generating}
                      onChange={(e) => setProvider(e.target.value)}
                      className="h-8 text-xs"
                    >
                      <option value="gemini">Gemini</option>
                      <option value="openai">OpenAI</option>
                    </Select>
                  </div>
                  <div className="sm:col-span-5">
                    <Button
                      variant="primary"
                      size="sm"
                      loading={generating}
                      onClick={handleGenerateTopics}
                      className="w-full h-8"
                    >
                      {replaceUnused ? (
                        <RefreshCw className="h-3.5 w-3.5" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      Generate Topics
                    </Button>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-[11px] text-fg-muted cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={replaceUnused}
                    onChange={(e) => setReplaceUnused(e.target.checked)}
                    className="accent-violet-500 rounded"
                  />
                  Replace existing unused topics on regenerate (used topics stay safe)
                </label>

                {/* Saved Topics List */}
                <div className="max-h-72 overflow-y-auto divide-y divide-border-subtle rounded-lg border border-border-subtle bg-surface">
                  {loadingTopics ? (
                    <div className="p-4 space-y-2">
                      <Skeleton className="h-6 w-full" />
                      <Skeleton className="h-6 w-4/5" />
                    </div>
                  ) : topics.length === 0 ? (
                    <p className="text-xs text-fg-subtle py-6 text-center px-4">
                      No {topicFilter === 'all' ? '' : topicFilter} topics yet. Click{' '}
                      <strong>Generate Topics</strong> above.
                    </p>
                  ) : (
                    topics.map((topic) => (
                      <div
                        key={topic.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-surface-hover/50"
                      >
                        <span
                          className={cn(
                            'flex-1 min-w-0 truncate',
                            topic.status === 'used'
                              ? 'text-fg-subtle line-through'
                              : 'text-fg-primary'
                          )}
                        >
                          {topic.title}
                        </span>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {topic.status === 'used' && topic.generated_post_id ? (
                            <button
                              type="button"
                              onClick={() =>
                                navigate(`/studio/${topic.generated_post_id}?step=write`)
                              }
                              className="text-[10px] font-mono text-violet-400 hover:underline"
                            >
                              Post #{topic.generated_post_id}
                            </button>
                          ) : null}
                          <Badge
                            variant={topic.status === 'used' ? 'neutral' : 'success'}
                          >
                            {topic.status}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => handleDeleteTopic(topic)}
                            title="Delete topic"
                            className="text-fg-subtle hover:text-rose-400 p-0.5"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>

      {/* Delete Niche Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={deleting ? undefined : () => setDeleteTarget(null)}
        title="Delete Niche?"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}" and its ${deleteTarget.total_topics} saved topic(s)? Existing generated posts remain intact.`
            : ''
        }
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deleting}
              onClick={handleConfirmDelete}
            >
              Delete Niche
            </Button>
          </>
        }
      >
        <p className="text-xs text-fg-muted">This action cannot be undone.</p>
      </Modal>
    </Card>
  )
}
