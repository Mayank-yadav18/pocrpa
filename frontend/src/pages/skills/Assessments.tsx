import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { CheckCircle2, Clock, Plus, Trash2, XCircle } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { LEVEL_LABEL, type AssessmentPaper, type AssessmentSummary, type AttemptResult, type SkillCategory } from '@/types'
import { Badge, Dialog, Spinner } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Alert, Field, Input, Select, Textarea } from '@/components/ui/form'

export default function Assessments() {
  const { hasRole } = useAuth()
  const leader = hasRole('ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD')
  const [list, setList] = useState<AssessmentSummary[] | null>(null)
  const [taking, setTaking] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(() => api.get<AssessmentSummary[]>('/api/assessments').then(setList).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load assessments')), [])
  useEffect(() => { load() }, [load])

  async function remove(a: AssessmentSummary) {
    if (!window.confirm(`Remove "${a.title}"? Past results are kept.`)) return
    try { await api.del(`/api/assessments/${a.id}`); load() } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not remove') }
  }

  if (!list) return error ? <Alert>{error}</Alert> : <Spinner />
  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Multiple-choice quizzes. Pass to raise your skill level: 90%+ Expert, 80%+ Advanced, otherwise Intermediate. You can retake any time.</p>
        {leader && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />New assessment</Button>}
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((a) => (
          <Card key={a.id} className="flex flex-col">
            <CardContent className="flex flex-1 flex-col p-5">
              <div className="mb-2 flex items-start justify-between gap-2">
                <Badge tone="primary">{a.skillName}</Badge>
                {a.bestScore != null && <Badge tone={a.passed ? 'success' : 'warning'}>{a.passed ? 'Passed' : 'Not passed'} · best {a.bestScore}%</Badge>}
              </div>
              <h3 className="text-base font-semibold">{a.title}</h3>
              {a.description && <p className="mt-1 text-sm text-muted-foreground">{a.description}</p>}
              <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
                <span>{a.questionCount} questions</span><span>Pass {a.passPercent}%</span>
                <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{a.durationMinutes} min</span>
              </div>
              <div className="mt-auto flex items-center justify-between pt-4">
                <Button size="sm" onClick={() => setTaking(a.id)}>{a.bestScore != null ? 'Retake' : 'Start'}</Button>
                {leader && <Button size="icon" variant="ghost" onClick={() => remove(a)} aria-label={`Remove ${a.title}`}><Trash2 className="h-4 w-4" /></Button>}
              </div>
            </CardContent>
          </Card>
        ))}
        {list.length === 0 && <p className="col-span-full py-12 text-center text-sm text-muted-foreground">No assessments yet.{leader ? ' Create the first one with "New assessment".' : ''}</p>}
      </div>
      <TakeDialog id={taking} onClose={() => { setTaking(null); load() }} />
      <CreateDialog open={creating} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); load() }} />
    </>
  )
}

