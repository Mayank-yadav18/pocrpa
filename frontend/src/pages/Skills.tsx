import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer } from 'recharts'
import { useAuth } from '@/lib/auth'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { LEVEL_LABEL, type SkillProfile } from '@/types'
import { Badge, PageHeader, Spinner } from '@/components/ui/misc'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert } from '@/components/ui/form'
import { LevelPicker } from './skills/shared'
import Assessments from './skills/Assessments'
import TeamMatrix from './skills/TeamMatrix'
import Manage from './skills/Manage'

type Tab = 'mine' | 'assessments' | 'team' | 'manage'

export default function Skills() {
  const { hasRole } = useAuth()
  const leader = hasRole('ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD')
  const admin = hasRole('ADMIN')
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'mine'
  const tabs: [Tab, string][] = [['mine', 'My skills'], ['assessments', 'Assessments'], ...(leader ? ([['team', 'Team matrix']] as [Tab, string][]) : []), ...(admin ? ([['manage', 'Manage']] as [Tab, string][]) : [])]

  return (
    <>
      <PageHeader title="Skill matrix" description="Rate your skills, prove them with assessments and see where the team has gaps." />
      <div className="mb-4 inline-flex flex-wrap rounded-lg border bg-card p-1" role="tablist">
        {tabs.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setParams({ tab: k }, { replace: true })}
            className={cn('rounded-md px-4 py-1.5 text-sm font-medium transition-colors', tab === k ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>{label}</button>
        ))}
      </div>
      {tab === 'mine' && <MySkills />}
      {tab === 'assessments' && <Assessments />}
      {tab === 'team' && leader && <TeamMatrix />}
      {tab === 'manage' && admin && <Manage />}
    </>
  )
}

function MySkills() {
  const [profile, setProfile] = useState<SkillProfile | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<number | null>(null)

  useEffect(() => { api.get<SkillProfile>('/api/skills/my').then(setProfile).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load skills')) }, [])

  async function setLevel(skillId: number, level: number) {
    setBusy(skillId); setError('')
    try { setProfile(await api.put<SkillProfile>('/api/skills/my', { skillId, level })) }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save') }
    finally { setBusy(null) }
  }

  if (!profile) return error ? <Alert>{error}</Alert> : <Spinner />
  const byCategory = new Map<string, typeof profile.skills>()
  profile.skills.forEach((s) => byCategory.set(s.categoryName, [...(byCategory.get(s.categoryName) ?? []), s]))
  const rated = profile.skills.filter((s) => s.level > 0).length
  const gaps = profile.skills.filter((s) => s.targetLevel && s.level < s.targetLevel)

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-1">
        <Card>
          <CardHeader><div><CardTitle>Skill profile</CardTitle><CardDescription>Average level by category</CardDescription></div><Badge tone="primary">{profile.overallScore}% overall</Badge></CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={profile.categories.map((c) => ({ skill: c.category.replace('Communication & Leadership', 'Soft skills').replace('Database & Analytics', 'Data'), score: c.score }))} outerRadius="70%">
                  <PolarGrid stroke="hsl(var(--border))" />
                  <PolarAngleAxis dataKey="skill" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                  <Radar dataKey="score" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.28} strokeWidth={2} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-xs text-muted-foreground">{rated} of {profile.skills.length} skills rated.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><div><CardTitle>Gaps to your team target</CardTitle><CardDescription>Skills where you are below the target</CardDescription></div></CardHeader>
          <CardContent>
            {gaps.length === 0 ? <p className="text-sm text-muted-foreground">No gaps. Targets are set by your admin for the team.</p> : (
              <ul className="space-y-2">
                {gaps.map((g) => (
                  <li key={g.skillId} className="flex items-center justify-between text-sm">
                    <span className="font-medium">{g.skillName}</span>
                    <span className="text-xs text-muted-foreground">{LEVEL_LABEL[g.level]} &rarr; {LEVEL_LABEL[g.targetLevel!]}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4 lg:col-span-2">
        {error && <Alert>{error}</Alert>}
        <p className="text-xs text-muted-foreground">Click a level to rate yourself (1 Beginner, 2 Intermediate, 3 Advanced, 4 Expert). Click it again to clear. An amber ring marks your team's target. Passing an assessment raises your level automatically.</p>
        {[...byCategory.entries()].map(([cat, list]) => (
          <Card key={cat}>
            <CardHeader><CardTitle>{cat}</CardTitle></CardHeader>
            <CardContent className="pt-1">
              <ul className="divide-y">
                {list.map((s) => (
                  <li key={s.skillId} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <div className="text-sm font-medium">{s.skillName}</div>
                      <div className="text-xs text-muted-foreground">{LEVEL_LABEL[s.level]}{s.targetLevel ? ` · target ${LEVEL_LABEL[s.targetLevel]}` : ''}</div>
                    </div>
                    <LevelPicker level={s.level} target={s.targetLevel} disabled={busy === s.skillId} onChange={(l) => setLevel(s.skillId, l)} />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
