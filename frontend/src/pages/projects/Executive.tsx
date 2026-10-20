import { useMemo } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, Bar, BarChart, XAxis, YAxis, Legend, CartesianGrid } from 'recharts'
import { AlertOctagon, Siren } from 'lucide-react'
import { cn } from '@/lib/utils'
import { HEALTH_LABEL, PRIORITY_LABEL, type Project, type ProjectHealth, type ProjectIssue } from '@/types'
import { Avatar } from '@/components/ui/misc'
import { Card } from '@/components/ui/card'
import { ageText, CRIT_HEX, CRIT_ORDER, CriticalityBadge, HEALTH_HEX, HealthPill, KindIcon, MiniStages, daysSince } from './visuals'
import { dShort, overdue, Progress } from './shared'

export default function Executive({ projects, issues, onOpen }: { projects: Project[]; issues: ProjectIssue[]; onOpen: (id: number) => void }) {
  const active = useMemo(() => projects.filter((p) => p.status === 'ACTIVE'), [projects])
  const open = useMemo(() => issues.filter((i) => i.status !== 'RESOLVED'), [issues])

  const health = (['GREEN', 'AMBER', 'RED'] as ProjectHealth[]).map((h) => ({ name: HEALTH_LABEL[h], key: h, value: active.filter((p) => p.health === h).length })).filter((d) => d.value > 0)

  const byMgr = useMemo(() => {
    const m = new Map<string, Project[]>()
    active.forEach((p) => { const k = p.ownerName ?? 'Unassigned'; m.set(k, [...(m.get(k) ?? []), p]) })
    return [...m.entries()].map(([name, list]) => ({ name, list })).sort((a, b) => a.name.localeCompare(b.name))
  }, [active])

  const bar = byMgr.map(({ name, list }) => {
    const ids = new Set(list.map((p) => p.id))
    const row: Record<string, string | number> = { name: name.split(' ')[0] }
    CRIT_ORDER.forEach((c) => { row[c] = open.filter((i) => ids.has(i.projectId) && i.criticality === c).length })
    return row
  })

  const attention = [...open].filter((i) => i.criticality === 'CRITICAL' || i.criticality === 'HIGH' || i.kind === 'BLOCKER')
    .sort((a, b) => CRIT_ORDER.indexOf(a.criticality) - CRIT_ORDER.indexOf(b.criticality) || (a.raisedAt < b.raisedAt ? -1 : 1)).slice(0, 8)

  const stale = active.filter((p) => (daysSince(p.lastReportAt) ?? 999) > 7).length

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Open blockers" value={open.filter((i) => i.kind === 'BLOCKER').length} tone="bad" />
        <Stat label="Open challenges" value={open.filter((i) => i.kind === 'CHALLENGE').length} tone="warn" />
        <Stat label="Critical items" value={open.filter((i) => i.criticality === 'CRITICAL').length} tone="bad" />
        <Stat label="Reports overdue (7d+)" value={stale} tone={stale ? 'warn' : undefined} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-4">
          <h3 className="mb-2 text-sm font-semibold">Portfolio health</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart><Pie data={health} dataKey="value" nameKey="name" innerRadius={48} outerRadius={72} paddingAngle={3}>{health.map((d) => <Cell key={d.key} fill={HEALTH_HEX[d.key]} />)}</Pie><Tooltip /><Legend /></PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-4 lg:col-span-2">
          <h3 className="mb-2 text-sm font-semibold">Open issues by project manager and criticality</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bar}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Legend />
                {[...CRIT_ORDER].reverse().map((c) => <Bar key={c} dataKey={c} name={PRIORITY_LABEL[c]} stackId="a" fill={CRIT_HEX[c]} />)}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="p-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Siren className="h-4 w-4 text-red-600" />Needs your attention</h3>
        {attention.length === 0 ? <div className="py-6 text-center text-sm text-muted-foreground">No blockers or high-criticality items. Everything is moving.</div> : (
          <div className="space-y-2">
            {attention.map((i) => (
              <button key={i.id} onClick={() => onOpen(i.projectId)} className="flex w-full items-start gap-3 rounded-lg border bg-card p-3 text-left hover:bg-muted/50" style={{ borderLeft: `5px solid ${CRIT_HEX[i.criticality]}` }}>
                <KindIcon kind={i.kind} className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">{i.title}</div>
                  <div className="text-xs text-muted-foreground">{i.projectCode} · {i.projectName} · {i.ownerName ? `Owner ${i.ownerName}` : 'No owner'} · open {daysSince(i.raisedAt)}d</div>
                  {i.ask && <div className="mt-1 text-xs"><span className="font-semibold">Needed: </span>{i.ask}</div>}
                </div>
                <CriticalityBadge level={i.criticality} />
              </button>
            ))}
          </div>
        )}
      </Card>

      <div className="space-y-4">
        {byMgr.map(({ name, list }) => (
          <Card key={name} className="p-4">
            <div className="mb-3 flex items-center gap-3">
              <Avatar name={name} size={34} />
              <div><div className="text-sm font-semibold">{name}</div><div className="text-xs text-muted-foreground">Project manager · {list.length} active project{list.length === 1 ? '' : 's'}</div></div>
            </div>
            <div className="divide-y">
              {list.map((p) => (
                <button key={p.id} onClick={() => onOpen(p.id)} className="grid w-full items-center gap-3 py-2.5 text-left hover:bg-muted/40 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,1fr)_auto]">
                  <div className="min-w-0"><div className="truncate text-sm font-semibold">{p.name}</div><div className="text-xs text-muted-foreground">{p.code} · due <span className={cn(overdue(p) && 'font-semibold text-red-600')}>{dShort(p.targetDate)}</span></div></div>
                  <div><MiniStages stage={p.stage} health={p.health} /><Progress pct={p.progressPct} className="mt-1.5" /></div>
                  <div className="text-xs">
                    <div className="truncate">Dev: <span className="font-medium">{p.primaryDeveloper?.fullName ?? '—'}</span></div>
                    <div className="mt-0.5 flex items-center gap-2">
                      <span className={cn('inline-flex items-center gap-1', p.openBlockers && 'font-semibold text-red-600')}><AlertOctagon className="h-3 w-3" />{p.openBlockers}</span>
                      <span className={cn(p.openChallenges && 'font-semibold text-amber-600')}>{p.openChallenges} ch.</span>
                      {p.topCriticality && <CriticalityBadge level={p.topCriticality} />}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 md:justify-end"><HealthPill health={p.health} /><span className={cn('text-[11px]', (daysSince(p.lastReportAt) ?? 999) > 7 ? 'font-semibold text-amber-700' : 'text-muted-foreground')}>{ageText(p.lastReportAt)}</span></div>
                </button>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'warn' | 'bad' }) {
  return (
    <Card className="p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={cn('mt-1 text-2xl font-bold', tone === 'bad' && value > 0 && 'text-red-600 dark:text-red-400', tone === 'warn' && value > 0 && 'text-amber-600 dark:text-amber-400')}>{value}</div>
    </Card>
  )
}
