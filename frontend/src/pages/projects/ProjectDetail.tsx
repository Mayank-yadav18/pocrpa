import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowRight, CalendarClock, CheckCircle2, ClipboardList, FileText, Trash2, UserPlus, Wrench } from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { todayISO } from '@/lib/dates'
import {
  DEV_LABEL, HEALTH_LABEL, ISSUE_STATUS_LABEL, PRIORITY_LABEL, ROLE_LABEL, STAGE_LABEL, STATUS_LABEL,
  type Project, type ProjectDetail, type ProjectHealth, type ProjectIssue, type ProjectPriority, type User,
} from '@/types'
import { Avatar, Badge, Dialog, Spinner } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Alert, Field, Input, Select, Textarea } from '@/components/ui/form'
import { ageText, CRIT_HEX, CriticalityBadge, DevTracker, HEALTH_DOT, HEALTH_TEXT, HealthPill, KindIcon, ProgressRing, StageTracker, daysSince } from './visuals'
import { dShort, overdue, PRIORITY_TONE } from './shared'
import ReportDialog from './ReportDialog'

type Tab = 'issues' | 'reports' | 'team' | 'activity'

export default function ProjectDetailDialog({ id, me, onClose, onChanged, onEdit }: { id: number | null; me: User | null; onClose: () => void; onChanged: () => void; onEdit: (p: Project) => void }) {
  const [data, setData] = useState<ProjectDetail | null>(null)
  const [people, setPeople] = useState<User[]>([])
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Tab>('issues')
  const [report, setReport] = useState<'STATUS' | 'DEV' | null>(null)
  const [showResolved, setShowResolved] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [alloc, setAlloc] = useState({ userId: '', roleOnProject: '', allocationPct: '50', startDate: todayISO(), endDate: '' })

  const p = data?.project
  const canEdit = !!p?.canEdit
  const isDev = !!p?.primaryDeveloper && p.primaryDeveloper.id === me?.id
  const canReport = canEdit || isDev

  const load = useCallback(async () => {
    if (id == null) return
    try { setData(await api.get<ProjectDetail>(`/api/projects/${id}`)) } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not load the project') }
  }, [id])

  useEffect(() => {
    setData(null); setError(''); setNote(''); setTab('issues'); setShowResolved(false); setReport(null)
    setAlloc({ userId: '', roleOnProject: '', allocationPct: '50', startDate: todayISO(), endDate: '' })
    if (id != null) load()
  }, [id, load])

  useEffect(() => {
    if (id != null && canEdit) api.get<User[]>('/api/users').then((u) => setPeople(u.filter((x) => x.status === 'ACTIVE'))).catch(() => undefined)
  }, [id, canEdit])

  async function run(fn: () => Promise<unknown>) {
    setBusy(true); setError('')
    try { await fn(); await load(); onChanged() } catch (e) { setError(e instanceof ApiError ? e.message : 'Something went wrong') } finally { setBusy(false) }
  }

  const issues = data?.issues ?? []
  const open = issues.filter((i) => i.status !== 'RESOLVED')
  const resolved = issues.filter((i) => i.status === 'RESOLVED')
  const blockers = open.filter((i) => i.kind === 'BLOCKER')
  const challenges = open.filter((i) => i.kind === 'CHALLENGE')
  const free = useMemo(() => people.filter((u) => !p?.team.some((m) => m.userId === u.id)), [people, p])
  const stale = p ? (daysSince(p.lastReportAt) ?? 999) > 7 && p.status === 'ACTIVE' : false

  const tabBtn = (k: Tab, label: string, count?: number) => (
    <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
      className={cn('border-b-2 px-3 py-2 text-sm font-medium', tab === k ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
      {label}{count != null && <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[11px]">{count}</span>}
    </button>
  )

  return (
    <Dialog open={id != null} onClose={onClose} title={p ? `${p.code} · ${p.name}` : 'Project'} wide>
      {!p ? (error ? <Alert>{error}</Alert> : <Spinner />) : (
        <div className="space-y-5">
          {error && <Alert>{error}</Alert>}

          {/* header */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={p.status === 'ACTIVE' ? 'success' : 'neutral'}>{STATUS_LABEL[p.status]}</Badge>
            <Badge tone={PRIORITY_TONE[p.priority]}>{PRIORITY_LABEL[p.priority]} priority</Badge>
            <HealthPill health={p.health} />
            {stale && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-200">{p.lastReportAt ? `No report for ${daysSince(p.lastReportAt)} days` : 'No report yet'}</span>}
            <div className="ml-auto flex flex-wrap gap-2">
              {canReport && <Button size="sm" onClick={() => setReport('STATUS')}><FileText className="h-4 w-4" />Status report</Button>}
              {canReport && <Button size="sm" variant="outline" onClick={() => setReport('DEV')}><Wrench className="h-4 w-4" />Development report</Button>}
              {canEdit && <Button size="sm" variant="ghost" onClick={() => onEdit(p)}>Edit</Button>}
            </div>
          </div>

          {/* stage + progress */}
          <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
            <div className="rounded-xl border bg-card p-4">
              <StageTracker stage={p.stage} health={p.health} />
              {(p.stage === 'BUILD' || p.devSubstage) && (
                <div className="mt-4 rounded-lg bg-blue-50 p-3 dark:bg-blue-950/30">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold"><Wrench className="h-4 w-4 text-blue-600" />Development progress{p.devSubstage && <span className="font-normal text-muted-foreground">· {DEV_LABEL[p.devSubstage]}</span>}</div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className={cn('font-semibold', p.openBlockers ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground')}>{p.openBlockers} blocker{p.openBlockers === 1 ? '' : 's'}</span>
                      <span className={cn('font-semibold', p.openChallenges ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground')}>{p.openChallenges} challenge{p.openChallenges === 1 ? '' : 's'}</span>
                      {p.topCriticality && <CriticalityBadge level={p.topCriticality} />}
                    </div>
                  </div>
                  <DevTracker step={p.devSubstage} />
                </div>
              )}
            </div>
            <div className="flex items-center gap-4 rounded-xl border bg-card p-4">
              <ProgressRing pct={p.progressPct} health={p.health} />
              <div className="space-y-1 text-sm">
                {p.client && <div className="font-medium">{p.client}</div>}
                <div className="flex items-center gap-1 text-muted-foreground"><CalendarClock className="h-4 w-4" /><span>{dShort(p.startDate)} → </span><span className={cn(overdue(p) && 'font-semibold text-red-600 dark:text-red-400')}>{dShort(p.targetDate)}</span></div>
                <div className="text-xs text-muted-foreground">Last report: {ageText(p.lastReportAt)}</div>
              </div>
            </div>
          </div>

          {/* people */}
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border bg-card p-3">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Primary developer</div>
              {p.primaryDeveloper ? (
                <div className="flex items-center gap-3"><Avatar name={p.primaryDeveloper.fullName} src={p.primaryDeveloper.photoUrl} size={40} /><div><div className="text-sm font-semibold">{p.primaryDeveloper.fullName}</div><div className="text-xs text-muted-foreground">{ROLE_LABEL[p.primaryDeveloper.role]}</div></div></div>
              ) : <div className="text-sm text-muted-foreground">Not assigned. {canEdit && 'Set one under Edit.'}</div>}
            </div>
            <div className="rounded-xl border bg-card p-3 md:col-span-2">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Reporting line · who sees this project's reports and escalations</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {data!.chain.map((c, i) => (
                  <div key={c.id} className="flex items-center gap-1.5">
                    {i > 0 && <ArrowRight className="h-4 w-4 text-muted-foreground" />}
                    <div className="flex items-center gap-2 rounded-full border bg-muted/40 py-1 pl-1 pr-3">
                      <Avatar name={c.fullName} src={c.photoUrl} size={26} />
                      <div className="leading-tight"><div className="text-xs font-semibold">{c.fullName}</div><div className="text-[10px] text-muted-foreground">{i === 0 ? 'Project manager' : ROLE_LABEL[c.role]}</div></div>
                    </div>
                  </div>
                ))}
                {data!.chain.length === 0 && <span className="text-sm text-muted-foreground">No owner set.</span>}
              </div>
            </div>
          </div>

          {p.description && <p className="whitespace-pre-line rounded-lg bg-muted/50 p-3 text-sm">{p.description}</p>}

          {/* tabs */}
          <div className="flex flex-wrap border-b" role="tablist">
            {tabBtn('issues', 'Blockers & challenges', open.length)}
            {tabBtn('reports', 'Reports', data!.reports.length)}
            {tabBtn('team', 'Team & allocation', p.team.length)}
            {tabBtn('activity', 'Activity')}
          </div>

          {tab === 'issues' && (
            <div className="space-y-4">
              {open.length === 0 && <div className="rounded-lg border border-dashed px-3 py-8 text-center text-sm text-muted-foreground"><CheckCircle2 className="mx-auto mb-1 h-6 w-6 text-emerald-500" />No open blockers or challenges.</div>}
              {(['BLOCKER', 'CHALLENGE'] as const).map((k) => {
                const list = k === 'BLOCKER' ? blockers : challenges
                if (list.length === 0) return null
                return (
                  <section key={k}>
                    <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><KindIcon kind={k} className="h-4 w-4" />{k === 'BLOCKER' ? 'Blockers' : 'Challenges'} <span className="rounded-full bg-muted px-2 text-xs">{list.length}</span></h3>
                    <div className="space-y-2.5">{list.map((i) => <IssueCard key={i.id} issue={i} canManage={canReport} busy={busy} onUpdate={(b) => run(() => api.put(`/api/projects/${p.id}/issues/${i.id}`, b))} />)}</div>
                  </section>
                )
              })}
              {resolved.length > 0 && (
                <div>
                  <button className="text-sm font-medium text-primary hover:underline" onClick={() => setShowResolved((s) => !s)}>{showResolved ? 'Hide' : 'Show'} resolved ({resolved.length})</button>
                  {showResolved && <div className="mt-2 space-y-2">{resolved.map((i) => <IssueCard key={i.id} issue={i} canManage={false} busy={false} onUpdate={() => undefined} />)}</div>}
                </div>
              )}
            </div>
          )}

          {tab === 'reports' && (
            <ol className="space-y-3">
              {data!.reports.length === 0 && <li className="rounded-lg border border-dashed px-3 py-8 text-center text-sm text-muted-foreground">No reports yet. {canReport && 'Post the first one with the buttons above.'}</li>}
              {data!.reports.map((r) => (
                <li key={r.id} className="rounded-xl border bg-card p-3.5" style={{ borderLeft: `4px solid ${r.health === 'GREEN' ? '#10b981' : r.health === 'AMBER' ? '#f59e0b' : '#ef4444'}` }}>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge tone={r.kind === 'DEV' ? 'primary' : 'neutral'}>{r.kind === 'DEV' ? 'Development report' : 'Status report'}</Badge>
                    <span className="font-semibold">{r.authorName ?? 'Someone'}</span>
                    <span className="text-muted-foreground">{new Date(r.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
                    <span className="ml-auto flex items-center gap-3"><span>{STAGE_LABEL[r.stage]}{r.devSubstage ? ` · ${DEV_LABEL[r.devSubstage]}` : ''}</span><span className={cn('flex items-center gap-1 font-semibold', HEALTH_TEXT[r.health])}><span className={cn('h-2 w-2 rounded-full', HEALTH_DOT[r.health])} />{HEALTH_LABEL[r.health]}</span><span className="font-semibold">{r.progressPct}%</span></span>
                  </div>
                  {r.summary && <p className="mt-2 text-sm font-medium">{r.summary}</p>}
                  {(r.accomplishments || r.nextSteps) && (
                    <div className="mt-2 grid gap-3 text-sm sm:grid-cols-2">
                      {r.accomplishments && <div><div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Done</div><p className="whitespace-pre-line">{r.accomplishments}</p></div>}
                      {r.nextSteps && <div><div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Next</div><p className="whitespace-pre-line">{r.nextSteps}</p></div>}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}

          {tab === 'team' && (
            <section>
              <div className="divide-y rounded-lg border">
                {p.team.length === 0 && <div className="px-3 py-4 text-center text-sm text-muted-foreground">No one is allocated yet.</div>}
                {p.team.map((m) => (
                  <div key={m.allocationId} className="flex items-center gap-3 px-3 py-2">
                    <Avatar name={m.fullName} src={m.photoUrl} size={30} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{m.fullName}{m.userId === me?.id && <span className="ml-1 text-xs text-muted-foreground">(you)</span>}{p.primaryDeveloper?.id === m.userId && <span className="ml-2 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-200">Primary developer</span>}</div>
                      <div className="truncate text-xs text-muted-foreground">{m.roleOnProject || 'Team member'} · {dShort(m.startDate)} → {m.endDate ? dShort(m.endDate) : 'ongoing'}</div>
                    </div>
                    <span className="text-sm font-semibold">{m.allocationPct}%</span>
                    {canEdit && <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" aria-label={`Remove ${m.fullName}`} onClick={() => run(() => api.del(`/api/projects/${p.id}/allocations/${m.allocationId}`))}><Trash2 className="h-4 w-4" /></Button>}
                  </div>
                ))}
              </div>
              {canEdit && (
                <form onSubmit={(e: FormEvent) => { e.preventDefault(); run(async () => { await api.post(`/api/projects/${p.id}/allocations`, { userId: Number(alloc.userId), roleOnProject: alloc.roleOnProject || null, allocationPct: Number(alloc.allocationPct), startDate: alloc.startDate, endDate: alloc.endDate || null }); setAlloc({ ...alloc, userId: '', roleOnProject: '' }) }) }}
                  className="mt-3 grid gap-3 rounded-lg border border-dashed p-3 sm:grid-cols-6">
                  <div className="sm:col-span-3"><Field label="Person"><Select value={alloc.userId} onChange={(e) => setAlloc({ ...alloc, userId: e.target.value })} required><option value="">Choose a person…</option>{free.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select></Field></div>
                  <div className="sm:col-span-3"><Field label="Role on project"><Input placeholder="e.g. Developer" maxLength={60} value={alloc.roleOnProject} onChange={(e) => setAlloc({ ...alloc, roleOnProject: e.target.value })} /></Field></div>
                  <div className="sm:col-span-2"><Field label="Allocation %"><Input type="number" min={1} max={100} value={alloc.allocationPct} onChange={(e) => setAlloc({ ...alloc, allocationPct: e.target.value })} required /></Field></div>
                  <div className="sm:col-span-2"><Field label="From"><Input type="date" value={alloc.startDate} onChange={(e) => setAlloc({ ...alloc, startDate: e.target.value })} required /></Field></div>
                  <div className="sm:col-span-2"><Field label="To" hint="Optional"><Input type="date" value={alloc.endDate} onChange={(e) => setAlloc({ ...alloc, endDate: e.target.value })} /></Field></div>
                  <div className="flex justify-end sm:col-span-6"><Button type="submit" size="sm" loading={busy} disabled={!alloc.userId}><UserPlus className="h-4 w-4" />Add to project</Button></div>
                </form>
              )}
            </section>
          )}

          {tab === 'activity' && (
            <section>
              <form onSubmit={(e: FormEvent) => { e.preventDefault(); run(async () => { await api.post(`/api/projects/${p.id}/updates`, { note }); setNote('') }) }} className="mb-3 space-y-2 rounded-lg border p-3">
                <Textarea className="min-h-[56px]" placeholder="Quick note for the team: a decision, a hand-over, a heads-up…" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
                <div className="flex justify-end"><Button type="submit" size="sm" loading={busy} disabled={!note.trim()}>Post note</Button></div>
              </form>
              <ol className="space-y-2.5">
                {data!.updates.length === 0 && <li className="text-sm text-muted-foreground">No activity yet.</li>}
                {data!.updates.map((u) => (
                  <li key={u.id} className="rounded-lg border-l-4 border-l-primary/60 bg-muted/40 px-3 py-2 text-sm">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">{u.authorName ?? 'Someone'}</span>
                      <span>{new Date(u.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
                      {u.stage && <Badge tone="primary" className="px-2 py-0 text-[10px]">{STAGE_LABEL[u.stage]}</Badge>}
                      {u.health && <span className={cn('font-medium', HEALTH_TEXT[u.health as ProjectHealth])}>{HEALTH_LABEL[u.health as ProjectHealth]}</span>}
                      {u.progressPct != null && <span>{u.progressPct}%</span>}
                    </div>
                    {u.note && <div className="mt-0.5">{u.note}</div>}
                  </li>
                ))}
              </ol>
            </section>
          )}

          <ReportDialog project={p} open={report != null} initialKind={report ?? 'STATUS'} onClose={() => setReport(null)} onPosted={() => { setReport(null); setTab('issues'); load(); onChanged() }} />
        </div>
      )}
    </Dialog>
  )
}

// ---------------- one blocker / challenge ----------------
function IssueCard({ issue: i, canManage, busy, onUpdate }: { issue: ProjectIssue; canManage: boolean; busy: boolean; onUpdate: (b: Record<string, unknown>) => void }) {
  const [resolving, setResolving] = useState(false)
  const [note, setNote] = useState('')
  const age = daysSince(i.raisedAt) ?? 0
  const done = i.status === 'RESOLVED'
  return (
    <div className={cn('rounded-xl border bg-card p-3.5', done && 'opacity-70')} style={{ borderLeft: `5px solid ${CRIT_HEX[i.criticality]}` }}>
      <div className="flex flex-wrap items-start gap-2">
        <KindIcon kind={i.kind} className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{i.title}</div>
          {i.description && <p className="mt-0.5 whitespace-pre-line text-sm text-muted-foreground">{i.description}</p>}
        </div>
        <div className="flex items-center gap-2">
          <CriticalityBadge level={i.criticality} />
          <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium', done ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' : i.status === 'MITIGATING' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200' : 'bg-muted text-muted-foreground')}>{ISSUE_STATUS_LABEL[i.status]}</span>
        </div>
      </div>
      {i.ask && <div className="mt-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs dark:bg-amber-950/30"><span className="font-semibold">Needed from leadership: </span>{i.ask}</div>}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>{i.ownerName ? `Owner: ${i.ownerName}` : 'No owner assigned'}</span>
        <span className={cn(!done && age >= 7 && 'font-semibold text-red-600 dark:text-red-400')}>{done ? `Resolved ${ageText(i.resolvedAt)}` : `Open ${age === 0 ? 'since today' : `for ${age} day${age === 1 ? '' : 's'}`}`}</span>
        {i.raisedByName && <span>Raised by {i.raisedByName}</span>}
        {done && i.resolutionNote && <span>· {i.resolutionNote}</span>}
      </div>
      {canManage && !done && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t pt-2.5">
          {i.status === 'OPEN' && <Button size="sm" variant="outline" disabled={busy} onClick={() => onUpdate({ status: 'MITIGATING' })}>Start mitigating</Button>}
          <Select className="h-8 w-32 text-xs" value={i.criticality} onChange={(e) => onUpdate({ criticality: e.target.value as ProjectPriority })} aria-label="Change criticality">
            {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map((c) => <option key={c} value={c}>{PRIORITY_LABEL[c]}</option>)}
          </Select>
          {!resolving ? <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setResolving(true)}><ClipboardList className="h-4 w-4" />Mark resolved</Button> : (
            <div className="ml-auto flex flex-1 items-center gap-2 sm:max-w-md">
              <Input className="h-8 text-xs" placeholder="How was it resolved? (optional)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
              <Button size="sm" disabled={busy} onClick={() => onUpdate({ status: 'RESOLVED', resolutionNote: note || null })}>Resolve</Button>
              <Button size="sm" variant="ghost" onClick={() => setResolving(false)}>Cancel</Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
