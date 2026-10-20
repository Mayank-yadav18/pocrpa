import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertTriangle, Siren, CalendarClock, ChevronLeft, ChevronRight, FolderKanban, Plus, Search, Trash2, Users as UsersIcon } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { todayISO } from '@/lib/dates'
import {
  HEALTH_LABEL, PRIORITY_LABEL, ROLE_LABEL, STAGES, STAGE_LABEL, STATUS_LABEL,
  type Project, type ProjectIssue, type ProjectHealth, type ProjectPriority, type ProjectStage, type ProjectStatus, type Resource, type User,
} from '@/types'
import { Avatar, Badge, Dialog, PageHeader, Spinner } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Alert, Field, Input, Select, Textarea } from '@/components/ui/form'
import ProjectDetailDialog from './projects/ProjectDetail'
import Executive from './projects/Executive'
import { CriticalityBadge, HEALTH_DOT, HEALTH_TEXT } from './projects/visuals'
import { dShort, overdue, PRIORITY_TONE, Progress } from './projects/shared'

const STAGE_TINT: Record<ProjectStage, string> = {
  INTAKE: 'border-t-slate-400', DESIGN: 'border-t-violet-500', BUILD: 'border-t-blue-500', UAT: 'border-t-amber-500', LIVE: 'border-t-emerald-500',
}


