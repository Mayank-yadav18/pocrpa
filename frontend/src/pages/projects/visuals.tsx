import { Ban, Check, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DEV_LABEL, DEV_STEPS, HEALTH_LABEL, PRIORITY_LABEL, STAGES, STAGE_LABEL, type DevSubstage, type IssueKind, type ProjectHealth, type ProjectPriority, type ProjectStage } from '@/types'

// ---- shared colours -------------------------------------------------------------------------------------------
export const HEALTH_DOT: Record<ProjectHealth, string> = { GREEN: 'bg-emerald-500', AMBER: 'bg-amber-500', RED: 'bg-red-500' }
export const HEALTH_TEXT: Record<ProjectHealth, string> = { GREEN: 'text-emerald-600 dark:text-emerald-400', AMBER: 'text-amber-600 dark:text-amber-400', RED: 'text-red-600 dark:text-red-400' }
export const HEALTH_HEX: Record<ProjectHealth, string> = { GREEN: '#10b981', AMBER: '#f59e0b', RED: '#ef4444' }

/** Criticality scale: slate -> amber -> orange -> red. Used for badges, bars and charts so a colour always means the same thing. */
export const CRIT_HEX: Record<ProjectPriority, string> = { LOW: '#94a3b8', MEDIUM: '#f59e0b', HIGH: '#f97316', CRITICAL: '#dc2626' }
export const CRIT_BG: Record<ProjectPriority, string> = {
  LOW: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  MEDIUM: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
  HIGH: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200',
  CRITICAL: 'bg-red-600 text-white',
}
export const CRIT_ORDER: ProjectPriority[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']

export function CriticalityBadge({ level, className }: { level: ProjectPriority; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide', CRIT_BG[level], className)}>
    {level === 'CRITICAL' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />}{PRIORITY_LABEL[level]}
  </span>
}

export function HealthPill({ health }: { health: ProjectHealth }) {
  return <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold', HEALTH_TEXT[health])}><span className={cn('h-2.5 w-2.5 rounded-full', HEALTH_DOT[health])} />{HEALTH_LABEL[health]}</span>
}

export function KindIcon({ kind, className }: { kind: IssueKind; className?: string }) {
  return kind === 'BLOCKER' ? <Ban className={className} aria-label="Blocker" /> : <Zap className={className} aria-label="Challenge" />
}

// ---- stage tracker (Intake -> Live) ------------------------------------------------------------------------------
/** Big stepper: finished stages are ticked, the current stage glows in the project's health colour. */
export function StageTracker({ stage, health }: { stage: ProjectStage; health: ProjectHealth }) {
  const cur = STAGES.indexOf(stage)
  return (
    <ol className="flex items-start" aria-label="Project stage">
      {STAGES.map((st, i) => {
        const done = i < cur, now = i === cur
        return (
          <li key={st} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && <span className={cn('absolute left-[-50%] top-4 h-1 w-full rounded', i <= cur ? 'bg-primary' : 'bg-muted')} aria-hidden />}
            <span className={cn('relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-all',
              done && 'border-primary bg-primary text-primary-foreground',
              now && 'scale-110 text-white shadow-lg ring-4 ring-offset-2 ring-offset-card',
              !done && !now && 'border-muted-foreground/30 bg-card text-muted-foreground')}
              style={now ? { background: HEALTH_HEX[health], borderColor: HEALTH_HEX[health], ['--tw-ring-color' as string]: HEALTH_HEX[health] + '55' } : undefined}>
              {done ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span className={cn('mt-1.5 text-xs', now ? 'font-bold text-foreground' : 'text-muted-foreground')}>{STAGE_LABEL[st]}</span>
          </li>
        )
      })}
    </ol>
  )
}

/** Small five-segment bar for tables and cards. */
export function MiniStages({ stage, health }: { stage: ProjectStage; health: ProjectHealth }) {
  const cur = STAGES.indexOf(stage)
  return (
    <div className="flex items-center gap-1" title={`Stage: ${STAGE_LABEL[stage]}`}>
      {STAGES.map((st, i) => <span key={st} className={cn('h-2 w-6 rounded-full', i < cur && 'bg-primary/70', i > cur && 'bg-muted')} style={i === cur ? { background: HEALTH_HEX[health] } : undefined} />)}
      <span className="ml-1 text-xs font-medium">{STAGE_LABEL[stage]}</span>
    </div>
  )
}

/** The development stage broken down: Planning -> Coding -> Code review -> Testing -> Ready for UAT. */
export function DevTracker({ step }: { step?: DevSubstage }) {
  const cur = step ? DEV_STEPS.indexOf(step) : -1
  return (
    <ol className="grid grid-cols-5 gap-1.5" aria-label="Development step">
      {DEV_STEPS.map((s, i) => (
        <li key={s} className="text-center">
          <div className={cn('h-2.5 rounded-full', i < cur && 'bg-blue-400', i === cur && 'bg-blue-600 ring-2 ring-blue-300 dark:ring-blue-800', i > cur && 'bg-muted')} />
          <div className={cn('mt-1 text-[11px] leading-tight', i === cur ? 'font-bold text-foreground' : 'text-muted-foreground')}>{DEV_LABEL[s]}</div>
        </li>
      ))}
    </ol>
  )
}

/** Circular progress. */
export function ProgressRing({ pct, health, size = 84 }: { pct: number; health: ProjectHealth; size?: number }) {
  const r = (size - 12) / 2, c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${pct}% complete`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth={9} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={HEALTH_HEX[health]} strokeWidth={9} strokeLinecap="round"
        strokeDasharray={`${(c * pct) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="fill-foreground text-lg font-bold">{pct}%</text>
    </svg>
  )
}

export const daysSince = (iso?: string) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86400000) : null)
export const ageText = (iso?: string) => { const d = daysSince(iso); return d == null ? 'No report yet' : d === 0 ? 'Today' : d === 1 ? '1 day ago' : `${d} days ago` }
