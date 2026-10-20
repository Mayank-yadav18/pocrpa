import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Bell, Cake, CalendarPlus, Check, ChevronLeft, ChevronRight, HelpCircle, ImagePlus, MapPin, Settings2, Sparkles, Trash2, X } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { api, ApiError } from '@/lib/api'
import { addDays, endOfMonth, fmtMonth, iso, startOfMonth, startOfWeek, todayISO } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { EVENT_CATEGORY_LABEL, type Attendee, type Birthday, type BirthdayListEntry, type EventCategory, type EventItem, type Rsvp } from '@/types'
import { CATEGORY_THEME, POSTER_THEMES, renderPoster } from '@/lib/posterGen'
import { birthdayLabel, daysUntil, MONTH_NAMES, whenText } from '@/lib/birthdays'
import { Avatar, Dialog, PageHeader, Spinner } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, Field, Input, Select, Textarea } from '@/components/ui/form'

export const CATEGORY_STYLE: Record<EventCategory, string> = {
  FRIDAY_FUN: 'bg-[hsl(330,70%,92%)] text-[hsl(330,70%,28%)] dark:bg-[hsl(330,40%,22%)] dark:text-[hsl(330,80%,85%)]',
  TECHNICAL_SESSION: 'bg-[hsl(213,80%,92%)] text-[hsl(213,80%,28%)] dark:bg-[hsl(213,45%,22%)] dark:text-[hsl(213,90%,85%)]',
  LEARNING: 'bg-[hsl(265,70%,93%)] text-[hsl(265,50%,32%)] dark:bg-[hsl(265,35%,24%)] dark:text-[hsl(265,80%,88%)]',
  SPORTS: 'bg-[hsl(145,55%,90%)] text-[hsl(145,60%,22%)] dark:bg-[hsl(145,35%,20%)] dark:text-[hsl(145,60%,80%)]',
  CULTURAL: 'bg-[hsl(38,90%,88%)] text-[hsl(30,80%,26%)] dark:bg-[hsl(38,45%,22%)] dark:text-[hsl(38,90%,80%)]',
  TEAM_OUTING: 'bg-[hsl(178,55%,88%)] text-[hsl(178,80%,20%)] dark:bg-[hsl(178,40%,20%)] dark:text-[hsl(178,70%,78%)]',
}
const timeFmt = (s: string) => new Date(s).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
const dateFmt = (s: string) => new Date(s).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
const localKey = (s: string) => iso(new Date(s))

