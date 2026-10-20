import { useEffect, useState } from 'react'
import { api, ApiError } from '@/lib/api'
import { fmtDay } from '@/lib/dates'
import type { AttemptRow, SkillMatrix } from '@/types'
import { Badge, Spinner } from '@/components/ui/misc'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert } from '@/components/ui/form'
import { LEVEL_BG, LevelPill } from './shared'
import TeamRadar from './TeamRadar'

export default function TeamMatrix() {
  const [data, setData] = useState<SkillMatrix | null>(null)
  const [results, setResults] = useState<AttemptRow[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    api.get<SkillMatrix>('/api/skills/matrix').then(setData).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load the matrix'))
    api.get<AttemptRow[]>('/api/assessments/results').then(setResults).catch(() => undefined)
  }, [])

  if (!data) return error ? <Alert>{error}</Alert> : <Spinner />
  const cats = data.catalog.filter((c) => c.skills.length)

  return (
    <div className="space-y-4">
      <TeamRadar data={data} />
      <Card className="overflow-hidden">
        <CardHeader><div><CardTitle>Team heat-map</CardTitle><CardDescription>Levels: 1 Beginner, 2 Intermediate, 3 Advanced, 4 Expert. Darker is stronger. Empty means not rated.</CardDescription></div>
          <div className="hidden items-center gap-1 text-xs text-muted-foreground md:flex">{[0, 1, 2, 3, 4].map((l) => <span key={l} className={`rounded px-1.5 py-0.5 font-semibold ${LEVEL_BG[l]}`}>{l || '–'}</span>)}</div>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-xs">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-card px-4 py-2 text-left" rowSpan={2}>Person</th>
                {cats.map((c) => <th key={c.id} colSpan={c.skills.length} className="border-l px-2 py-1.5 text-center font-semibold text-muted-foreground">{c.name}</th>)}
                <th className="border-l px-3 py-2 text-center" rowSpan={2}>Score</th>
              </tr>
              <tr>{cats.flatMap((c) => c.skills.map((s, i) => <th key={s.id} className={`px-1 py-2 text-center font-medium ${i === 0 ? 'border-l' : ''}`}><div className="mx-auto max-w-[64px] truncate" title={s.name}>{s.name}</div></th>))}</tr>
            </thead>
            <tbody>
              {data.people.map((p) => (
                <tr key={p.userId} className="border-t">
                  <td className="sticky left-0 z-10 min-w-[170px] bg-card px-4 py-2"><div className="text-sm font-medium">{p.fullName}</div><div className="text-muted-foreground">{p.designation}</div></td>
                  {cats.flatMap((c) => c.skills.map((s, i) => <td key={s.id} className={`px-1 py-1.5 text-center ${i === 0 ? 'border-l' : ''}`}><LevelPill level={p.levels[String(s.id)] ?? 0} /></td>))}
                  <td className="border-l px-3 text-center font-semibold tabular-nums">{p.overallScore}%</td>
                </tr>
              ))}
              {data.people.length === 0 && <tr><td colSpan={99} className="px-4 py-10 text-center text-muted-foreground">No people in your reporting line yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><div><CardTitle>Skill gaps</CardTitle><CardDescription>Compared with the target levels set for each team</CardDescription></div></CardHeader>
          <CardContent>
            {data.gaps.length === 0 ? <p className="text-sm text-muted-foreground">No targets set yet. An admin can set them under Manage.</p> : (
              <ul className="space-y-3">
                {data.gaps.map((g) => (
                  <li key={g.skillId}>
                    <div className="flex items-center justify-between text-sm"><span className="font-medium">{g.skillName}<span className="ml-2 text-xs font-normal text-muted-foreground">target {g.targetLevel}</span></span>
                      <Badge tone={g.peopleBelow === 0 ? 'success' : g.peopleBelow * 2 >= g.peopleTotal ? 'danger' : 'warning'}>{g.peopleBelow} of {g.peopleTotal} below</Badge></div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-muted"><div className="h-full rounded bg-primary" style={{ width: `${Math.min(100, (g.averageLevel / g.targetLevel) * 100)}%` }} /></div>
                    <div className="mt-0.5 text-xs text-muted-foreground">Team average {g.averageLevel} · {g.categoryName}</div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><div><CardTitle>Recent assessment results</CardTitle><CardDescription>People in your reporting line</CardDescription></div></CardHeader>
          <CardContent>
            {results.length === 0 ? <p className="text-sm text-muted-foreground">No attempts yet.</p> : (
              <ul className="divide-y">
                {results.slice(0, 8).map((r) => (
                  <li key={r.attemptId} className="flex items-center justify-between py-2 text-sm">
                    <div><div className="font-medium">{r.userName}</div><div className="text-xs text-muted-foreground">{r.assessmentTitle} · {fmtDay(r.takenAt.slice(0, 10))}</div></div>
                    <Badge tone={r.passed ? 'success' : 'warning'}>{r.scorePercent}%</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
