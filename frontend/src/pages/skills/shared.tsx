import { cn } from '@/lib/utils'
import { LEVEL_LABEL } from '@/types'

/** Background colour per level (0 = not rated ... 4 = expert). Used by the skill bars and the team heat-map. */
export const LEVEL_BG = [
  'bg-muted text-muted-foreground',
  'bg-primary/20 text-foreground',
  'bg-primary/45 text-foreground',
  'bg-primary/75 text-primary-foreground',
  'bg-primary text-primary-foreground',
]

export function LevelPill({ level }: { level: number }) {
  return <span className={cn('inline-flex min-w-[28px] items-center justify-center rounded px-1.5 py-0.5 text-xs font-semibold tabular-nums', LEVEL_BG[level] ?? LEVEL_BG[0])} title={LEVEL_LABEL[level]}>{level || '–'}</span>
}

/** Four clickable segments. Clicking the current level again clears it. */
export function LevelPicker({ level, target, onChange, disabled }: { level: number; target?: number; onChange: (l: number) => void; disabled?: boolean }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Skill level">
      {[1, 2, 3, 4].map((l) => (
        <button key={l} type="button" disabled={disabled} onClick={() => onChange(level === l ? 0 : l)}
          title={`${LEVEL_LABEL[l]}${target === l ? ' (team target)' : ''}`}
          className={cn('relative h-7 w-9 rounded text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            level >= l ? LEVEL_BG[Math.max(level, 1)] : 'bg-muted text-muted-foreground hover:bg-muted/60',
            target === l && 'ring-2 ring-warning ring-offset-1 ring-offset-card')}>
          {l}
        </button>
      ))}
    </div>
  )
}
