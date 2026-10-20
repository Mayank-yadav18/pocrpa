import { useEffect, useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { DEV_LABEL, DEV_STEPS, HEALTH_LABEL, PRIORITY_LABEL, STAGES, STAGE_LABEL, type DevSubstage, type IssueKind, type Project, type ProjectHealth, type ProjectPriority, type ProjectStage } from '@/types'
import { Dialog } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Alert, Field, Input, Select, Textarea } from '@/components/ui/form'
import { CRIT_HEX, CRIT_ORDER, HEALTH_HEX, KindIcon } from './visuals'

interface IssueRow { kind: IssueKind; title: string; description: string; criticality: ProjectPriority; ownerId: string; ask: string }

/**
 * Post a report on a project. Two kinds:
 *  - Weekly status: where the project stands, what was done, what is next, plus any blockers and challenges.
 *  - Development progress: the development step it is in, the blocker, the challenge and how critical it is.
 */
export default function ReportDialog({ project, open, initialKind, onClose, onPosted }: {
  project: Project; open: boolean; initialKind: 'STATUS' | 'DEV'; onClose: () => void; onPosted: () => void
}) {
  const [kind, setKind] = useState<'STATUS' | 'DEV'>(initialKind)
  const [stage, setStage] = useState<ProjectStage>(project.stage)
  const [step, setStep] = useState<DevSubstage>(project.devSubstage ?? 'CODING')
  const [health, setHealth] = useState<ProjectHealth>(project.health)
  const [progress, setProgress] = useState(String(project.progressPct))
  const [summary, setSummary] = useState('')
  const [done, setDone] = useState('')
  const [next, setNext] = useState('')
  const [issues, setIssues] = useState<IssueRow[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setKind(initialKind); setStage(initialKind === 'DEV' ? 'BUILD' : project.stage); setStep(project.devSubstage ?? 'CODING'); setHealth(project.health)
    setProgress(String(project.progressPct)); setSummary(''); setDone(''); setNext(''); setIssues([]); setError('')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialKind, project.id])

  const owners = [...(project.ownerId ? [{ id: project.ownerId, name: project.ownerName ?? 'Owner' }] : []), ...project.team.filter((m) => m.userId !== project.ownerId).map((m) => ({ id: m.userId, name: m.fullName }))]
  const addIssue = (k: IssueKind) => setIssues((l) => [...l, { kind: k, title: '', description: '', criticality: k === 'BLOCKER' ? 'HIGH' : 'MEDIUM', ownerId: '', ask: '' }])
  const patch = (i: number, p: Partial<IssueRow>) => setIssues((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const showStep = kind === 'DEV' || stage === 'BUILD'

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('')
    try {
      await api.post(`/api/projects/${project.id}/reports`, {
        kind, stage: kind === 'DEV' ? 'BUILD' : stage, devSubstage: showStep ? step : null, health, progressPct: Number(progress),
        summary: summary || null, accomplishments: done || null, nextSteps: next || null,
        issues: issues.filter((i) => i.title.trim()).map((i) => ({ kind: i.kind, title: i.title, description: i.description || null, criticality: i.criticality, ownerId: i.ownerId ? Number(i.ownerId) : null, ask: i.ask || null })),
      })
      onPosted()
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not post the report') } finally { setBusy(false) }
  }

  return (
    <Dialog open={open} onClose={onClose} title={`New report · ${project.name}`} wide>
      <form onSubmit={submit} className="space-y-5">
        {error && <Alert>{error}</Alert>}

        <div className="inline-flex rounded-lg border bg-card p-1" role="tablist">
          {([['STATUS', 'Weekly status report'], ['DEV', 'Development progress report']] as const).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => { setKind(k); if (k === 'DEV') setStage('BUILD') }}
              className={cn('rounded-md px-3 py-1.5 text-sm font-medium', kind === k ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>{label}</button>
          ))}
        </div>
        {kind === 'DEV' && <p className="text-sm text-muted-foreground">A development report records the step development is in, what is blocking it, the main challenge, and how critical it is. Seniors above you see it straight away.</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          {kind === 'STATUS' && <Field label="Stage"><Select value={stage} onChange={(e) => setStage(e.target.value as ProjectStage)}>{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</Select></Field>}
          {showStep && <Field label="Development step"><Select value={step} onChange={(e) => setStep(e.target.value as DevSubstage)}>{DEV_STEPS.map((s) => <option key={s} value={s}>{DEV_LABEL[s]}</option>)}</Select></Field>}
          <Field label={`Progress: ${progress}%`}><input type="range" min={0} max={100} step={5} value={progress} onChange={(e) => setProgress(e.target.value)} className="w-full accent-[hsl(var(--primary))]" aria-label="Progress percent" /></Field>
        </div>

        <Field label="Overall health">
          <div className="grid grid-cols-3 gap-2" role="radiogroup">
            {(Object.keys(HEALTH_LABEL) as ProjectHealth[]).map((h) => (
              <button key={h} type="button" role="radio" aria-checked={health === h} onClick={() => setHealth(h)}
                className={cn('flex items-center justify-center gap-2 rounded-lg border-2 px-3 py-2 text-sm font-semibold transition-colors', health === h ? 'text-white' : 'bg-card text-foreground hover:bg-muted')}
                style={health === h ? { background: HEALTH_HEX[h], borderColor: HEALTH_HEX[h] } : { borderColor: HEALTH_HEX[h] + '55' }}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: health === h ? '#fff' : HEALTH_HEX[h] }} />{HEALTH_LABEL[h]}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Summary" hint="Where the project stands in one or two lines"><Textarea className="min-h-[64px]" maxLength={2000} value={summary} onChange={(e) => setSummary(e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Done since the last report"><Textarea className="min-h-[72px]" maxLength={2000} value={done} onChange={(e) => setDone(e.target.value)} /></Field>
          <Field label="Next steps"><Textarea className="min-h-[72px]" maxLength={2000} value={next} onChange={(e) => setNext(e.target.value)} /></Field>
        </div>

        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Blockers and challenges</h3>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => addIssue('BLOCKER')}><Plus className="h-4 w-4" />Blocker</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => addIssue('CHALLENGE')}><Plus className="h-4 w-4" />Challenge</Button>
            </div>
          </div>
          <p className="mb-2 text-xs text-muted-foreground">A <b>blocker</b> stops work right now. A <b>challenge</b> is a risk or difficulty that may slow it down. Anything you log stays on the project until it is resolved.</p>
          <div className="space-y-3">
            {issues.length === 0 && <div className="rounded-lg border border-dashed px-3 py-5 text-center text-sm text-muted-foreground">No blockers or challenges in this report.</div>}
            {issues.map((it, i) => (
              <div key={i} className="rounded-lg border-l-4 bg-muted/40 p-3" style={{ borderLeftColor: CRIT_HEX[it.criticality] }}>
                <div className="mb-2 flex items-center gap-2">
                  <KindIcon kind={it.kind} className="h-4 w-4" /><span className="text-sm font-semibold">{it.kind === 'BLOCKER' ? 'Blocker' : 'Challenge'}</span>
                  <Button type="button" size="icon" variant="ghost" className="ml-auto text-destructive hover:text-destructive" aria-label="Remove" onClick={() => setIssues((l) => l.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2"><Input placeholder={it.kind === 'BLOCKER' ? 'What is blocking? e.g. UAT environment access not granted' : 'What is the challenge? e.g. OCR accuracy on handwritten forms'} maxLength={200} value={it.title} onChange={(e) => patch(i, { title: e.target.value })} aria-label="Title" /></div>
                  <div className="sm:col-span-2"><Textarea className="min-h-[52px]" placeholder="Details and impact (optional)" maxLength={1000} value={it.description} onChange={(e) => patch(i, { description: e.target.value })} aria-label="Details" /></div>
                  <div>
                    <div className="mb-1 text-xs font-medium text-muted-foreground">Criticality</div>
                    <div className="grid grid-cols-4 gap-1" role="radiogroup">
                      {[...CRIT_ORDER].reverse().map((c) => (
                        <button key={c} type="button" role="radio" aria-checked={it.criticality === c} onClick={() => patch(i, { criticality: c })}
                          className={cn('rounded-md border-2 px-1 py-1.5 text-[11px] font-semibold', it.criticality === c ? 'text-white' : 'bg-card hover:bg-muted')}
                          style={it.criticality === c ? { background: CRIT_HEX[c], borderColor: CRIT_HEX[c] } : { borderColor: CRIT_HEX[c] + '66' }}>{PRIORITY_LABEL[c]}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 text-xs font-medium text-muted-foreground">Who is working on it</div>
                    <Select value={it.ownerId} onChange={(e) => patch(i, { ownerId: e.target.value })} aria-label="Owner"><option value="">Not assigned</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>
                  </div>
                  <div className="sm:col-span-2"><Input placeholder="What do you need from leadership to unblock this? (optional)" maxLength={500} value={it.ask} onChange={(e) => patch(i, { ask: e.target.value })} aria-label="Ask from leadership" /></div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Post report</Button></div>
      </form>
    </Dialog>
  )
}
