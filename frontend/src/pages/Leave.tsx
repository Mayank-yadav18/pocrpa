import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { api, ApiError } from '@/lib/api'
import { addDays, endOfMonth, fmtMonth, fmtRange, iso, startOfMonth, startOfWeek, todayISO, fmtDay } from '@/lib/dates'
import { LEAVE_TYPE_LABEL, type Holiday, type LeaveCalendar, type LeaveRequest, type LeaveStatus, type LeaveType } from '@/types'
import { cn } from '@/lib/utils'
import { Badge, Dialog, PageHeader, Spinner } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, Field, Input, Select, Textarea } from '@/components/ui/form'

type Tab = 'calendar' | 'mine' | 'approvals' | 'holidays'
const STATUS_TONE: Record<LeaveStatus, 'warning' | 'success' | 'danger' | 'neutral'> = { REQUESTED: 'warning', APPROVED: 'success', REJECTED: 'danger', CANCELLED: 'neutral' }
const STATUS_LABEL: Record<LeaveStatus, string> = { REQUESTED: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected', CANCELLED: 'Cancelled' }

export default function Leave() {
  const { user, hasRole } = useAuth()
  const approver = hasRole('ADMIN', 'DIRECTOR', 'MANAGER')
  const admin = hasRole('ADMIN')
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'calendar'
  const setTab = (t: Tab) => setParams({ tab: t }, { replace: true })

  const [month, setMonth] = useState(startOfMonth(new Date()))
  const [calendar, setCalendar] = useState<LeaveCalendar | null>(null)
  const [mine, setMine] = useState<LeaveRequest[] | null>(null)
  const [approvals, setApprovals] = useState<LeaveRequest[] | null>(null)
  const [error, setError] = useState('')
  const [requestOpen, setRequestOpen] = useState(false)
  const [decide, setDecide] = useState<{ req: LeaveRequest; approve: boolean } | null>(null)
  const [balance, setBalance] = useState<number | null>(null)

  // the calendar covers whole weeks so leading/trailing days of neighbouring months are filled in
  const gridFrom = iso(startOfWeek(month))
  const gridTo = iso(addDays(startOfWeek(endOfMonth(month)), 6))

  const loadCalendar = useCallback(() => api.get<LeaveCalendar>(`/api/leave/calendar?from=${gridFrom}&to=${gridTo}`).then(setCalendar).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load calendar')), [gridFrom, gridTo])
  const loadMine = useCallback(() => api.get<LeaveRequest[]>('/api/leave/my').then(setMine).catch(() => undefined), [])
  const loadApprovals = useCallback(() => (approver ? api.get<LeaveRequest[]>('/api/leave/approvals').then(setApprovals).catch(() => undefined) : Promise.resolve()), [approver])
  const loadBalance = useCallback(() => api.get<{ leaveBalance: number }>('/api/dashboard/summary').then((s) => setBalance(s.leaveBalance)).catch(() => undefined), [])

  useEffect(() => { loadCalendar() }, [loadCalendar])
  useEffect(() => { loadMine(); loadApprovals(); loadBalance() }, [loadMine, loadApprovals, loadBalance])

  const refreshAll = () => { loadCalendar(); loadMine(); loadApprovals(); loadBalance() }
  const pending = (approvals ?? []).filter((a) => a.status === 'REQUESTED').length

  const tabs: [Tab, string][] = [['calendar', 'Calendar'], ['mine', 'My requests'], ...(approver ? ([['approvals', `Approvals${pending ? ` (${pending})` : ''}`]] as [Tab, string][]) : []), ...(admin ? ([['holidays', 'Holidays']] as [Tab, string][]) : [])]

  if (!user) return null
  return (
    <>
      <PageHeader title="Leave planner" description="Plan time off and see who is away." actions={<Button onClick={() => setRequestOpen(true)}><Plus className="h-4 w-4" />Request leave</Button>} />
      {error && <Alert>{error}</Alert>}

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4"><div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Annual leave balance</div><div className="text-3xl font-semibold tabular-nums">{balance ?? '—'}<span className="ml-1 text-sm font-normal text-muted-foreground">days</span></div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Pending requests</div><div className="text-3xl font-semibold tabular-nums">{(mine ?? []).filter((m) => m.status === 'REQUESTED').length}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Next approved leave</div>
          <div className="text-lg font-semibold">{(() => { const n = (mine ?? []).filter((m) => m.status === 'APPROVED' && m.endDate >= todayISO()).sort((a, b) => a.startDate.localeCompare(b.startDate))[0]; return n ? fmtRange(n.startDate, n.endDate) : 'None planned' })()}</div></CardContent></Card>
      </div>

      <div className="mb-4 inline-flex flex-wrap rounded-lg border bg-card p-1" role="tablist">
        {tabs.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={cn('rounded-md px-4 py-1.5 text-sm font-medium transition-colors', tab === k ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>{label}</button>
        ))}
      </div>

      {tab === 'calendar' && <CalendarView month={month} setMonth={setMonth} data={calendar} />}
      {tab === 'mine' && <MyRequests list={mine} onChanged={refreshAll} />}
      {tab === 'approvals' && approver && <Approvals list={approvals} onDecide={(req, approve) => setDecide({ req, approve })} />}
      {tab === 'holidays' && admin && <Holidays />}

      <RequestDialog open={requestOpen} onClose={() => setRequestOpen(false)} onSaved={() => { setRequestOpen(false); setTab('mine'); refreshAll() }} />
      <DecisionDialog state={decide} onClose={() => setDecide(null)} onSaved={() => { setDecide(null); refreshAll() }} />
    </>
  )
}

// ---------------- Calendar ----------------
const LEAVE_COLOR: Record<LeaveType, string> = {
  ANNUAL: 'bg-primary/80 text-primary-foreground', SICK: 'bg-warning/90 text-white', CASUAL: 'bg-[hsl(262,60%,55%)] text-white',
  COMP_OFF: 'bg-success text-white', OTHER: 'bg-muted-foreground/70 text-white',
}

function CalendarView({ month, setMonth, data }: { month: Date; setMonth: (d: Date) => void; data: LeaveCalendar | null }) {
  const start = startOfWeek(month)
  const weeks = Math.ceil((addDays(startOfWeek(endOfMonth(month)), 7).getTime() - start.getTime()) / (7 * 86400000))
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i))
  const holidays = new Map((data?.holidays ?? []).map((h) => [h.date, h.name]))

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="outline" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></Button>
          <div className="min-w-[160px] text-center text-sm font-semibold">{fmtMonth(month)}</div>
          <Button size="icon" variant="outline" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month"><ChevronRight className="h-4 w-4" /></Button>
          <Button size="sm" variant="ghost" onClick={() => setMonth(startOfMonth(new Date()))}>Today</Button>
        </div>
        <div className="hidden flex-wrap gap-3 text-xs md:flex">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-destructive/70" />Holiday</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-primary/80" />Approved</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm border border-dashed border-warning" />Pending</span>
        </div>
      </CardHeader>
      <CardContent>
        {!data ? <Spinner /> : (
          <div className="overflow-x-auto">
            <div className="min-w-[640px]">
              <div className="grid grid-cols-7 border-b pb-1 text-center text-xs font-medium text-muted-foreground">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d}>{d}</div>)}
              </div>
              <div className="grid grid-cols-7">
                {days.map((d) => {
                  const key = iso(d)
                  const inMonth = d.getMonth() === month.getMonth()
                  const weekend = d.getDay() === 0 || d.getDay() === 6
                  const hol = holidays.get(key)
                  const here = data.leaves.filter((l) => l.startDate <= key && l.endDate >= key)
                  return (
                    <div key={key} className={cn('min-h-[96px] border-b border-r p-1.5 text-xs', !inMonth && 'bg-muted/30 text-muted-foreground', weekend && inMonth && 'bg-muted/40', key === todayISO() && 'ring-2 ring-inset ring-primary')}>
                      <div className={cn('mb-1 font-medium tabular-nums', key === todayISO() && 'text-primary')}>{d.getDate()}</div>
                      {hol && <div className="mb-1 truncate rounded bg-destructive/15 px-1.5 py-0.5 text-[11px] font-medium text-destructive" title={hol}>{hol}</div>}
                      {!weekend && !hol && here.slice(0, 3).map((l) => (
                        <div key={l.id} title={`${l.userName} - ${LEAVE_TYPE_LABEL[l.leaveType]} (${STATUS_LABEL[l.status]})`}
                          className={cn('mb-0.5 truncate rounded px-1.5 py-0.5 text-[11px] font-medium', l.status === 'REQUESTED' ? 'border border-dashed border-warning bg-warning/10 text-foreground' : LEAVE_COLOR[l.leaveType], l.mine && 'ring-1 ring-foreground/30')}>
                          {l.mine ? 'You' : l.userName.split(' ')[0]}
                        </div>
                      ))}
                      {!weekend && !hol && here.length > 3 && <div className="text-[11px] text-muted-foreground">+{here.length - 3} more</div>}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">Saturdays and Sundays are non-working days. Teammates' approved leave is shown so you can plan around it.</p>
      </CardContent>
    </Card>
  )
}

// ---------------- My requests ----------------
function MyRequests({ list, onChanged }: { list: LeaveRequest[] | null; onChanged: () => void }) {
  const [error, setError] = useState('')
  if (!list) return <Spinner />
  async function cancel(id: number) {
    try { await api.post(`/api/leave/${id}/cancel`); onChanged() } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not cancel') }
  }
  return (
    <Card className="overflow-hidden">
      {error && <div className="p-4"><Alert>{error}</Alert></div>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-4 py-3 font-medium">Dates</th><th className="px-4 py-3 font-medium">Type</th><th className="px-4 py-3 text-right font-medium">Days</th><th className="px-4 py-3 font-medium">Status</th><th className="hidden px-4 py-3 font-medium md:table-cell">Manager's note</th><th className="px-4 py-3" />
          </tr></thead>
          <tbody>
            {list.map((l) => {
              const cancellable = l.status === 'REQUESTED' || (l.status === 'APPROVED' && l.endDate >= todayISO())
              return (
                <tr key={l.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className="px-4 py-3 font-medium">{fmtRange(l.startDate, l.endDate)}<div className="text-xs font-normal text-muted-foreground">{l.reason}</div></td>
                  <td className="px-4 py-3">{LEAVE_TYPE_LABEL[l.leaveType]}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{l.days}</td>
                  <td className="px-4 py-3"><Badge tone={STATUS_TONE[l.status]}>{STATUS_LABEL[l.status]}</Badge></td>
                  <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">{l.reviewComment ?? (l.reviewedByName ? `by ${l.reviewedByName}` : '—')}</td>
                  <td className="px-4 py-3 text-right">{cancellable && <Button size="sm" variant="ghost" onClick={() => cancel(l.id)}>Cancel</Button>}</td>
                </tr>
              )
            })}
            {list.length === 0 && <tr><td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">No leave requests yet. Use "Request leave" to plan your first one.</td></tr>}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

// ---------------- Approvals ----------------
function Approvals({ list, onDecide }: { list: LeaveRequest[] | null; onDecide: (r: LeaveRequest, approve: boolean) => void }) {
  if (!list) return <Spinner />
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-4 py-3 font-medium">Person</th><th className="px-4 py-3 font-medium">Dates</th><th className="px-4 py-3 font-medium">Type</th><th className="px-4 py-3 text-right font-medium">Days</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3" />
          </tr></thead>
          <tbody>
            {list.map((l) => (
              <tr key={l.id} className="border-b last:border-0 hover:bg-muted/40">
                <td className="px-4 py-3 font-medium">{l.userName}</td>
                <td className="px-4 py-3">{fmtRange(l.startDate, l.endDate)}<div className="text-xs text-muted-foreground">{l.reason}</div></td>
                <td className="px-4 py-3">{LEAVE_TYPE_LABEL[l.leaveType]}</td>
                <td className="px-4 py-3 text-right tabular-nums">{l.days}</td>
                <td className="px-4 py-3"><Badge tone={STATUS_TONE[l.status]}>{STATUS_LABEL[l.status]}</Badge></td>
                <td className="px-4 py-3">
                  {l.status === 'REQUESTED' && (
                    <div className="flex justify-end gap-1.5">
                      <Button size="sm" onClick={() => onDecide(l, true)}><Check className="h-3.5 w-3.5" />Approve</Button>
                      <Button size="sm" variant="outline" onClick={() => onDecide(l, false)}><X className="h-3.5 w-3.5" />Reject</Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">Nothing to review. Requests from your reporting line appear here.</td></tr>}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

// ---------------- Dialogs ----------------
function RequestDialog({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const blank = { startDate: todayISO(), endDate: todayISO(), leaveType: 'ANNUAL' as LeaveType, reason: '' }
  const [f, setF] = useState(blank)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) { setF(blank); setError('') } // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try { await api.post('/api/leave', f); onSaved() } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not submit') } finally { setBusy(false) }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Request leave">
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Field label="Leave type">
          <Select value={f.leaveType} onChange={(e) => setF({ ...f, leaveType: e.target.value as LeaveType })}>
            {(Object.keys(LEAVE_TYPE_LABEL) as LeaveType[]).map((t) => <option key={t} value={t}>{LEAVE_TYPE_LABEL[t]}</option>)}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="From"><Input type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value, endDate: e.target.value > f.endDate ? e.target.value : f.endDate })} required /></Field>
          <Field label="To"><Input type="date" min={f.startDate} value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} required /></Field>
        </div>
        <Field label="Reason" hint="Optional"><Textarea value={f.reason} maxLength={500} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
        <p className="text-xs text-muted-foreground">Only working days are counted: weekends and holidays are skipped automatically.</p>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Submit request</Button></div>
      </form>
    </Dialog>
  )
}

function DecisionDialog({ state, onClose, onSaved }: { state: { req: LeaveRequest; approve: boolean } | null; onClose: () => void; onSaved: () => void }) {
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { setComment(''); setError('') }, [state])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!state) return
    setBusy(true); setError('')
    try { await api.post(`/api/leave/${state.req.id}/decision`, { approve: state.approve, comment }); onSaved() }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Could not save decision') } finally { setBusy(false) }
  }

  return (
    <Dialog open={!!state} onClose={onClose} title={state?.approve ? 'Approve leave' : 'Reject leave'}>
      {state && (
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert>{error}</Alert>}
          <div className="rounded-md bg-muted p-3 text-sm">
            <div className="font-medium">{state.req.userName}</div>
            <div className="text-muted-foreground">{fmtRange(state.req.startDate, state.req.endDate)} · {state.req.days} working day(s) · {LEAVE_TYPE_LABEL[state.req.leaveType]}</div>
            {state.req.reason && <div className="mt-1">{state.req.reason}</div>}
          </div>
          <Field label="Note to employee" hint={state.approve ? 'Optional' : 'Please say why, so they can plan'}><Textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant={state.approve ? 'default' : 'destructive'} loading={busy}>{state.approve ? 'Approve' : 'Reject'}</Button>
          </div>
        </form>
      )}
    </Dialog>
  )
}

// ---------------- Holidays (admin) ----------------
function Holidays() {
  const year = new Date().getFullYear()
  const [list, setList] = useState<Holiday[] | null>(null)
  const [date, setDate] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const load = useCallback(() => api.get<Holiday[]>(`/api/holidays?from=${year}-01-01&to=${year + 1}-12-31`).then(setList), [year])
  useEffect(() => { load() }, [load])
  const sorted = useMemo(() => [...(list ?? [])].sort((a, b) => a.date.localeCompare(b.date)), [list])

  async function add(e: FormEvent) {
    e.preventDefault(); setError('')
    try { await api.post('/api/admin/holidays', { date, name }); setDate(''); setName(''); load() } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not add') }
  }
  async function remove(id: number) { await api.del(`/api/admin/holidays/${id}`); load() }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card>
        <CardHeader><div><CardTitle>Add holiday</CardTitle><CardDescription>Holidays are skipped when counting leave days.</CardDescription></div></CardHeader>
        <CardContent>
          <form onSubmit={add} className="space-y-4">
            {error && <Alert>{error}</Alert>}
            <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></Field>
            <Field label="Name"><Input value={name} maxLength={150} onChange={(e) => setName(e.target.value)} placeholder="e.g. Diwali" required /></Field>
            <Button type="submit" className="w-full" disabled={!date || !name.trim()}>Add holiday</Button>
          </form>
        </CardContent>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader><div><CardTitle>Holidays {year} – {year + 1}</CardTitle></div></CardHeader>
        <CardContent>
          {!list ? <Spinner /> : sorted.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No holidays added yet.</p> : (
            <ul className="divide-y">
              {sorted.map((h) => (
                <li key={h.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span><span className="mr-3 inline-block w-28 font-medium tabular-nums">{fmtDay(h.date)}</span>{h.name}</span>
                  <Button size="icon" variant="ghost" onClick={() => remove(h.id)} aria-label={`Delete ${h.name}`}><Trash2 className="h-4 w-4" /></Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
