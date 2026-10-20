import { cn } from '@/lib/utils'
import { todayISO } from '@/lib/dates'
import type { Project, ProjectPriority } from '@/types'

export const PRIORITY_TONE: Record<ProjectPriority, 'neutral' | 'primary' | 'warning' | 'danger'> = { LOW: 'neutral', MEDIUM: 'primary', HIGH: 'warning', CRITICAL: 'danger' }
export const dShort = (d?: string) => (d ? new Date(d + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—')
export const overdue = (p: Project) => !!p.targetDate && p.status === 'ACTIVE' && p.targetDate < todayISO() && p.stage !== 'LIVE'

export function Progress({ pct, className }: { pct: number; className?: string }) {
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', className)} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
    </div>
  )
}