export default function Events() {
  const { hasRole } = useAuth()
  const leader = hasRole('ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD')
  const [month, setMonth] = useState(startOfMonth(new Date()))
  const [events, setEvents] = useState<EventItem[] | null>(null)
  const [upcoming, setUpcoming] = useState<EventItem[]>([])
  const [openId, setOpenId] = useState<number | null>(null)
  const [editing, setEditing] = useState<EventItem | { date: string } | null>(null)
  const [birthdays, setBirthdays] = useState<Birthday[]>([])
  const [manageBirthdays, setManageBirthdays] = useState(false)
  const [error, setError] = useState('')

  const gridStart = startOfWeek(month)
  const gridEnd = addDays(startOfWeek(endOfMonth(month)), 7)
  const load = useCallback(() => {
    api.get<EventItem[]>(`/api/events?from=${encodeURIComponent(gridStart.toISOString())}&to=${encodeURIComponent(gridEnd.toISOString())}`).then(setEvents).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load events'))
    api.get<EventItem[]>('/api/events/upcoming?limit=6').then(setUpcoming).catch(() => undefined)
    api.get<Birthday[]>('/api/birthdays').then(setBirthdays).catch(() => undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month])
  useEffect(() => { load() }, [load])

  const weeks = Math.round((gridEnd.getTime() - gridStart.getTime()) / (7 * 86400000))
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i))
  const byDay = useMemo(() => {
    const m = new Map<string, EventItem[]>()
    ;(events ?? []).forEach((e) => { const k = localKey(e.startAt); m.set(k, [...(m.get(k) ?? []), e]) })
    return m
  }, [events])
  const upcomingBirthdays = useMemo(() => birthdays.map((b) => ({ b, in: daysUntil(b) })).filter((x) => x.in <= 45).sort((a, c) => a.in - c.in), [birthdays])
  const current = (events ?? []).concat(upcoming).find((e) => e.id === openId) ?? null

  return (
    <>
      <PageHeader title="Events" description="Team engagement calendar. Say if you are coming and get a reminder before it starts."
        actions={leader ? <Button onClick={() => setEditing({ date: todayISO() })}><CalendarPlus className="h-4 w-4" />New event</Button> : undefined} />
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-1">
              <Button size="icon" variant="outline" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft className="h-4 w-4" /></Button>
              <div className="min-w-[160px] text-center text-sm font-semibold">{fmtMonth(month)}</div>
              <Button size="icon" variant="outline" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight className="h-4 w-4" /></Button>
              <Button size="sm" variant="ghost" onClick={() => setMonth(startOfMonth(new Date()))}>Today</Button>
            </div>
          </CardHeader>
          <CardContent>
            {!events ? <Spinner /> : (
              <div className="overflow-x-auto"><div className="min-w-[640px]">
                <div className="grid grid-cols-7 border-b pb-1 text-center text-xs font-medium text-muted-foreground">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d}>{d}</div>)}</div>
                <div className="grid grid-cols-7">
                  {days.map((d) => {
                    const key = iso(d); const list = byDay.get(key) ?? []
                    const bdays = birthdays.filter((b) => b.month === d.getMonth() + 1 && b.day === d.getDate())
                    return (
                      <div key={key} className={cn('min-h-[100px] border-b border-r p-1.5 text-xs', d.getMonth() !== month.getMonth() && 'bg-muted/30 text-muted-foreground', key === todayISO() && 'ring-2 ring-inset ring-primary')}>
                        <div className={cn('mb-1 font-medium tabular-nums', key === todayISO() && 'text-primary')}>{d.getDate()}</div>
                        {bdays.slice(0, 2).map((b) => (
                          <div key={b.userId} className="mb-0.5 flex items-center gap-1 truncate rounded bg-pink-100 px-1.5 py-0.5 text-[11px] font-medium text-pink-800 dark:bg-pink-950 dark:text-pink-200" title={`${b.fullName}'s birthday`}>
                            <Cake className="h-3 w-3 shrink-0" /><span className="truncate">{b.fullName}</span>
                          </div>
                        ))}
                        {bdays.length > 2 && <div className="text-[11px] text-pink-700 dark:text-pink-300">+{bdays.length - 2} birthdays</div>}
                        {list.slice(0, 3).map((e) => (
                          <button key={e.id} onClick={() => setOpenId(e.id)} className={cn('mb-0.5 block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium hover:opacity-80', CATEGORY_STYLE[e.category])} title={e.title}>
                            {timeFmt(e.startAt)} {e.title}
                          </button>
                        ))}
                        {list.length > 3 && <div className="text-[11px] text-muted-foreground">+{list.length - 3} more</div>}
                      </div>
                    )
                  })}
                </div>
              </div></div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">{(Object.keys(EVENT_CATEGORY_LABEL) as EventCategory[]).map((c) => <span key={c} className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-medium', CATEGORY_STYLE[c])}>{EVENT_CATEGORY_LABEL[c]}</span>)}<span className="flex items-center gap-1 rounded-full bg-pink-100 px-2.5 py-0.5 text-[11px] font-medium text-pink-800 dark:bg-pink-950 dark:text-pink-200"><Cake className="h-3 w-3" />Birthday</span></div>
          </CardContent>
        </Card>

        <div className="space-y-4">
        <Card className="h-fit">
          <CardHeader><CardTitle>Coming up</CardTitle></CardHeader>
          <CardContent>
            {upcoming.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No upcoming events.</p> : (
              <ul className="space-y-3">
                {upcoming.map((e) => (
                  <li key={e.id}><button onClick={() => setOpenId(e.id)} className="w-full overflow-hidden rounded-md border text-left transition-colors hover:bg-muted">
                    {e.posterUrl && <img src={e.posterUrl} alt={`Poster for ${e.title}`} className="h-36 w-full object-cover" />}
                    <div className="p-3"><span className={cn('mb-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold', CATEGORY_STYLE[e.category])}>{EVENT_CATEGORY_LABEL[e.category]}</span>
                    <div className="text-sm font-semibold">{e.title}</div>
                    <div className="text-xs text-muted-foreground">{dateFmt(e.startAt)} · {timeFmt(e.startAt)}{e.location ? ` · ${e.location}` : ''}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{e.going} going{e.myResponse ? ` · you: ${e.myResponse === 'GOING' ? 'going' : e.myResponse === 'MAYBE' ? 'maybe' : 'not going'}` : ''}</div></div>
                  </button></li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader><CardTitle className="flex items-center gap-2"><Cake className="h-4 w-4 text-pink-600" />Birthdays</CardTitle>{hasRole('ADMIN') && <Button size="sm" variant="outline" onClick={() => setManageBirthdays(true)}><Settings2 className="h-4 w-4" />Manage list</Button>}</CardHeader>
          <CardContent>
            {upcomingBirthdays.length === 0 ? <p className="py-4 text-center text-sm text-muted-foreground">No birthdays in the next 45 days.</p> : (
              <ul className="space-y-2.5">
                {upcomingBirthdays.slice(0, 8).map(({ b, in: n }) => (
                  <li key={b.userId} className={cn('flex items-center gap-3 rounded-lg p-2', n === 0 && 'bg-pink-50 ring-1 ring-pink-200 dark:bg-pink-950/40 dark:ring-pink-900')}>
                    <Avatar name={b.fullName} src={b.photoUrl} size={38} />
                    <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{b.fullName}</div><div className="truncate text-xs text-muted-foreground">{birthdayLabel(b)}{b.teamName ? ` · ${b.teamName}` : ''}</div></div>
                    <span className={cn('shrink-0 text-xs font-semibold', n === 0 ? 'text-pink-700 dark:text-pink-300' : 'text-muted-foreground')}>{whenText(n)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        </div>
      </div>

      <EventDialog event={current} onClose={() => setOpenId(null)} onChanged={load} onEdit={(e) => { setOpenId(null); setEditing(e) }} />
      <BirthdayListDialog open={manageBirthdays} onClose={() => setManageBirthdays(false)} onChanged={load} />
      <EventForm state={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />
    </>
  )
}

// ---------------- detail + RSVP ----------------
function EventDialog({ event, onClose, onChanged, onEdit }: { event: EventItem | null; onClose: () => void; onChanged: () => void; onEdit: (e: EventItem) => void }) {
  const { user, hasRole } = useAuth()
  const leader = hasRole('ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD')
  const [attendees, setAttendees] = useState<Attendee[]>([])
  const [error, setError] = useState('')
  const [local, setLocal] = useState<EventItem | null>(null)
  const e = local && event && local.id === event.id ? local : event

  useEffect(() => {
    setLocal(null); setError(''); setAttendees([])
    if (event && leader) api.get<Attendee[]>(`/api/events/${event.id}/attendees`).then(setAttendees).catch(() => undefined)
  }, [event?.id, leader]) // eslint-disable-line react-hooks/exhaustive-deps

  async function respond(r: Rsvp) {
    if (!e) return
    try {
      setLocal(await api.post<EventItem>(`/api/events/${e.id}/rsvp`, { response: r })); onChanged()
      if (leader) api.get<Attendee[]>(`/api/events/${e.id}/attendees`).then(setAttendees).catch(() => undefined)
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not save your answer') }
  }
  async function remove() {
    if (!e || !window.confirm('Cancel this event? People who said they are coming will be told.')) return
    try { await api.del(`/api/events/${e.id}`); onChanged(); onClose() } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not cancel') }
  }

  const canEdit = e && user && (hasRole('ADMIN') || e.createdBy === user.id)
  const opts: [Rsvp, string, typeof Check][] = [['GOING', 'Going', Check], ['MAYBE', 'Maybe', HelpCircle], ['NOT_GOING', "Can't go", X]]
  return (
    <Dialog open={!!e} onClose={onClose} title={e?.title ?? 'Event'}>
      {e && (
        <div className="space-y-4">
          {error && <Alert>{error}</Alert>}
          {e.posterUrl && <a href={e.posterUrl} target="_blank" rel="noreferrer" title="Open full size"><img src={e.posterUrl} alt={`Poster for ${e.title}`} className="mx-auto max-h-80 w-full rounded-lg border object-contain bg-muted/40" /></a>}
          <span className={cn('inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold', CATEGORY_STYLE[e.category])}>{EVENT_CATEGORY_LABEL[e.category]}</span>
          <div className="text-sm"><div className="font-medium">{dateFmt(e.startAt)}, {timeFmt(e.startAt)} – {timeFmt(e.endAt)}</div>
            {e.location && <div className="mt-1 flex items-center gap-1.5 text-muted-foreground"><MapPin className="h-4 w-4" />{e.location}</div>}
            <div className="mt-1 flex items-center gap-1.5 text-muted-foreground"><Bell className="h-4 w-4" />Reminder {e.remindMinutesBefore >= 60 ? `${e.remindMinutesBefore / 60} hour(s)` : `${e.remindMinutesBefore} minutes`} before</div></div>
          {e.description && <p className="whitespace-pre-line text-sm">{e.description}</p>}
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Will you come? <span className="font-normal normal-case">({e.going} going, {e.maybe} maybe)</span></div>
            <div className="flex gap-2">{opts.map(([k, label, Icon]) => (
              <Button key={k} size="sm" variant={e.myResponse === k ? 'default' : 'outline'} onClick={() => respond(k)}><Icon className="h-3.5 w-3.5" />{label}</Button>))}</div>
          </div>
          {leader && attendees.length > 0 && (
            <div><div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Responses</div>
              <ul className="max-h-40 divide-y overflow-y-auto rounded-md border text-sm">{attendees.map((a) => <li key={a.userId} className="flex justify-between px-3 py-1.5"><span>{a.fullName}</span><span className="text-muted-foreground">{a.response === 'GOING' ? 'Going' : a.response === 'MAYBE' ? 'Maybe' : "Can't go"}</span></li>)}</ul></div>
          )}
          {e.createdByName && <p className="text-xs text-muted-foreground">Organised by {e.createdByName}</p>}
          {canEdit && <div className="flex justify-end gap-2 border-t pt-3"><Button size="sm" variant="outline" onClick={() => onEdit(e)}>Edit</Button><Button size="sm" variant="ghost" onClick={remove}>Cancel event</Button></div>}
        </div>
      )}
    </Dialog>
  )
}

// ---------------- create / edit ----------------
function EventForm({ state, onClose, onSaved }: { state: EventItem | { date: string } | null; onClose: () => void; onSaved: () => void }) {
  const editing = state && 'id' in state ? state : null
  const [f, setF] = useState({ title: '', category: 'FRIDAY_FUN' as EventCategory, date: todayISO(), start: '16:00', end: '17:00', location: '', description: '', remind: '60' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [poster, setPoster] = useState<File | null>(null)
  const [dropPoster, setDropPoster] = useState(false)
  const preview = useMemo(() => (poster ? URL.createObjectURL(poster) : null), [poster])
  // Auto-generated poster: stays in step with the form until the person uploads their own picture.
  const [auto, setAuto] = useState(false)
  const [theme, setTheme] = useState(0)

  useEffect(() => {
    if (!state) return
    setError(''); setPoster(null); setDropPoster(false); setAuto(false)
    if (editing) {
      const s = new Date(editing.startAt), e = new Date(editing.endAt)
      const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      setF({ title: editing.title, category: editing.category, date: iso(s), start: hm(s), end: hm(e), location: editing.location ?? '', description: editing.description ?? '', remind: String(editing.remindMinutesBefore) })
    } else setF({ title: '', category: 'FRIDAY_FUN', date: (state as { date: string }).date, start: '16:00', end: '17:00', location: '', description: '', remind: '60' })
  }, [state]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!auto) return
    let cancelled = false
    const t = setTimeout(async () => {
      try {
        const blob = await renderPoster({ title: f.title, kicker: EVENT_CATEGORY_LABEL[f.category], date: f.date, start: f.start, end: f.end, location: f.location, description: f.description, theme })
        if (!cancelled) { setPoster(new File([blob], 'poster.png', { type: 'image/png' })); setDropPoster(false) }
      } catch { if (!cancelled) setError('Could not generate the poster') }
    }, 250)
    return () => { cancelled = true; clearTimeout(t) }
  }, [auto, theme, f.title, f.category, f.date, f.start, f.end, f.location, f.description])

  function generate() { setTheme(CATEGORY_THEME[f.category] ?? 0); setAuto(true) }

  async function submit(e: FormEvent) {
    e.preventDefault(); setError('')
    const startAt = new Date(`${f.date}T${f.start}`), endAt = new Date(`${f.date}T${f.end}`)
    if (endAt <= startAt) return setError('The end time must be after the start time')
    setBusy(true)
    const body = { title: f.title, category: f.category, description: f.description, location: f.location, startAt: startAt.toISOString(), endAt: endAt.toISOString(), remindMinutesBefore: Number(f.remind) }
    try {
      const saved = editing ? await api.put<EventItem>(`/api/events/${editing.id}`, body) : await api.post<EventItem>('/api/events', body)
      if (poster) { const fd = new FormData(); fd.append('file', poster); await api.upload(`/api/events/${saved.id}/poster`, fd) }
      else if (dropPoster && editing?.posterUrl) await api.del(`/api/events/${saved.id}/poster`)
      onSaved()
    }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Could not save') } finally { setBusy(false) }
  }

  return (
    <Dialog open={!!state} onClose={onClose} title={editing ? 'Edit event' : 'New event'}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Field label="Title"><Input value={f.title} maxLength={200} onChange={(e) => setF({ ...f, title: e.target.value })} required /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category"><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as EventCategory })}>{(Object.keys(EVENT_CATEGORY_LABEL) as EventCategory[]).map((c) => <option key={c} value={c}>{EVENT_CATEGORY_LABEL[c]}</option>)}</Select></Field>
          <Field label="Date"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required /></Field>
          <Field label="Starts"><Input type="time" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} required /></Field>
          <Field label="Ends"><Input type="time" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} required /></Field>
        </div>
        <Field label="Location" hint="Optional"><Input value={f.location} maxLength={200} onChange={(e) => setF({ ...f, location: e.target.value })} /></Field>
        <Field label="Description" hint="Optional"><Textarea className="min-h-[72px]" value={f.description} maxLength={1000} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Poster" hint="Optional. Generate one from the details above, or upload your own JPG, PNG or WebP.">
          <div className="flex items-start gap-3">
            {(preview || (editing?.posterUrl && !dropPoster)) && <img src={preview ?? editing?.posterUrl} alt="Poster preview" className="h-40 w-[120px] rounded-md border object-cover" />}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={generate} disabled={!f.title.trim()}><Sparkles className="h-4 w-4" />{auto ? 'Regenerate' : 'Generate from details'}</Button>
                <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border bg-card px-3 text-xs font-medium hover:bg-muted">
                  <ImagePlus className="h-4 w-4" />{poster || editing?.posterUrl ? 'Upload another' : 'Upload picture'}
                  <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) { setAuto(false); setPoster(file); setDropPoster(false) } }} />
                </label>
                {(poster || (editing?.posterUrl && !dropPoster)) && <Button type="button" variant="ghost" size="sm" onClick={() => { setAuto(false); setPoster(null); setDropPoster(true) }}>Remove</Button>}
              </div>
              {auto && (
                <div className="flex items-center gap-1.5" aria-label="Poster colours">
                  {POSTER_THEMES.map((t, i) => (
                    <button key={t.name} type="button" title={t.name} onClick={() => setTheme(i)}
                      className={cn('h-6 w-6 rounded-full border-2', i === theme ? 'border-foreground' : 'border-transparent')}
                      style={{ background: `linear-gradient(135deg, ${t.c1}, ${t.c2})` }} />
                  ))}
                  <span className="ml-1 text-xs text-muted-foreground">Updates as you type</span>
                </div>
              )}
            </div>
          </div>
        </Field>
        <Field label="Remind people who said yes or maybe"><Select value={f.remind} onChange={(e) => setF({ ...f, remind: e.target.value })}>
          <option value="15">15 minutes before</option><option value="30">30 minutes before</option><option value="60">1 hour before</option><option value="120">2 hours before</option><option value="1440">1 day before</option></Select></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>{editing ? 'Save changes' : 'Create event'}</Button></div>
      </form>
    </Dialog>
  )
}


// ---------------- admin: birthday name list ----------------
function BirthdayListDialog({ open, onClose, onChanged }: { open: boolean; onClose: () => void; onChanged: () => void }) {
  const [rows, setRows] = useState<BirthdayListEntry[] | null>(null)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [m, setM] = useState('1')
  const [d, setD] = useState('1')
  const [q, setQ] = useState('')

  const load = useCallback(() => api.get<BirthdayListEntry[]>('/api/admin/birthdays').then(setRows).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load the list')), [])
  useEffect(() => { if (open) { setError(''); setQ(''); load() } }, [open, load])

  async function add(e: FormEvent) {
    e.preventDefault(); setError('')
    try { await api.post('/api/admin/birthdays', { fullName: name, month: Number(m), day: Number(d) }); setName(''); await load(); onChanged() }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Could not add') }
  }
  async function remove(id: number) {
    try { await api.del(`/api/admin/birthdays/${id}`); await load(); onChanged() } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not remove') }
  }

  const shown = (rows ?? []).filter((r) => !q || r.fullName.toLowerCase().includes(q.toLowerCase()))
  return (
    <Dialog open={open} onClose={onClose} title="Team birthday list" wide>
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <p className="text-sm text-muted-foreground">These names appear on the calendar even before the person has an account. When someone adds their own birthday in My Profile, theirs is used instead. Day and month only.</p>
        <form onSubmit={add} className="grid gap-2 sm:grid-cols-[1fr_150px_80px_auto]">
          <Input placeholder="Full name" value={name} maxLength={150} onChange={(e) => setName(e.target.value)} required aria-label="Full name" />
          <Select value={m} onChange={(e) => setM(e.target.value)} aria-label="Month">{MONTH_NAMES.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</Select>
          <Input type="number" min={1} max={31} value={d} onChange={(e) => setD(e.target.value)} required aria-label="Day" />
          <Button type="submit" disabled={!name.trim()}>Add</Button>
        </form>
        <Input placeholder="Search the list" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the list" />
        {!rows ? <Spinner /> : (
          <ul className="max-h-[320px] divide-y overflow-y-auto rounded-lg border">
            {shown.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{r.fullName}</span>
                <span className="text-muted-foreground">{r.day} {MONTH_NAMES[r.month - 1]}</span>
                <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" aria-label={`Remove ${r.fullName}`} onClick={() => remove(r.id)}><Trash2 className="h-4 w-4" /></Button>
              </li>
            ))}
            {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">No names match.</li>}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">{rows?.length ?? 0} names in the list.</p>
      </div>
    </Dialog>
  )
}