/** Capacity bands used on the allocation tab. */
function band(pct: number): { label: string; bar: string; text: string } {
  if (pct > 100) return { label: 'Over-allocated', bar: 'bg-red-500', text: 'text-red-600 dark:text-red-400' }
  if (pct >= 80) return { label: 'Fully booked', bar: 'bg-blue-600', text: 'text-blue-700 dark:text-blue-300' }
  if (pct >= 40) return { label: 'Partly booked', bar: 'bg-teal-500', text: 'text-teal-700 dark:text-teal-300' }
  return { label: 'Available', bar: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-300' }
}

function AvatarStack({ team, max = 4 }: { team: Project['team']; max?: number }) {
  if (team.length === 0) return <span className="text-xs text-muted-foreground">No one allocated</span>
  return (
    <div className="flex items-center">
      {team.slice(0, max).map((m, i) => (
        <span key={m.userId} className={cn('rounded-full ring-2 ring-card', i > 0 && '-ml-2')} title={`${m.fullName} · ${m.allocationPct}%`}><Avatar name={m.fullName} src={m.photoUrl} size={24} /></span>
      ))}
      {team.length > max && <span className="-ml-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-muted px-1 text-[10px] font-semibold ring-2 ring-card">+{team.length - max}</span>}
    </div>
  )
}

export default function Projects() {
  const { user: me } = useAuth()
  const leader = !!me && me.role !== 'INDIVIDUAL_CONTRIBUTOR'
  const [tab, setTab] = useState<'exec' | 'board' | 'people'>(me && (me.role === 'ADMIN' || me.role === 'DIRECTOR') ? 'exec' : 'board')
  const [issues, setIssues] = useState<ProjectIssue[]>([])
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [resources, setResources] = useState<Resource[] | null>(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [health, setHealth] = useState('')
  const [showClosed, setShowClosed] = useState(false)
  const [openId, setOpenId] = useState<number | null>(null)
  const [form, setForm] = useState<Project | 'new' | null>(null)

  const load = useCallback(async () => {
    try {
      const [p, r, i] = await Promise.all([api.get<Project[]>('/api/projects'), api.get<Resource[]>('/api/projects/resources'), api.get<ProjectIssue[]>('/api/projects/issues')])
      setProjects(p); setResources(r); setIssues(i)
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not load projects') }
  }, [])
  useEffect(() => { load() }, [load])

  const visible = useMemo(() => (projects ?? []).filter((p) =>
    (showClosed || p.status === 'ACTIVE' || p.status === 'ON_HOLD') &&
    (!health || p.health === health) &&
    (!q || `${p.name} ${p.code} ${p.client ?? ''} ${p.ownerName ?? ''}`.toLowerCase().includes(q.toLowerCase()))), [projects, q, health, showClosed])

  const stats = useMemo(() => {
    const active = (projects ?? []).filter((p) => p.status === 'ACTIVE')
    const people = resources ?? []
    const util = people.length ? Math.round(people.reduce((s, r) => s + Math.min(r.totalPct, 100), 0) / people.length) : 0
    return {
      active: active.length,
      green: active.filter((p) => p.health === 'GREEN').length,
      risk: active.filter((p) => p.health !== 'GREEN').length,
      over: people.filter((r) => r.totalPct > 100).length,
      util,
    }
  }, [projects, resources])

  async function move(p: Project, dir: -1 | 1) {
    const next = STAGES[STAGES.indexOf(p.stage) + dir]
    if (!next) return
    try { await api.put(`/api/projects/${p.id}/stage`, { stage: next }); load() }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not move the project') }
  }

  return (
    <>
      <PageHeader
        title="Projects"
        description="Delivery progress and who is allocated where."
        actions={leader && <Button onClick={() => setForm('new')}><Plus className="h-4 w-4" />New project</Button>}
      />
      {error && <Alert>{error}</Alert>}

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Active projects" value={stats.active} sub={`${stats.green} on track`} />
        <Kpi label="Need attention" value={stats.risk} sub="At risk or off track" tone={stats.risk ? 'warn' : undefined} />
        <Kpi label={leader ? 'Team utilisation' : 'My utilisation'} value={`${stats.util}%`} sub="Booked time today" />
        <Kpi label="Over-allocated" value={stats.over} sub={leader ? 'People above 100%' : 'You are above 100%'} tone={stats.over ? 'bad' : undefined} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border bg-card p-1" role="tablist">
          {([...(leader ? [['exec', 'Executive view', Siren] as const] : []), ['board', 'Delivery board', FolderKanban], ['people', 'Resource allocation', UsersIcon]] as const).map(([k, label, Icon]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={cn('inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors', tab === k ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </div>
        {tab === 'board' && (<>
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search project, client or owner" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select className="w-40" value={health} onChange={(e) => setHealth(e.target.value)} aria-label="Filter by health">
            <option value="">All health</option>
            {(Object.keys(HEALTH_LABEL) as ProjectHealth[]).map((h) => <option key={h} value={h}>{HEALTH_LABEL[h]}</option>)}
          </Select>
          <label className="flex items-center gap-2 text-sm text-muted-foreground"><input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />Show completed / cancelled</label>
        </>)}
      </div>

      {!projects || !resources ? <Spinner /> : tab === 'exec' ? (
        <Executive projects={projects} issues={issues} onOpen={setOpenId} />
      ) : tab === 'board' ? (
        <div className="grid gap-3 lg:grid-cols-5">
          {STAGES.map((st) => {
            const col = visible.filter((p) => p.stage === st)
            return (
              <div key={st} className={cn('rounded-xl border border-t-4 bg-muted/40 p-2.5', STAGE_TINT[st])}>
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-sm font-semibold">{STAGE_LABEL[st]}</span>
                  <span className="rounded-full bg-card px-2 py-0.5 text-xs font-medium text-muted-foreground">{col.length}</span>
                </div>
                <div className="space-y-2.5">
                  {col.map((p) => (
                    <div key={p.id} role="button" tabIndex={0} onClick={() => setOpenId(p.id)} onKeyDown={(e) => e.key === 'Enter' && setOpenId(p.id)}
                      className={cn('lift cursor-pointer rounded-lg border bg-card p-3 text-left shadow-sm', p.status !== 'ACTIVE' && 'opacity-70')}>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-muted-foreground">{p.code}</span>
                        <Badge tone={PRIORITY_TONE[p.priority]} className="px-2 py-0 text-[10px]">{PRIORITY_LABEL[p.priority]}</Badge>
                      </div>
                      <div className="text-sm font-semibold leading-snug">{p.name}</div>
                      {p.client && <div className="truncate text-xs text-muted-foreground">{p.client}</div>}
                      <div className="mt-2.5 flex items-center justify-between text-xs">
                        <span className={cn('inline-flex items-center gap-1.5 font-medium', HEALTH_TEXT[p.health])}><span className={cn('h-2 w-2 rounded-full', HEALTH_DOT[p.health])} />{HEALTH_LABEL[p.health]}</span>
                        <span className="text-muted-foreground">{p.progressPct}%</span>
                      </div>
                      <Progress pct={p.progressPct} className="mt-1" />
                      {(p.openBlockers > 0 || p.openChallenges > 0) && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                          {p.openBlockers > 0 && <span className="rounded bg-red-100 px-1.5 py-0.5 font-semibold text-red-800 dark:bg-red-950 dark:text-red-200">{p.openBlockers} blocker{p.openBlockers > 1 ? 's' : ''}</span>}
                          {p.openChallenges > 0 && <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-200">{p.openChallenges} challenge{p.openChallenges > 1 ? 's' : ''}</span>}
                          {p.topCriticality && <CriticalityBadge level={p.topCriticality} />}
                        </div>
                      )}
                      <div className="mt-2.5 flex items-center justify-between">
                        <AvatarStack team={p.team} />
                        <span className={cn('inline-flex items-center gap-1 text-[11px]', overdue(p) ? 'font-semibold text-red-600 dark:text-red-400' : 'text-muted-foreground')}>
                          <CalendarClock className="h-3 w-3" />{dShort(p.targetDate)}
                        </span>
                      </div>
                      {p.status !== 'ACTIVE' && <div className="mt-2 text-[11px] font-medium text-muted-foreground">{STATUS_LABEL[p.status]}</div>}
                      {p.canEdit && (
                        <div className="mt-2 flex justify-between border-t pt-1.5" onClick={(e) => e.stopPropagation()}>
                          <button className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30" disabled={st === STAGES[0]} onClick={() => move(p, -1)} aria-label="Move to previous stage" title="Move back"><ChevronLeft className="h-4 w-4" /></button>
                          <button className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30" disabled={st === STAGES[STAGES.length - 1]} onClick={() => move(p, 1)} aria-label="Move to next stage" title="Move forward"><ChevronRight className="h-4 w-4" /></button>
                        </div>
                      )}
                    </div>
                  ))}
                  {col.length === 0 && <div className="rounded-lg border border-dashed px-2 py-6 text-center text-xs text-muted-foreground">Nothing here</div>}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <AllocationView resources={resources} leader={leader} onOpen={setOpenId} />
      )}

      <ProjectDetailDialog id={openId} me={me} onClose={() => setOpenId(null)} onChanged={load} onEdit={(p) => { setOpenId(null); setForm(p) }} />
      <ProjectForm target={form} onClose={() => setForm(null)} onSaved={() => { setForm(null); load() }} onDeleted={() => { setForm(null); load() }} />
    </>
  )
}

function Kpi({ label, value, sub, tone }: { label: string; value: string | number; sub: string; tone?: 'warn' | 'bad' }) {
  return (
    <Card className="p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={cn('mt-1 text-2xl font-bold', tone === 'bad' && 'text-red-600 dark:text-red-400', tone === 'warn' && 'text-amber-600 dark:text-amber-400')}>{value}</div>
      <div className="text-xs text-muted-foreground">{sub}</div>
    </Card>
  )
}

// ---------------- resource allocation ----------------
function AllocationView({ resources, leader, onOpen }: { resources: Resource[]; leader: boolean; onOpen: (id: number) => void }) {
  const [sort, setSort] = useState<'free' | 'loaded' | 'name'>('free')
  const rows = useMemo(() => [...resources].sort((a, b) =>
    sort === 'name' ? a.fullName.localeCompare(b.fullName) : sort === 'free' ? a.totalPct - b.totalPct : b.totalPct - a.totalPct), [resources, sort])
  const available = resources.filter((r) => r.totalPct < 40).length

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <div className="text-sm text-muted-foreground">{leader ? <><span className="font-semibold text-foreground">{available}</span> of {resources.length} people have more than 60% of their time free.</> : 'Your current project allocation.'}</div>
        <Select className="w-52" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort people">
          <option value="free">Most available first</option>
          <option value="loaded">Most booked first</option>
          <option value="name">Name</option>
        </Select>
      </div>
      <div className="divide-y">
        {rows.map((r) => {
          const b = band(r.totalPct)
          return (
            <div key={r.userId} className="grid items-center gap-3 px-4 py-3 md:grid-cols-[240px_1fr_1.3fr]">
              <div className="flex items-center gap-3">
                <Avatar name={r.fullName} src={r.photoUrl} size={36} />
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{r.fullName}</div>
                  <div className="truncate text-xs text-muted-foreground">{r.designation || ROLE_LABEL[r.role]}</div>
                </div>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className={cn('inline-flex items-center gap-1 font-semibold', b.text)}>{r.totalPct > 100 && <AlertTriangle className="h-3.5 w-3.5" />}{b.label}</span>
                  <span className="font-semibold">{r.totalPct}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted"><div className={cn('h-full rounded-full', b.bar)} style={{ width: `${Math.min(r.totalPct, 100)}%` }} /></div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {r.assignments.length === 0 && <span className="text-xs text-muted-foreground">Not on any project right now</span>}
                {r.assignments.map((a) => (
                  <button key={a.projectId} onClick={() => onOpen(a.projectId)} className="rounded-full border bg-card px-2.5 py-1 text-xs hover:bg-muted" title={a.roleOnProject ?? undefined}>
                    {a.projectName} <span className="font-semibold">{a.allocationPct}%</span>
                  </button>
                ))}
              </div>
            </div>
          )
        })}
        {rows.length === 0 && <div className="px-4 py-12 text-center text-muted-foreground">No people to show.</div>}
      </div>
    </Card>
  )
}

// ---------------- project detail ----------------
function ProjectForm({ target, onClose, onSaved, onDeleted }: { target: Project | 'new' | null; onClose: () => void; onSaved: () => void; onDeleted: () => void }) {
  const editing = target && target !== 'new' ? target : null
  const blank = { name: '', client: '', description: '', ownerId: '', primaryDeveloperId: '', status: 'ACTIVE' as ProjectStatus, stage: 'INTAKE' as ProjectStage, health: 'GREEN' as ProjectHealth, priority: 'MEDIUM' as ProjectPriority, startDate: todayISO(), targetDate: '', progressPct: '0' }
  const [f, setF] = useState(blank)
  const [people, setPeople] = useState<User[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!target) return
    setError(''); setConfirmDelete(false)
    api.get<User[]>('/api/users').then((u) => setPeople(u.filter((x) => x.status === 'ACTIVE'))).catch(() => undefined)
    if (editing) setF({ name: editing.name, client: editing.client ?? '', description: editing.description ?? '', ownerId: editing.ownerId?.toString() ?? '', primaryDeveloperId: editing.primaryDeveloper?.id.toString() ?? '', status: editing.status, stage: editing.stage, health: editing.health, priority: editing.priority, startDate: editing.startDate ?? '', targetDate: editing.targetDate ?? '', progressPct: String(editing.progressPct) })
    else setF(blank)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('')
    const body = { name: f.name, client: f.client || null, description: f.description || null, ownerId: f.ownerId ? Number(f.ownerId) : null, primaryDeveloperId: f.primaryDeveloperId ? Number(f.primaryDeveloperId) : null, status: f.status, stage: f.stage, health: f.health, priority: f.priority, startDate: f.startDate || null, targetDate: f.targetDate || null, progressPct: Number(f.progressPct) }
    try {
      if (editing) await api.put(`/api/projects/${editing.id}`, body); else await api.post('/api/projects', body)
      onSaved()
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not save') } finally { setBusy(false) }
  }

  async function remove() {
    if (!editing) return
    setBusy(true)
    try { await api.del(`/api/projects/${editing.id}`); onDeleted() } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not delete') } finally { setBusy(false) }
  }

  return (
    <Dialog open={!!target} onClose={onClose} title={editing ? 'Edit project' : 'New project'} wide>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Project name"><Input value={f.name} maxLength={200} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
          <Field label="Client / business unit" hint="Optional"><Input value={f.client} maxLength={150} onChange={(e) => setF({ ...f, client: e.target.value })} /></Field>
          <Field label="Owner"><Select value={f.ownerId} onChange={(e) => setF({ ...f, ownerId: e.target.value })}><option value="">Me</option>{people.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select></Field>
          <Field label="Primary developer" hint="Can post development reports"><Select value={f.primaryDeveloperId} onChange={(e) => setF({ ...f, primaryDeveloperId: e.target.value })}><option value="">Not assigned</option>{people.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select></Field>
          <Field label="Priority"><Select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as ProjectPriority })}>{(Object.keys(PRIORITY_LABEL) as ProjectPriority[]).map((k) => <option key={k} value={k}>{PRIORITY_LABEL[k]}</option>)}</Select></Field>
          <Field label="Stage"><Select value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value as ProjectStage })}>{STAGES.map((k) => <option key={k} value={k}>{STAGE_LABEL[k]}</option>)}</Select></Field>
          <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as ProjectStatus })}>{(Object.keys(STATUS_LABEL) as ProjectStatus[]).map((k) => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}</Select></Field>
          <Field label="Health"><Select value={f.health} onChange={(e) => setF({ ...f, health: e.target.value as ProjectHealth })}>{(Object.keys(HEALTH_LABEL) as ProjectHealth[]).map((k) => <option key={k} value={k}>{HEALTH_LABEL[k]}</option>)}</Select></Field>
          <Field label="Progress %"><Input type="number" min={0} max={100} value={f.progressPct} onChange={(e) => setF({ ...f, progressPct: e.target.value })} required /></Field>
          <Field label="Start date"><Input type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></Field>
          <Field label="Target go-live"><Input type="date" value={f.targetDate} onChange={(e) => setF({ ...f, targetDate: e.target.value })} /></Field>
        </div>
        <Field label="Description" hint="Optional: scope, systems involved, success measure"><Textarea className="min-h-[72px]" maxLength={2000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <div className="flex items-center justify-between gap-2">
          {editing ? (confirmDelete
            ? <div className="flex items-center gap-2 text-sm"><span className="text-destructive">Delete this project and its allocations?</span><Button type="button" size="sm" variant="destructive" loading={busy} onClick={remove}>Yes, delete</Button><Button type="button" size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>No</Button></div>
            : <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" />Delete</Button>) : <span />}
          <div className="flex gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>{editing ? 'Save changes' : 'Create project'}</Button></div>
        </div>
      </form>
    </Dialog>
  )
}