// ---------------- taking an assessment ----------------
function TakeDialog({ id, onClose }: { id: number | null; onClose: () => void }) {
  const [paper, setPaper] = useState<AssessmentPaper | null>(null)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [result, setResult] = useState<AttemptResult | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [left, setLeft] = useState(0)
  const submitting = useRef(false)

  useEffect(() => {
    setPaper(null); setAnswers({}); setResult(null); setError(''); submitting.current = false
    if (id == null) return
    api.get<AssessmentPaper>(`/api/assessments/${id}`).then((p) => { setPaper(p); setLeft(p.durationMinutes * 60) }).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not open the assessment'))
  }, [id])

  const submit = useCallback(async () => {
    if (!paper || submitting.current) return
    submitting.current = true; setBusy(true); setError('')
    try { setResult(await api.post<AttemptResult>(`/api/assessments/${paper.id}/submit`, { answers })) }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not submit'); submitting.current = false }
    finally { setBusy(false) }
  }, [paper, answers])

  useEffect(() => {
    if (!paper || result) return
    const t = setInterval(() => setLeft((s) => s - 1), 1000)
    return () => clearInterval(t)
  }, [paper, result])
  useEffect(() => { if (paper && !result && left <= 0) submit() }, [left, paper, result, submit])

  const answered = Object.keys(answers).length
  const mm = String(Math.max(0, Math.floor(left / 60))).padStart(2, '0')
  const ss = String(Math.max(0, left % 60)).padStart(2, '0')

  return (
    <Dialog open={id != null} onClose={onClose} title={paper?.title ?? 'Assessment'} wide>
      {error && <Alert>{error}</Alert>}
      {!paper && !error && <Spinner />}
      {paper && result && (
        <div className="py-4 text-center">
          {result.passed ? <CheckCircle2 className="mx-auto h-14 w-14 text-success" /> : <XCircle className="mx-auto h-14 w-14 text-destructive" />}
          <div className="mt-3 text-4xl font-semibold tabular-nums">{result.scorePercent}%</div>
          <p className="mt-1 text-sm text-muted-foreground">{result.correct} of {result.total} correct · pass mark {result.passPercent}%</p>
          <p className="mt-4 text-sm font-medium">
            {result.passed ? (result.levelRaised ? `Well done! Your ${paper.skillName} level is now ${LEVEL_LABEL[result.newLevel]}.` : `Passed. Your ${paper.skillName} level was already as high or higher.`) : 'Not passed this time. Review the topic and try again.'}
          </p>
          <Button className="mt-6" onClick={onClose}>Close</Button>
        </div>
      )}
      {paper && !result && (
        <div className="space-y-5">
          <div className="sticky top-0 z-10 -mx-5 -mt-5 flex items-center justify-between border-b bg-card px-5 py-3 text-sm">
            <span className="text-muted-foreground">{answered} / {paper.questions.length} answered</span>
            <span className={cn('flex items-center gap-1.5 font-semibold tabular-nums', left < 60 && 'text-destructive')}><Clock className="h-4 w-4" />{mm}:{ss}</span>
          </div>
          {paper.questions.map((q, i) => (
            <fieldset key={q.id} className="space-y-2">
              <legend className="text-sm font-semibold">{i + 1}. {q.text}</legend>
              {q.options.map((o) => (
                <label key={o.id} className={cn('flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm transition-colors hover:bg-muted', answers[q.id] === o.id && 'border-primary bg-accent')}>
                  <input type="radio" name={`q${q.id}`} className="accent-[hsl(var(--primary))]" checked={answers[q.id] === o.id} onChange={() => setAnswers({ ...answers, [q.id]: o.id })} />
                  {o.text}
                </label>
              ))}
            </fieldset>
          ))}
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button loading={busy} onClick={submit}>Submit answers</Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}

// ---------------- creating an assessment (leaders) ----------------
interface DraftQuestion { text: string; options: { text: string }[]; correct: number }
const newQuestion = (): DraftQuestion => ({ text: '', options: [{ text: '' }, { text: '' }, { text: '' }, { text: '' }], correct: 0 })

function CreateDialog({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [catalog, setCatalog] = useState<SkillCategory[]>([])
  const [skillId, setSkillId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [passPercent, setPass] = useState(60)
  const [duration, setDuration] = useState(15)
  const [questions, setQuestions] = useState<DraftQuestion[]>([newQuestion()])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const skills = useMemo(() => catalog.flatMap((c) => c.skills.map((s) => ({ ...s, category: c.name }))), [catalog])

  useEffect(() => {
    if (!open) return
    setSkillId(''); setTitle(''); setDescription(''); setPass(60); setDuration(15); setQuestions([newQuestion()]); setError('')
    api.get<SkillCategory[]>('/api/skills/catalog').then(setCatalog).catch(() => undefined)
  }, [open])

  const patch = (i: number, q: Partial<DraftQuestion>) => setQuestions(questions.map((x, k) => (k === i ? { ...x, ...q } : x)))

  async function submit(e: FormEvent) {
    e.preventDefault(); setError('')
    const filled = questions.filter((q) => q.text.trim())
    if (!skillId) return setError('Choose the skill this assessment is for')
    if (filled.length === 0) return setError('Add at least one question')
    for (const q of filled) {
      const opts = q.options.map((o, idx) => ({ text: o.text.trim(), correct: idx === q.correct })).filter((o) => o.text)
      if (opts.length < 2 || !opts.some((o) => o.correct)) return setError(`"${q.text.slice(0, 40)}": give at least two options and mark a correct one`)
    }
    setBusy(true)
    try {
      await api.post('/api/assessments', {
        skillId: Number(skillId), title, description, passPercent, durationMinutes: duration,
        questions: filled.map((q) => ({ text: q.text.trim(), options: q.options.map((o, idx) => ({ text: o.text.trim(), correct: idx === q.correct })).filter((o) => o.text) })),
      })
      onSaved()
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not save') } finally { setBusy(false) }
  }

  return (
    <Dialog open={open} onClose={onClose} title="New assessment" wide>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Skill"><Select value={skillId} onChange={(e) => setSkillId(e.target.value)} required><option value="">Select a skill</option>{skills.map((s) => <option key={s.id} value={s.id}>{s.category} · {s.name}</option>)}</Select></Field>
          <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required /></Field>
        </div>
        <Field label="Description" hint="Optional"><Textarea className="min-h-[56px]" value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Pass mark (%)"><Input type="number" min={1} max={100} value={passPercent} onChange={(e) => setPass(Number(e.target.value))} /></Field>
          <Field label="Time limit (minutes)"><Input type="number" min={1} max={240} value={duration} onChange={(e) => setDuration(Number(e.target.value))} /></Field>
        </div>
        <div className="space-y-4">
          {questions.map((q, i) => (
            <div key={i} className="rounded-md border p-3">
              <div className="mb-2 flex items-center justify-between"><span className="text-sm font-semibold">Question {i + 1}</span>
                {questions.length > 1 && <Button type="button" size="sm" variant="ghost" onClick={() => setQuestions(questions.filter((_, k) => k !== i))}>Remove</Button>}</div>
              <Input value={q.text} placeholder="Question text" onChange={(e) => patch(i, { text: e.target.value })} className="mb-2" />
              {q.options.map((o, idx) => (
                <div key={idx} className="mb-1.5 flex items-center gap-2">
                  <input type="radio" name={`c${i}`} checked={q.correct === idx} onChange={() => patch(i, { correct: idx })} title="Mark as the correct answer" className="accent-[hsl(var(--primary))]" />
                  <Input className="h-9" value={o.text} placeholder={`Option ${idx + 1}${idx < 2 ? '' : ' (optional)'}`} onChange={(e) => patch(i, { options: q.options.map((x, k) => (k === idx ? { text: e.target.value } : x)) })} />
                </div>
              ))}
              <p className="text-xs text-muted-foreground">Select the radio button next to the correct answer.</p>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => setQuestions([...questions, newQuestion()])}><Plus className="h-4 w-4" />Add question</Button>
        </div>
        <div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Save assessment</Button></div>
      </form>
    </Dialog>
  )
}
