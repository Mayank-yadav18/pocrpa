import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, Download, Plus, Trash2 } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useAuth } from '@/lib/auth'
import { api, ApiError } from '@/lib/api'
import { addDays, endOfMonth, fmtDay, fmtHours, fmtLong, fmtMonth, hhmm, iso, parseISO, startOfMonth, startOfWeek, toMinutes, todayISO } from '@/lib/dates'
import { ACTIVITY_LABEL, type ActivityType, type AttendanceEntry, type TeamAttendance, type WorkMode } from '@/types'
import { cn } from '@/lib/utils'
import { Dialog, PageHeader, Spinner } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, Field, Input, Select } from '@/components/ui/form'

type Tab = 'day' | 'week' | 'month' | 'team'

// Colours for the four activity types (used by the grid, bars and legend).
const TYPE_STYLE: Record<ActivityType, { bar: string; chip: string; dot: string }> = {
  WORK: { bar: 'bg-primary/85 text-primary-foreground', chip: 'bg-primary/15 text-primary', dot: 'bg-primary' },
  MEETING: { bar: 'bg-[hsl(262,60%,55%)] text-white', chip: 'bg-[hsl(262,60%,55%)]/15 text-[hsl(262,60%,55%)]', dot: 'bg-[hsl(262,60%,55%)]' },
  TRAINING: { bar: 'bg-success text-white', chip: 'bg-success/15 text-success', dot: 'bg-success' },
  BREAK: { bar: 'bg-muted-foreground/60 text-white', chip: 'bg-muted text-muted-foreground', dot: 'bg-muted-foreground/60' },
}
const TYPES: ActivityType[] = ['WORK', 'MEETING', 'TRAINING', 'BREAK']
const GRID_START = 7   // 07:00
const GRID_END = 21    // 21:00
const ROW_PX = 44

const sumBy = (entries: AttendanceEntry[], t?: ActivityType) =>
  entries.filter((e) => (t ? e.activityType === t : e.activityType !== 'BREAK')).reduce((s, e) => s + e.hours, 0)

export default function Attendance() {
  const { user, hasRole } = useAuth()
  const leader = hasRole('ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD')
  const [tab, setTab] = useState<Tab>('day')
  const [anchor, setAnchor] = useState(todayISO())
  const [entries, setEntries] = useState<AttendanceEntry[] | null>(null)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState<{ entry?: AttendanceEntry; date: string; start?: string } | null>(null)

  // visible date range for the selected tab
  const range = useMemo(() => {
    const d = parseISO(anchor)
    if (tab === 'day') return { from: anchor, to: anchor }
    if (tab === 'week') return { from: iso(startOfWeek(d)), to: iso(addDays(startOfWeek(d), 6)) }
    return { from: iso(startOfMonth(d)), to: iso(endOfMonth(d)) }
  }, [tab, anchor])

  const load = useCallback(async () => {
    if (tab === 'team') return
    try {
      setEntries(await api.get<AttendanceEntry[]>(`/api/attendance?from=${range.from}&to=${range.to}`))
      setError('')
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not load entries') }
  }, [tab, range.from, range.to])
  useEffect(() => { setEntries(null); load() }, [load])

  function step(dir: -1 | 1) {
    const d = parseISO(anchor)
    if (tab === 'day') setAnchor(iso(addDays(d, dir)))
    else if (tab === 'week') setAnchor(iso(addDays(d, 7 * dir)))
    else setAnchor(iso(new Date(d.getFullYear(), d.getMonth() + dir, 1)))
  }

  const title =
    tab === 'day' ? fmtLong(anchor)
    : tab === 'week' ? `${fmtDay(range.from)} – ${fmtDay(range.to)}`
    : fmtMonth(parseISO(anchor))

  if (!user) return null
  return (
    <>
      <PageHeader
        title="Attendance"
        description="Log what you worked on, hour by hour."
        actions={<Button onClick={() => setDialog({ date: tab === 'day' ? anchor : todayISO() })}><Plus className="h-4 w-4" />Add entry</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border bg-card p-1" role="tablist">
          {([['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ...(leader ? [['team', 'Team']] : [])] as [Tab, string][]).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={cn('rounded-md px-4 py-1.5 text-sm font-medium transition-colors', tab === k ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
              {label}
            </button>
          ))}
        </div>
        {tab !== 'team' && (
          <div className="flex items-center gap-1">
            <Button size="icon" variant="outline" onClick={() => step(-1)} aria-label="Previous"><ChevronLeft className="h-4 w-4" /></Button>
            <div className="min-w-[200px] text-center text-sm font-medium">{title}</div>
            <Button size="icon" variant="outline" onClick={() => step(1)} aria-label="Next"><ChevronRight className="h-4 w-4" /></Button>
            <Button variant="ghost" size="sm" onClick={() => setAnchor(todayISO())}>Today</Button>
          </div>
        )}
      </div>

      {error && <Alert>{error}</Alert>}

      {tab === 'team' ? <TeamView /> : !entries ? <Spinner /> : (
        <>
          <Totals entries={entries} />
          {tab === 'day' && <DayGrid date={anchor} entries={entries} onAdd={(start) => setDialog({ date: anchor, start })} onEdit={(entry) => setDialog({ entry, date: entry.workDate })} />}
          {tab === 'week' && <WeekView from={range.from} entries={entries} onOpenDay={(d) => { setAnchor(d); setTab('day') }} />}
          {tab === 'month' && <MonthView anchor={anchor} entries={entries} userName={user.fullName} onOpenDay={(d) => { setAnchor(d); setTab('day') }} />}
        </>
      )}

      <EntryDialog state={dialog} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); load() }} />
    </>
  )
}

