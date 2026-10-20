import { useMemo, useState } from 'react'
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from 'recharts'
import { cn } from '@/lib/utils'
import type { SkillMatrix } from '@/types'
import { Avatar } from '@/components/ui/misc'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

// Distinct, colour-blind-friendly series colours; the team average is always a grey dashed line.
const COLORS = ['#2563eb', '#db2777', '#059669', '#d97706', '#7c3aed']
const MAX_COMPARE = 5

type Axis = 'category' | 'skill'

const short = (s: string) => s.replace('Communication & Leadership', 'Soft skills').replace('Database & Analytics', 'Data').replace('Automation Anywhere', 'A360')

/** Spider (radar) charts of the team: compare people with each other and with the team average, plus one small chart per person. */
export default function TeamRadar({ data }: { data: SkillMatrix }) {
  const [axis, setAxis] = useState<Axis>('category')
  const [picked, setPicked] = useState<number[]>(() => data.people.slice(0, 2).map((p) => p.userId))

  const axes = useMemo(() => {
    const cats = data.catalog.filter((c) => c.skills.length)
    if (axis === 'category') return cats.map((c) => ({ key: `c${c.id}`, label: short(c.name), skills: c.skills.map((s) => String(s.id)) }))
    return cats.flatMap((c) => c.skills.map((s) => ({ key: `s${s.id}`, label: short(s.name), skills: [String(s.id)] })))
  }, [data.catalog, axis])

  /** 0-100 for each axis. Category = average level of the RATED skills / 4 (same rule as My skills); skill = level / 4. */
  const scoreOf = (levels: Record<string, number>) => {
    const out: Record<string, number> = {}
    axes.forEach((a) => {
      const rated = a.skills.map((id) => levels[id] ?? 0).filter((l) => l > 0)
      out[a.key] = rated.length ? Math.round((rated.reduce((s, l) => s + l, 0) * 100) / (4 * rated.length)) : 0
    })
    return out
  }

  const people = data.people
  const scores = useMemo(() => new Map(people.map((p) => [p.userId, scoreOf(p.levels)])), [people, axes]) // eslint-disable-line react-hooks/exhaustive-deps
  const teamAvg = useMemo(() => {
    const out: Record<string, number> = {}
    axes.forEach((a) => {
      const vals = people.map((p) => scores.get(p.userId)![a.key])
      out[a.key] = vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : 0
    })
    return out
  }, [axes, people, scores])

  if (people.length === 0 || axes.length < 3) return null

  const chosen = picked.map((id) => people.find((p) => p.userId === id)).filter(Boolean) as typeof people
  const rows = axes.map((a) => ({
    axis: a.label,
    'Team average': teamAvg[a.key],
    ...Object.fromEntries(chosen.map((p) => [p.fullName, scores.get(p.userId)![a.key]])),
  }))

  const toggle = (id: number) => setPicked((cur) => cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX_COMPARE ? [...cur.slice(1), id] : [...cur, id])
  const tick = { fill: 'hsl(var(--muted-foreground))', fontSize: axis === 'skill' ? 9 : 11 }

  return (
    <Card>
      <CardHeader>
        <div><CardTitle>Skill spider chart</CardTitle><CardDescription>Compare team members with each other and with the team average. Scores are percentages (4 = Expert = 100%).</CardDescription></div>
        <div className="inline-flex rounded-lg border bg-card p-0.5 text-xs font-medium" role="group" aria-label="Chart axes">
          {([['category', 'By category'], ['skill', 'By skill']] as const).map(([k, label]) => (
            <button key={k} onClick={() => setAxis(k)} aria-pressed={axis === k} className={cn('rounded-md px-3 py-1.5', axis === k ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>{label}</button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <div className={cn(axis === 'skill' ? 'h-[420px]' : 'h-[340px]')}>
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={rows} outerRadius={axis === 'skill' ? '68%' : '72%'}>
                <PolarGrid stroke="hsl(var(--border))" />
                <PolarAngleAxis dataKey="axis" tick={tick} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Radar name="Team average" dataKey="Team average" stroke="#64748b" strokeDasharray="5 4" fill="#64748b" fillOpacity={0.08} strokeWidth={2} />
                {chosen.map((p, i) => <Radar key={p.userId} name={p.fullName} dataKey={p.fullName} stroke={COLORS[i % COLORS.length]} fill={COLORS[i % COLORS.length]} fillOpacity={0.14} strokeWidth={2} />)}
                <Tooltip formatter={(v: number) => `${v}%`} contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div>
            <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Compare (up to {MAX_COMPARE})</div>
            <div className="mb-3 flex items-center gap-2 text-sm"><span className="inline-block h-0 w-5 border-t-2 border-dashed border-slate-500" />Team average</div>
            <ul className="max-h-[300px] space-y-1 overflow-y-auto pr-1">
              {people.map((p) => {
                const idx = picked.indexOf(p.userId)
                return (
                  <li key={p.userId}>
                    <button onClick={() => toggle(p.userId)} aria-pressed={idx >= 0} className={cn('flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left text-sm hover:bg-muted', idx >= 0 ? 'border-foreground/30 bg-muted/60' : 'border-transparent')}>
                      <span className="h-3 w-3 shrink-0 rounded-full border" style={{ background: idx >= 0 ? COLORS[idx % COLORS.length] : 'transparent', borderColor: idx >= 0 ? COLORS[idx % COLORS.length] : 'hsl(var(--border))' }} />
                      <span className="min-w-0 flex-1 truncate">{p.fullName}</span>
                      <span className="text-xs tabular-nums text-muted-foreground">{p.overallScore}%</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>

        <div>
          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Everyone at a glance (click to compare)</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {people.map((p) => {
              const sc = scores.get(p.userId)!
              const mini = axes.map((a) => ({ axis: a.label, v: sc[a.key] }))
              return (
                <button key={p.userId} onClick={() => toggle(p.userId)} className={cn('rounded-lg border bg-card p-2 text-left hover:bg-muted/50', picked.includes(p.userId) && 'ring-2 ring-primary')} aria-label={`Compare ${p.fullName}`}>
                  <div className="flex items-center gap-2"><Avatar name={p.fullName} size={22} /><span className="truncate text-xs font-medium">{p.fullName}</span></div>
                  <div className="h-32">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={mini} outerRadius="75%">
                        <PolarGrid stroke="hsl(var(--border))" />
                        <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                        <Radar dataKey="v" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.3} strokeWidth={1.5} isAnimationActive={false} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="text-center text-[11px] text-muted-foreground">{p.overallScore}% overall</div>
                </button>
              )
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
