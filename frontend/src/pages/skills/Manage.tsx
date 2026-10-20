import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { LEVEL_LABEL, type SkillCategory, type SkillTarget, type Team } from '@/types'
import { Badge, Spinner } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, Field, Input, Select } from '@/components/ui/form'

/** Admin only: the skill catalogue and the target levels per team. */
export default function Manage() {
  const [catalog, setCatalog] = useState<SkillCategory[] | null>(null)
  const [targets, setTargets] = useState<SkillTarget[]>([])
  const [teams, setTeams] = useState<Team[]>([])
  const [error, setError] = useState('')
  const [catName, setCatName] = useState('')
  const [catKind, setCatKind] = useState('TECHNICAL')
  const [skillCat, setSkillCat] = useState('')
  const [skillName, setSkillName] = useState('')
  const [tTeam, setTTeam] = useState('')
  const [tSkill, setTSkill] = useState('')
  const [tLevel, setTLevel] = useState('3')

  const load = useCallback(() => {
    api.get<SkillCategory[]>('/api/skills/catalog').then(setCatalog)
    api.get<SkillTarget[]>('/api/skills/targets').then(setTargets)
    api.get<Team[]>('/api/teams').then(setTeams)
  }, [])
  useEffect(() => { load() }, [load])

  const run = async (fn: () => Promise<unknown>) => {
    setError('')
    try { await fn(); load() } catch (e) { setError(e instanceof ApiError ? e.message : 'Something went wrong') }
  }

  if (!catalog) return <Spinner />
  const allSkills = catalog.flatMap((c) => c.skills.map((s) => ({ ...s, category: c.name })))

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {error && <div className="lg:col-span-2"><Alert>{error}</Alert></div>}
      <Card>
        <CardHeader><div><CardTitle>Skill catalogue</CardTitle><CardDescription>Categories and the skills people can rate themselves on</CardDescription></div></CardHeader>
        <CardContent className="space-y-5">
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e: FormEvent) => { e.preventDefault(); run(async () => { await api.post('/api/admin/skills/categories', { name: catName, kind: catKind }); setCatName('') }) }}>
            <div className="min-w-[140px] flex-1"><Field label="New category"><Input value={catName} onChange={(e) => setCatName(e.target.value)} maxLength={100} required /></Field></div>
            <Select className="w-36" value={catKind} onChange={(e) => setCatKind(e.target.value)}><option value="TECHNICAL">Technical</option><option value="BEHAVIORAL">Behavioural</option></Select>
            <Button type="submit">Add</Button>
          </form>
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e: FormEvent) => { e.preventDefault(); run(async () => { await api.post('/api/admin/skills', { categoryId: Number(skillCat), name: skillName }); setSkillName('') }) }}>
            <div className="w-44"><Field label="New skill in"><Select value={skillCat} onChange={(e) => setSkillCat(e.target.value)} required><option value="">Category</option>{catalog.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field></div>
            <div className="min-w-[140px] flex-1"><Input value={skillName} onChange={(e) => setSkillName(e.target.value)} placeholder="e.g. Power Automate" maxLength={100} required /></div>
            <Button type="submit">Add</Button>
          </form>
          <div className="space-y-3">
            {catalog.map((c) => (
              <div key={c.id}>
                <div className="mb-1 flex items-center gap-2 text-sm font-semibold">{c.name}<Badge>{c.kind === 'BEHAVIORAL' ? 'Behavioural' : 'Technical'}</Badge></div>
                <div className="flex flex-wrap gap-1.5">
                  {c.skills.map((s) => (
                    <span key={s.id} className="inline-flex items-center gap-1 rounded-full border bg-muted/50 py-0.5 pl-2.5 pr-1 text-xs">
                      {s.name}
                      <button className="rounded-full p-0.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive" aria-label={`Delete ${s.name}`}
                        onClick={() => { if (window.confirm(`Delete "${s.name}"? This also removes everyone's rating, targets and assessments for it.`)) run(() => api.del(`/api/admin/skills/${s.id}`)) }}><Trash2 className="h-3 w-3" /></button>
                    </span>
                  ))}
                  {c.skills.length === 0 && <span className="text-xs text-muted-foreground">No skills yet</span>}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><div><CardTitle>Team targets</CardTitle><CardDescription>The level a team should reach. Drives the gap analysis.</CardDescription></div></CardHeader>
        <CardContent className="space-y-5">
          <form className="grid gap-2 sm:grid-cols-2" onSubmit={(e: FormEvent) => { e.preventDefault(); run(() => api.put('/api/admin/skills/targets', { teamId: Number(tTeam), skillId: Number(tSkill), targetLevel: Number(tLevel) })) }}>
            <Field label="Team"><Select value={tTeam} onChange={(e) => setTTeam(e.target.value)} required><option value="">Select team</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
            <Field label="Skill"><Select value={tSkill} onChange={(e) => setTSkill(e.target.value)} required><option value="">Select skill</option>{allSkills.map((s) => <option key={s.id} value={s.id}>{s.category} · {s.name}</option>)}</Select></Field>
            <Field label="Target level"><Select value={tLevel} onChange={(e) => setTLevel(e.target.value)}>{[1, 2, 3, 4].map((l) => <option key={l} value={l}>{l} · {LEVEL_LABEL[l]}</option>)}</Select></Field>
            <div className="flex items-end"><Button type="submit" className="w-full">Set target</Button></div>
          </form>
          {targets.length === 0 ? <p className="text-sm text-muted-foreground">No targets yet.</p> : (
            <ul className="divide-y">
              {targets.map((t) => (
                <li key={`${t.teamId}-${t.skillId}`} className="flex items-center justify-between py-2 text-sm">
                  <span><span className="font-medium">{t.skillName}</span><span className="ml-2 text-xs text-muted-foreground">{t.teamName}</span></span>
                  <span className="flex items-center gap-2"><Badge tone="primary">{LEVEL_LABEL[t.targetLevel]}</Badge>
                    <Button size="icon" variant="ghost" aria-label="Remove target" onClick={() => run(() => api.put('/api/admin/skills/targets', { teamId: t.teamId, skillId: t.skillId, targetLevel: 0 }))}><Trash2 className="h-4 w-4" /></Button></span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