function Totals({ entries }: { entries: AttendanceEntry[] }) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
      <Card className="col-span-2 sm:col-span-1"><CardContent className="p-4">
        <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Productive</div>
        <div className="text-2xl font-semibold tabular-nums">{fmtHours(sumBy(entries))}</div>
      </CardContent></Card>
      {TYPES.map((t) => (
        <Card key={t}><CardContent className="p-4">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground"><span className={cn('h-2 w-2 rounded-full', TYPE_STYLE[t].dot)} />{ACTIVITY_LABEL[t]}</div>
          <div className="text-xl font-semibold tabular-nums">{fmtHours(sumBy(entries, t))}</div>
        </CardContent></Card>
      ))}
    </div>
  )
}

// ---------------- Day: hour grid ----------------
function DayGrid({ date, entries, onAdd, onEdit }: { date: string; entries: AttendanceEntry[]; onAdd: (start: string) => void; onEdit: (e: AttendanceEntry) => void }) {
  const hours = Array.from({ length: GRID_END - GRID_START }, (_, i) => GRID_START + i)
  const top = (t: string) => ((toMinutes(t) - GRID_START * 60) / 60) * ROW_PX
  return (
    <Card>
      <CardHeader>
        <div><CardTitle>Daily grid</CardTitle><CardDescription>Click an empty hour to log it, or click a block to edit.</CardDescription></div>
        <div className="hidden gap-3 text-xs sm:flex">{TYPES.map((t) => <span key={t} className="flex items-center gap-1.5"><span className={cn('h-2.5 w-2.5 rounded-sm', TYPE_STYLE[t].dot)} />{ACTIVITY_LABEL[t]}</span>)}</div>
      </CardHeader>
      <CardContent>
        <div className="relative overflow-hidden rounded-md border" style={{ height: hours.length * ROW_PX }}>
          {hours.map((h) => (
            <button key={h} type="button" onClick={() => onAdd(`${String(h).padStart(2, '0')}:00`)}
              className="absolute inset-x-0 flex items-start border-b text-left hover:bg-accent/60" style={{ top: (h - GRID_START) * ROW_PX, height: ROW_PX }} aria-label={`Add entry at ${h}:00`}>
              <span className="w-16 shrink-0 px-3 pt-1 text-xs tabular-nums text-muted-foreground">{String(h).padStart(2, '0')}:00</span>
            </button>
          ))}
          {entries.filter((e) => e.workDate === date).map((e) => {
            const t = Math.max(top(e.startTime), 0)
            const h = Math.max(top(e.endTime) - t, 22)
            return (
              <button key={e.id} type="button" onClick={() => onEdit(e)} style={{ top: t + 1, height: h - 2 }}
                className={cn('absolute left-16 right-3 overflow-hidden rounded-md px-3 py-1 text-left text-xs shadow-sm ring-1 ring-black/5 transition hover:brightness-110', TYPE_STYLE[e.activityType].bar)}>
                <span className="font-semibold">{ACTIVITY_LABEL[e.activityType]}</span>
                <span className="ml-2 opacity-90 tabular-nums">{hhmm(e.startTime)}–{hhmm(e.endTime)} · {fmtHours(e.hours)}{e.workMode === 'HOME' ? ' · WFH' : ''}</span>
                {e.remarks && h > 40 && <div className="truncate opacity-90">{e.remarks}</div>}
              </button>
            )
          })}
        </div>
        {entries.length === 0 && <p className="mt-3 text-center text-sm text-muted-foreground">Nothing logged for this day yet.</p>}
      </CardContent>
    </Card>
  )
}

