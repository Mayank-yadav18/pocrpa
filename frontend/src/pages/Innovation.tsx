import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ExternalLink, Lightbulb, Paperclip, Plus, Trash2 } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { IDEA_STATUS_LABEL, type Idea, type IdeaStats, type IdeaStatus } from '@/types'
import { Badge, Dialog, PageHeader, Spinner } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Alert, Field, Input, Textarea } from '@/components/ui/form'

const TONE: Record<IdeaStatus, 'neutral' | 'primary' | 'success' | 'warning' | 'danger'> = {
  SUBMITTED: 'neutral', UNDER_REVIEW: 'warning', APPROVED: 'primary', IMPLEMENTED: 'success', REJECTED: 'danger',
}
const money = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`
const NEXT: Record<IdeaStatus, IdeaStatus[]> = { SUBMITTED: ['UNDER_REVIEW', 'REJECTED'], UNDER_REVIEW: ['APPROVED', 'REJECTED'], APPROVED: ['IMPLEMENTED', 'REJECTED'], IMPLEMENTED: [], REJECTED: ['UNDER_REVIEW'] }
type Filter = 'ALL' | 'MINE' | IdeaStatus

export default function Innovation() {
  const [ideas, setIdeas] = useState<Idea[] | null>(null)
  const [stats, setStats] = useState<IdeaStats | null>(null)
  const [filter, setFilter] = useState<Filter>('ALL')
  const [open, setOpen] = useState<number | null>(null)
  const [editing, setEditing] = useState<Idea | 'new' | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    api.get<Idea[]>('/api/ideas').then(setIdeas).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load ideas'))
    api.get<IdeaStats>('/api/ideas/stats').then(setStats).catch(() => undefined)
  }, [])
  useEffect(() => { load() }, [load])
  const { user } = useAuth()

  const count = (s: IdeaStatus) => stats?.byStatus.find((x) => x.status === s)?.count ?? 0
  const shown = (ideas ?? []).filter((i) => filter === 'ALL' ? true : filter === 'MINE' ? i.submittedBy === user?.id : i.status === filter)
  const filters: [Filter, string][] = [['ALL', 'All'], ['MINE', 'My ideas'], ['SUBMITTED', 'Submitted'], ['UNDER_REVIEW', 'Under review'], ['APPROVED', 'Approved'], ['IMPLEMENTED', 'Implemented'], ['REJECTED', 'Rejected']]

  return (
    <>
      <PageHeader title="Innovation bank" description="Share ideas that save time or money and follow them through to delivery." actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" />Submit idea</Button>} />
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Ideas submitted" value={String(stats?.total ?? '–')} bar="bg-primary" />
        <Stat label="In review" value={String(count('UNDER_REVIEW') + count('SUBMITTED'))} bar="bg-warning" />
        <Stat label="Approved savings (yearly)" value={stats ? money(stats.savingsApproved) : '–'} bar="bg-info" />
        <Stat label="Implemented savings (yearly)" value={stats ? money(stats.savingsImplemented) : '–'} bar="bg-success" />
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {filters.map(([k, label]) => (
          <button key={k} onClick={() => setFilter(k)} className={cn('rounded-full border px-3 py-1 text-xs font-medium transition-colors', filter === k ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted')}>{label}</button>
        ))}
      </div>

      {!ideas ? <Spinner /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((i) => (
            <Card key={i.id} className="cursor-pointer transition-shadow hover:shadow-pop" onClick={() => setOpen(i.id)}>
              <CardContent className="p-5">
                <div className="mb-2 flex items-center justify-between gap-2"><Badge tone={TONE[i.status]}>{IDEA_STATUS_LABEL[i.status]}</Badge>
                  <span className="text-xs font-semibold text-success">{money(i.estimatedSavings)}/yr</span></div>
                <h3 className="font-semibold leading-snug">{i.title}</h3>
                <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{i.problem}</p>
                <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{i.submittedByName}{i.technology ? ` · ${i.technology}` : ''}</span>
                  {i.attachments.length > 0 && <span className="flex items-center gap-1"><Paperclip className="h-3 w-3" />{i.attachments.length}</span>}
                </div>
              </CardContent>
            </Card>
          ))}
          {shown.length === 0 && <div className="col-span-full py-14 text-center text-sm text-muted-foreground"><Lightbulb className="mx-auto mb-2 h-8 w-8 opacity-40" />No ideas here yet.</div>}
        </div>
      )}

      <DetailDialog id={open} onClose={() => setOpen(null)} onChanged={load} onEdit={(i) => { setOpen(null); setEditing(i) }} />
      <IdeaForm state={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />
    </>
  )
}

function Stat({ label, value, bar }: { label: string; value: string; bar: string }) {
  return <Card className="relative overflow-hidden"><span className={`absolute inset-y-3 left-0 w-1 rounded-r ${bar}`} /><CardContent className="p-4"><div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div><div className="text-2xl font-semibold tabular-nums">{value}</div></CardContent></Card>
}

// ---------------- detail + review ----------------
function DetailDialog({ id, onClose, onChanged, onEdit }: { id: number | null; onClose: () => void; onChanged: () => void; onEdit: (i: Idea) => void }) {
  const { user, hasRole } = useAuth()
  const [idea, setIdea] = useState<Idea | null>(null)
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const reviewer = hasRole('ADMIN', 'DIRECTOR', 'MANAGER')

  useEffect(() => {
    setIdea(null); setComment(''); setError('')
    if (id != null) api.get<Idea>(`/api/ideas/${id}`).then(setIdea).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not open'))
  }, [id])

  async function move(to: IdeaStatus) {
    if (!idea) return
    setBusy(true); setError('')
    try { setIdea(await api.post<Idea>(`/api/ideas/${idea.id}/status`, { status: to, comment })); setComment(''); onChanged() }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not change status') } finally { setBusy(false) }
  }
  async function open(a: { id: number }) {
    try { window.open(URL.createObjectURL(await api.blob(`/api/ideas/attachments/${a.id}`)), '_blank', 'noopener') } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not open') }
  }
  async function remove() {
    if (!idea || !window.confirm('Delete this idea?')) return
    try { await api.del(`/api/ideas/${idea.id}`); onChanged(); onClose() } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not delete') }
  }

  const mine = idea && user && idea.submittedBy === user.id
  return (
    <Dialog open={id != null} onClose={onClose} title={idea?.title ?? 'Idea'} wide>
      {error && <Alert>{error}</Alert>}
      {!idea && !error && <Spinner />}
      {idea && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2"><Badge tone={TONE[idea.status]}>{IDEA_STATUS_LABEL[idea.status]}</Badge>
            <span className="text-sm text-muted-foreground">by {idea.submittedByName}{idea.technology ? ` · ${idea.technology}` : ''}</span>
            <span className="ml-auto text-sm font-semibold text-success">{money(idea.estimatedSavings)} / year</span></div>
          <Section title="The problem">{idea.problem}</Section>
          <Section title="Proposed solution">{idea.solution}</Section>
          {idea.benefits && <Section title="Expected benefits">{idea.benefits}</Section>}
          {idea.attachments.length > 0 && (
            <div><div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Attachments</div>
              <div className="flex flex-wrap gap-2">{idea.attachments.map((a) => <Button key={a.id} size="sm" variant="outline" onClick={() => open(a)}><ExternalLink className="h-3.5 w-3.5" />{a.fileName}</Button>)}</div></div>
          )}
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">History</div>
            <ol className="space-y-2 border-l pl-4">
              {(idea.history ?? []).map((h, i) => (
                <li key={i} className="relative text-sm"><span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                  <span className="font-medium">{IDEA_STATUS_LABEL[h.toStatus as IdeaStatus] ?? h.toStatus}</span>
                  <span className="text-muted-foreground"> · {h.changedByName ?? 'System'} · {new Date(h.changedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  {h.comment && <div className="text-muted-foreground">{h.comment}</div>}</li>
              ))}
            </ol>
          </div>
          {reviewer && NEXT[idea.status].length > 0 && !mine && (
            <div className="space-y-2 rounded-md border bg-muted/40 p-3">
              <Field label="Reviewer note" hint="Required when rejecting"><Textarea className="min-h-[56px]" value={comment} maxLength={500} onChange={(e) => setComment(e.target.value)} /></Field>
              <div className="flex flex-wrap gap-2">{NEXT[idea.status].map((s) => <Button key={s} size="sm" variant={s === 'REJECTED' ? 'destructive' : 'default'} loading={busy} onClick={() => move(s)}>Move to {IDEA_STATUS_LABEL[s].toLowerCase()}</Button>)}</div>
            </div>
          )}
          {(mine && idea.status === 'SUBMITTED') || hasRole('ADMIN') ? (
            <div className="flex justify-end gap-2 border-t pt-3">
              {mine && idea.status === 'SUBMITTED' && <Button variant="outline" size="sm" onClick={() => onEdit(idea)}>Edit</Button>}
              <Button variant="ghost" size="sm" onClick={remove}><Trash2 className="h-4 w-4" />Delete</Button>
            </div>
          ) : null}
        </div>
      )}
    </Dialog>
  )
}

function Section({ title, children }: { title: string; children: string }) {
  return <div><div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</div><p className="whitespace-pre-line text-sm">{children}</p></div>
}

// ---------------- submit / edit ----------------
function IdeaForm({ state, onClose, onSaved }: { state: Idea | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const editing = state && state !== 'new' ? state : null
  const blank = { title: '', problem: '', solution: '', benefits: '', estimatedSavings: '0', technology: '' }
  const [f, setF] = useState(blank)
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!state) return
    setError(''); setFiles([])
    setF(editing ? { title: editing.title, problem: editing.problem, solution: editing.solution, benefits: editing.benefits ?? '', estimatedSavings: String(editing.estimatedSavings), technology: editing.technology ?? '' } : blank)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  async function submit(e: FormEvent) {
    e.preventDefault(); setError('')
    if (files.length > 5) return setError('You can attach at most 5 files')
    setBusy(true)
    try {
      const body = { ...f, estimatedSavings: Number(f.estimatedSavings) || 0 }
      const saved = editing ? await api.put<Idea>(`/api/ideas/${editing.id}`, body) : await api.post<Idea>('/api/ideas', body)
      for (const file of files) { const fd = new FormData(); fd.append('file', file); await api.upload(`/api/ideas/${saved.id}/attachments`, fd) }
      onSaved()
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not save') } finally { setBusy(false) }
  }
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  return (
    <Dialog open={!!state} onClose={onClose} title={editing ? 'Edit idea' : 'Submit an idea'} wide>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Field label="Title"><Input value={f.title} onChange={set('title')} maxLength={200} required /></Field>
        <Field label="What is the problem?"><Textarea value={f.problem} onChange={set('problem')} maxLength={2000} required /></Field>
        <Field label="What is your solution?"><Textarea value={f.solution} onChange={set('solution')} maxLength={2000} required /></Field>
        <Field label="Expected benefits" hint="Optional"><Textarea className="min-h-[64px]" value={f.benefits} onChange={set('benefits')} maxLength={2000} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Estimated yearly savings (₹)"><Input type="number" min={0} value={f.estimatedSavings} onChange={set('estimatedSavings')} /></Field>
          <Field label="Technology" hint="e.g. UiPath, Python"><Input value={f.technology} onChange={set('technology')} maxLength={200} /></Field>
        </div>
        <Field label="Attachments" hint="Up to 5 files: PDF, PNG, JPG or WEBP, 10 MB each. Optional.">
          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-3 text-sm text-muted-foreground hover:bg-muted">
            <Paperclip className="h-4 w-4" />{files.length ? files.map((x) => x.name).join(', ') : 'Choose files'}
            <input type="file" multiple className="hidden" accept="application/pdf,image/png,image/jpeg,image/webp" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
          </label>
        </Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>{editing ? 'Save changes' : 'Submit idea'}</Button></div>
      </form>
    </Dialog>
  )
}
