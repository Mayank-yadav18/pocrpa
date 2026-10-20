import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Award, Cake, CalendarDays, CalendarOff, Clock, Gauge, Lightbulb, Radar as RadarIcon, Users } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useAuth } from '@/lib/auth'
import { api } from '@/lib/api'
import { greeting } from '@/lib/utils'
import { addDays, iso, startOfWeek } from '@/lib/dates'
import { EVENT_CATEGORY_LABEL, type AttendanceEntry, type AppNotification, type Birthday, type DashboardSummary, type EventItem, type SkillProfile } from '@/types'
import { ROLE_LABEL } from '@/types'
import { BRAND } from '@/lib/brand'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar } from '@/components/ui/misc'
import { daysUntil, whenText, birthdayLabel } from '@/lib/birthdays'

function Kpi({ icon: Icon, label, value, hint, tone = 'primary' }: { icon: typeof Clock; label: string; value: string; hint: string; tone?: 'primary' | 'success' | 'warning' }) {
  const color = { primary: 'bg-accent text-accent-foreground', success: 'bg-success/15 text-success', warning: 'bg-warning/15 text-warning' }[tone]
  const bar = { primary: 'bg-primary', success: 'bg-success', warning: 'bg-warning' }[tone]
  return (
    <Card className="lift relative overflow-hidden">
      <span className={`absolute inset-y-3 left-0 w-1 rounded-r ${bar}`} />
      <CardContent className="flex items-center gap-4 p-5">
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${color}`}><Icon className="h-6 w-6" /></div>
        <div className="min-w-0">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
          <div className="text-2xl font-semibold leading-tight">{value}</div>
          <div className="truncate text-xs text-muted-foreground">{hint}</div>
        </div>
      </CardContent>
    </Card>
  )
}

const STATUS_LABEL = { AVAILABLE: 'Available', LEAVE: 'On leave', OOO: 'Out of office' } as const

export default function Dashboard() {
  const { user, hasRole } = useAuth()
  const [summary, setSummary] = useState<DashboardSummary | null>(null)

  const [entries, setEntries] = useState<AttendanceEntry[]>([])
  const [skillProfile, setSkillProfile] = useState<SkillProfile | null>(null)
  const [events, setEvents] = useState<EventItem[]>([])
  const [notes, setNotes] = useState<AppNotification[]>([])
  const [birthdays, setBirthdays] = useState<Birthday[]>([])
  const monday = useMemo(() => startOfWeek(new Date()), [])

  useEffect(() => {
    api.get<DashboardSummary>('/api/dashboard/summary').then(setSummary).catch(() => undefined)
    api.get<AppNotification[]>('/api/notifications').then((n) => setNotes(n.slice(0, 4))).catch(() => undefined)
    api.get<EventItem[]>('/api/events/upcoming?limit=3').then(setEvents).catch(() => undefined)
    api.get<Birthday[]>('/api/birthdays').then(setBirthdays).catch(() => undefined)
    api.get<SkillProfile>('/api/skills/my').then(setSkillProfile).catch(() => undefined)
    api.get<AttendanceEntry[]>(`/api/attendance?from=${iso(monday)}&to=${iso(addDays(monday, 6))}`).then(setEntries).catch(() => undefined)
  }, [monday])

  // productive hours per weekday (break time is not counted)
  const hoursData = useMemo(() => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((day, i) => {
    const key = iso(addDays(monday, i))
    const hours = entries.filter((e) => e.workDate === key && e.activityType !== 'BREAK').reduce((t, e) => t + e.hours, 0)
    return { day, hours: Math.round(hours * 10) / 10 }
  }), [entries, monday])
  if (!user) return null

  const nextBirthdays = birthdays.map((b) => ({ b, in: daysUntil(b) })).sort((a, c) => a.in - c.in).slice(0, 4)
  const weekHours = summary?.hoursThisWeek ?? 0
  const weekPct = Math.min(100, (weekHours / 40) * 100)
  const leader = hasRole('ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD')
  const status = (summary?.workStatus ?? user.workStatus) as keyof typeof STATUS_LABEL

  return (
    <>
      <section className="relative mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-[#1b1464] via-[#2438d6] to-[#0b8fd6] p-6 text-white shadow-card sm:p-8">
        <div className="dots absolute inset-0 opacity-50" />
        <div className="float-a absolute -right-16 -top-20 h-72 w-72 rounded-full bg-fuchsia-500/35 blur-3xl" /><div className="float-b absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-teal-300/25 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-white/70">
              <span className={`pulse-dot h-2 w-2 rounded-full ${status === 'AVAILABLE' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              {STATUS_LABEL[status] ?? status} &middot; {ROLE_LABEL[user.role]}{user.teamName ? ` · ${user.teamName}` : ''}
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{greeting()}, {user.fullName.split(' ')[0]}</h1>
            <p className="mt-1.5 text-base text-white/80">{BRAND.tagline}</p>
          </div>
          <div className="w-full max-w-xs">
            <div className="mb-1.5 flex justify-between text-xs text-white/75"><span>This week</span><span>{weekHours} of 40 h</span></div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/15"><div className="grow-x h-full rounded-full bg-gradient-to-r from-[hsl(176,85%,55%)] to-[hsl(205,95%,68%)]" style={{ width: `${weekPct}%` }} /></div>
            <p className="mt-1.5 text-xs text-white/65">{weekPct >= 100 ? 'Week goal reached. Great work!' : `${Math.round(weekPct)}% of the weekly goal`}</p>
          </div>
        </div>
        <div className="relative mt-6 flex flex-wrap gap-2">
          {[
            { to: '/attendance', icon: Clock, label: 'Log hours' }, { to: '/leave', icon: CalendarOff, label: 'Plan leave' },
            { to: '/skills', icon: RadarIcon, label: 'Update skills' }, { to: '/innovation', icon: Lightbulb, label: 'Share an idea' }, { to: '/events', icon: CalendarDays, label: 'See events' },
          ].map((a) => (
            <Link key={a.to} to={a.to} className="flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium backdrop-blur hover:bg-white/20">
              <a.icon className="h-4 w-4 text-[hsl(176,85%,66%)]" /> {a.label}
            </Link>
          ))}
        </div>
      </section>

      {!!summary?.pendingApprovals && (
        <Link to="/leave?tab=approvals" className="mb-4 flex items-center justify-between rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm transition-colors hover:bg-warning/15">
          <span><strong>{summary.pendingApprovals}</strong> leave request{summary.pendingApprovals > 1 ? 's are' : ' is'} waiting for your approval</span>
          <span className="font-medium text-primary">Review &rarr;</span>
        </Link>
      )}

      <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Clock} label="Hours this week" value={summary ? `${summary.hoursThisWeek}h` : '—'} hint="Productive hours" />
        <Kpi icon={Gauge} label="Skill score" value={summary ? `${summary.skillScore}%` : '—'} hint="Average of your rated skills" tone="success" />
        <Kpi icon={Award} label="Certifications" value={summary ? String(summary.certCount) : '—'} hint={summary?.certAttention ? `${summary.certAttention} need attention` : 'All up to date'} tone={summary?.certAttention ? 'warning' : 'success'} />
        <Kpi icon={CalendarOff} label="Leave balance" value={`${summary?.leaveBalance ?? user.leaveBalance} days`} hint="Available this year" />
      </div>

      <div className="stagger mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div><CardTitle>Hours logged this week</CardTitle><CardDescription>Work, meeting and training hours per day</CardDescription></div>
            <Link to="/attendance" className="text-sm font-medium text-primary hover:underline">Open attendance</Link>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={hoursData} margin={{ left: -20, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="hrs" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} />
                  <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                  <Area type="monotone" dataKey="hours" stroke="hsl(var(--primary))" strokeWidth={2.5} fill="url(#hrs)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div><CardTitle>Skill profile</CardTitle><CardDescription>Strength by category</CardDescription></div>
            <Link to="/skills" className="text-sm font-medium text-primary hover:underline">Open skills</Link>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={(skillProfile?.categories ?? []).map((c) => ({ skill: c.category.replace('Communication & Leadership', 'Soft skills').replace('Database & Analytics', 'Data'), score: c.score }))} outerRadius="72%">
                  <PolarGrid stroke="hsl(var(--border))" />
                  <PolarAngleAxis dataKey="skill" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <Radar dataKey="score" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.25} strokeWidth={2} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="stagger mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader><div><CardTitle>Upcoming events</CardTitle><CardDescription>Team engagement calendar</CardDescription></div><Link to="/events" className="text-sm font-medium text-primary hover:underline">All events</Link></CardHeader>
          <CardContent>
            {events.length === 0 ? <EmptyNote icon={Activity} text="No upcoming events." /> : (
              <ul className="space-y-2.5">
                {events.map((e) => (
                  <li key={e.id} className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-md bg-accent text-accent-foreground"><span className="text-[10px] font-semibold uppercase leading-none">{new Date(e.startAt).toLocaleDateString('en-IN', { month: 'short' })}</span><span className="text-base font-semibold leading-tight">{new Date(e.startAt).getDate()}</span></div>
                    <div className="min-w-0"><div className="truncate text-sm font-medium">{e.title}</div><div className="truncate text-xs text-muted-foreground">{new Date(e.startAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} · {EVENT_CATEGORY_LABEL[e.category]}</div></div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><div><CardTitle>Recent updates</CardTitle><CardDescription>Your latest notifications</CardDescription></div></CardHeader>
          <CardContent>
            {notes.length === 0 ? <EmptyNote icon={Activity} text="You are all caught up." /> : (
              <ul className="space-y-2.5">{notes.map((n) => (
                <li key={n.id} className="flex items-start gap-2.5 text-sm">{!n.read ? <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" /> : <span className="mt-1.5 h-2 w-2 shrink-0" />}
                  <div className="min-w-0"><div className="truncate font-medium">{n.title}</div>{n.message && <div className="truncate text-xs text-muted-foreground">{n.message}</div>}</div></li>
              ))}</ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><div><CardTitle>Birthdays</CardTitle><CardDescription>Coming up in the team</CardDescription></div><Link to="/events" className="text-sm font-medium text-primary hover:underline">Calendar</Link></CardHeader>
          <CardContent>
            {nextBirthdays.length === 0 ? <EmptyNote icon={Cake} text="No birthdays added yet. Add yours in My Profile." /> : (
              <ul className="space-y-2.5">{nextBirthdays.map(({ b, in: n }) => (
                <li key={b.userId} className="flex items-center gap-3"><Avatar name={b.fullName} src={b.photoUrl} size={36} />
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{b.fullName}</div><div className="text-xs text-muted-foreground">{birthdayLabel(b)}</div></div>
                  <span className={`text-xs font-semibold ${n === 0 ? 'text-pink-600' : 'text-muted-foreground'}`}>{whenText(n)}</span></li>
              ))}</ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><div><CardTitle>{leader ? 'Your people' : 'Your team'}</CardTitle><CardDescription>Based on the reporting structure</CardDescription></div></CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-accent text-accent-foreground"><Users className="h-6 w-6" /></div>
              <div>
                <div className="text-2xl font-semibold">{leader ? summary?.teamSize ?? '—' : (user.managerName ?? '—')}</div>
                <div className="text-xs text-muted-foreground">{leader ? 'people in your reporting line' : 'your manager'}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

function EmptyNote({ icon: Icon, text }: { icon: typeof Activity; text: string }) {
  return (
    <div className="flex flex-col items-center py-6 text-center">
      <Icon className="mb-2 h-6 w-6 text-muted-foreground/60" />
      <p className="max-w-[220px] text-sm text-muted-foreground">{text}</p>
    </div>
  )
}