// ---------------- Week ----------------
function WeekView({ from, entries, onOpenDay }: { from: string; entries: AttendanceEntry[]; onOpenDay: (d: string) => void }) {
  const days = Array.from({ length: 7 }, (_, i) => iso(addDays(parseISO(from), i)))
  const data = days.map((d) => {
    const es = entries.filter((e) => e.workDate === d)
    return { date: d, label: fmtDay(d), WORK: sumBy(es, 'WORK'), MEETING: sumBy(es, 'MEETING'), TRAINING: sumBy(es, 'TRAINING'), BREAK: sumBy(es, 'BREAK') }
  })
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader><div><CardTitle>Hours per day</CardTitle><CardDescription>Stacked by activity type</CardDescription></div></CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} />
                <Tooltip cursor={{ fill: 'hsl(var(--muted))' }} contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="WORK" name="Work" stackId="h" fill="hsl(var(--primary))" />
                <Bar dataKey="MEETING" name="Meeting" stackId="h" fill="hsl(262,60%,55%)" />
                <Bar dataKey="TRAINING" name="Training" stackId="h" fill="hsl(var(--success))" />
                <Bar dataKey="BREAK" name="Break" stackId="h" fill="hsl(var(--muted-foreground) / 0.5)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><div><CardTitle>This week</CardTitle><CardDescription>Click a day to open its grid</CardDescription></div></CardHeader>
        <CardContent className="space-y-1">
          {data.map((d) => {
            const prod = d.WORK + d.MEETING + d.TRAINING
            return (
              <button key={d.date} onClick={() => onOpenDay(d.date)} className="flex w-full items-center justify-between rounded-md px-3 py-2 text-sm hover:bg-muted">
                <span>{d.label}</span>
                <span className={cn('font-medium tabular-nums', prod === 0 && 'text-muted-foreground')}>{prod === 0 ? '—' : fmtHours(prod)}</span>
              </button>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}

// ---------------- Month ----------------
function MonthView({ anchor, entries, userName, onOpenDay }: { anchor: string; entries: AttendanceEntry[]; userName: string; onOpenDay: (d: string) => void }) {
  const first = startOfMonth(parseISO(anchor))
  const lead = (first.getDay() + 6) % 7
  const daysInMonth = endOfMonth(first).getDate()
  const cells = Array.from({ length: lead + daysInMonth }, (_, i) => (i < lead ? null : iso(new Date(first.getFullYear(), first.getMonth(), i - lead + 1))))
  const byDay = new Map<string, number>()
  entries.filter((e) => e.activityType !== 'BREAK').forEach((e) => byDay.set(e.workDate, (byDay.get(e.workDate) ?? 0) + e.hours))
  const daysLogged = byDay.size
  const total = [...byDay.values()].reduce((a, b) => a + b, 0)

  function exportCsv() {
    const lines = ['Date,Start,End,Activity,Mode,Hours,Remarks', ...entries.map((e) =>
      [e.workDate, hhmm(e.startTime), hhmm(e.endTime), ACTIVITY_LABEL[e.activityType], e.workMode, e.hours, `"${(e.remarks ?? '').replace(/"/g, '""')}"`].join(','))]
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url; a.download = `attendance-${userName.replace(/\s+/g, '_')}-${iso(first).slice(0, 7)}.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardContent className="p-4">
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-muted-foreground">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="pb-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((d, i) => {
              if (!d) return <div key={i} />
              const h = byDay.get(d) ?? 0
              const weekend = [0, 6].includes(parseISO(d).getDay())
              return (
                <button key={d} onClick={() => onOpenDay(d)} title={h ? fmtHours(h) : 'No hours logged'}
                  className={cn('flex aspect-square min-h-[52px] flex-col items-start justify-between rounded-md border p-1.5 text-left text-xs transition-colors hover:ring-2 hover:ring-primary/40', weekend && 'bg-muted/50', d === todayISO() && 'ring-2 ring-primary')}
                  style={h ? { background: `hsl(var(--primary) / ${Math.min(0.15 + (h / 9) * 0.6, 0.75)})` } : undefined}>
                  <span className="font-medium">{parseISO(d).getDate()}</span>
                  {h > 0 && <span className="self-end text-[11px] font-semibold tabular-nums">{fmtHours(h)}</span>}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <div><CardTitle>Monthly report</CardTitle><CardDescription>{fmtMonth(first)}</CardDescription></div>
          <Button size="sm" variant="outline" onClick={exportCsv} disabled={!entries.length}><Download className="h-4 w-4" />CSV</Button>
        </CardHeader>
        <CardContent>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Days logged</dt><dd className="font-medium tabular-nums">{daysLogged}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Productive hours</dt><dd className="font-medium tabular-nums">{fmtHours(total)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Average per logged day</dt><dd className="font-medium tabular-nums">{daysLogged ? fmtHours(total / daysLogged) : '—'}</dd></div>
            {TYPES.map((t) => (
              <div key={t} className="flex items-center justify-between border-t pt-3">
                <dt className="flex items-center gap-2"><span className={cn('h-2.5 w-2.5 rounded-sm', TYPE_STYLE[t].dot)} />{ACTIVITY_LABEL[t]}</dt>
                <dd className="font-medium tabular-nums">{fmtHours(sumBy(entries, t))}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs text-muted-foreground">Excel and PDF reports arrive with the Reports module.</p>
        </CardContent>
      </Card>
    </div>
  )
}

// ---------------- Team (leaders) ----------------
function TeamView() {
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  const [data, setData] = useState<TeamAttendance | null>(null)
  const [error, setError] = useState('')
  const now = new Date()
  const from = period === 'week' ? iso(startOfWeek(now)) : iso(startOfMonth(now))
  const to = period === 'week' ? iso(addDays(startOfWeek(now), 6)) : iso(endOfMonth(now))

  useEffect(() => {
    setData(null)
    api.get<TeamAttendance>(`/api/attendance/team?from=${from}&to=${to}`).then(setData).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load team data'))
  }, [from, to])

  if (error) return <Alert>{error}</Alert>
  if (!data) return <Spinner />
  const tone = (u: number) => (u >= 85 ? 'bg-success' : u >= 60 ? 'bg-primary' : 'bg-warning')
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border bg-card p-1">
          {(['week', 'month'] as const).map((p) => (
            <button key={p} onClick={() => setPeriod(p)} className={cn('rounded-md px-3 py-1 text-sm font-medium', period === p ? 'bg-accent text-accent-foreground' : 'text-muted-foreground')}>{p === 'week' ? 'This week' : 'This month'}</button>
          ))}
        </div>
        <span className="text-sm text-muted-foreground">{fmtDay(from)} – {fmtDay(to)}</span>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4"><div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Team utilisation</div><div className="text-3xl font-semibold tabular-nums">{data.teamUtilizationPercent}%</div><div className="text-xs text-muted-foreground">productive ÷ expected hours</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Productive hours</div><div className="text-3xl font-semibold tabular-nums">{fmtHours(data.teamProductiveHours)}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Expected hours</div><div className="text-3xl font-semibold tabular-nums">{fmtHours(data.teamExpectedHours)}</div><div className="text-xs text-muted-foreground">8h × working days, minus leave and holidays</div></CardContent></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="overflow-hidden lg:col-span-3">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3 font-medium">Person</th><th className="px-3 py-3 text-right font-medium">Work</th><th className="px-3 py-3 text-right font-medium">Mtg</th><th className="px-3 py-3 text-right font-medium">Train</th><th className="px-4 py-3 font-medium">Utilisation</th>
              </tr></thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.userId} className="border-b last:border-0 hover:bg-muted/40">
                    <td className="px-4 py-3"><div className="font-medium">{r.fullName}</div><div className="text-xs text-muted-foreground">{r.designation}</div></td>
                    <td className="px-3 py-3 text-right tabular-nums">{fmtHours(r.workHours)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{fmtHours(r.meetingHours)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{fmtHours(r.trainingHours)}</td>
                    <td className="min-w-[150px] px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className={cn('h-full rounded-full', tone(r.utilizationPercent))} style={{ width: `${Math.min(r.utilizationPercent, 100)}%` }} /></div>
                        <span className="w-12 text-right text-xs font-medium tabular-nums">{r.utilizationPercent}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
                {data.rows.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">No team members yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><div><CardTitle>Daily trend</CardTitle><CardDescription>Productive hours, whole team</CardDescription></div></CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.daily.map((d) => ({ ...d, label: parseISO(d.date).getDate() }))} margin={{ left: -20, right: 8, top: 8 }}>
                  <defs><linearGradient id="trend" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} /><stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} />
                  <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} labelFormatter={(l) => `Day ${l}`} />
                  <Area type="monotone" dataKey="hours" name="Hours" stroke="hsl(var(--primary))" strokeWidth={2.5} fill="url(#trend)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

// ---------------- Add / edit dialog ----------------
function EntryDialog({ state, onClose, onSaved }: { state: { entry?: AttendanceEntry; date: string; start?: string } | null; onClose: () => void; onSaved: () => void }) {
  const blank = { workDate: todayISO(), startTime: '09:00', endTime: '10:00', activityType: 'WORK' as ActivityType, workMode: 'OFFICE' as WorkMode, remarks: '' }
  const [f, setF] = useState(blank)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!state) return
    setError('')
    if (state.entry) {
      const e = state.entry
      setF({ workDate: e.workDate, startTime: hhmm(e.startTime), endTime: hhmm(e.endTime), activityType: e.activityType, workMode: e.workMode, remarks: e.remarks ?? '' })
    } else {
      const start = state.start ?? '09:00'
      const endH = Math.min(Number(start.slice(0, 2)) + 1, 23)
      setF({ ...blank, workDate: state.date, startTime: start, endTime: `${String(endH).padStart(2, '0')}:${start.slice(3, 5)}` })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    setBusy(true); setError('')
    try {
      if (state?.entry) await api.put(`/api/attendance/${state.entry.id}`, f)
      else await api.post('/api/attendance', f)
      onSaved()
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save') } finally { setBusy(false) }
  }

  async function remove() {
    if (!state?.entry) return
    setBusy(true)
    try { await api.del(`/api/attendance/${state.entry.id}`); onSaved() }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not delete') } finally { setBusy(false) }
  }

  return (
    <Dialog open={!!state} onClose={onClose} title={state?.entry ? 'Edit entry' : 'Add entry'}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Date"><Input type="date" max={todayISO()} value={f.workDate} onChange={(e) => setF({ ...f, workDate: e.target.value })} required /></Field>
          <Field label="Start"><Input type="time" step={900} value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} required /></Field>
          <Field label="End"><Input type="time" step={900} value={f.endTime} onChange={(e) => setF({ ...f, endTime: e.target.value })} required /></Field>
        </div>
        <div>
          <div className="mb-1.5 text-sm font-medium">Activity</div>
          <div className="flex flex-wrap gap-2">
            {TYPES.map((t) => (
              <button type="button" key={t} onClick={() => setF({ ...f, activityType: t })}
                className={cn('flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors', f.activityType === t ? cn(TYPE_STYLE[t].chip, 'border-current') : 'hover:bg-muted')}>
                <span className={cn('h-2 w-2 rounded-full', TYPE_STYLE[t].dot)} />{ACTIVITY_LABEL[t]}
              </button>
            ))}
          </div>
        </div>
        <Field label="Where did you work from?">
          <Select value={f.workMode} onChange={(e) => setF({ ...f, workMode: e.target.value as WorkMode })}><option value="OFFICE">Office</option><option value="HOME">Home</option></Select>
        </Field>
        <Field label="Remarks" hint="Optional: what you worked on"><Input value={f.remarks} maxLength={500} onChange={(e) => setF({ ...f, remarks: e.target.value })} placeholder="e.g. Claims bot - exception handling" /></Field>
        <div className="flex items-center justify-between pt-1">
          {state?.entry ? <Button type="button" variant="ghost" className="text-destructive" onClick={remove} disabled={busy}><Trash2 className="h-4 w-4" />Delete</Button> : <span />}
          <div className="flex gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Save</Button></div>
        </div>
      </form>
    </Dialog>
  )
}
