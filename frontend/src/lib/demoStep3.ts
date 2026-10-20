// Demo-mode data for Skills, Assessments and Certifications (Step 3). See demo.ts for how it is plugged in.
import { addDays, iso } from '@/lib/dates'

export interface DemoCtx {
  rows: { id: number; fullName: string; designation?: string; role: string; teamId?: number; managerId?: number; status: string }[]
  teams: { id: number; name: string }[]
  visibleIds: (me: any) => number[]
  fail: (status: number, message: string) => never
}

let seq = 5000
const cats = [
  { id: 1, name: 'RPA', kind: 'TECHNICAL', skills: ['UiPath', 'Automation Anywhere', 'Blue Prism'] },
  { id: 2, name: 'Programming', kind: 'TECHNICAL', skills: ['Java', 'Python', 'JavaScript'] },
  { id: 3, name: 'Cloud', kind: 'TECHNICAL', skills: ['Azure', 'AWS'] },
  { id: 4, name: 'AI', kind: 'TECHNICAL', skills: ['Copilot', 'GPT', 'Claude'] },
  { id: 5, name: 'Database & Analytics', kind: 'TECHNICAL', skills: ['SQL', 'Power BI', 'Excel'] },
  { id: 6, name: 'Communication & Leadership', kind: 'BEHAVIORAL', skills: ['Communication', 'Presentation', 'Mentoring'] },
].map((c) => ({ ...c, skills: c.skills.map((name) => ({ id: seq++, name })) }))

const skillById = () => new Map(cats.flatMap((c) => c.skills.map((s) => [s.id, { ...s, categoryId: c.id, categoryName: c.name }] as const)))
const sid = (name: string) => cats.flatMap((c) => c.skills).find((s) => s.name === name)!.id

const levels = new Map<number, Map<number, { level: number; updatedAt: string }>>()
const setLvl = (u: number, name: string, level: number) => {
  if (!levels.has(u)) levels.set(u, new Map())
  levels.get(u)!.set(sid(name), { level, updatedAt: new Date().toISOString() })
}
;([
  [5, { UiPath: 3, 'Automation Anywhere': 2, Python: 3, SQL: 2, Excel: 3, Communication: 2, Azure: 1 }],
  [6, { UiPath: 2, Python: 1, SQL: 3, 'Power BI': 3, Excel: 4, Communication: 3, Presentation: 3 }],
  [4, { UiPath: 4, 'Automation Anywhere': 3, Java: 3, Python: 3, SQL: 3, Azure: 2, Mentoring: 3, Communication: 4 }],
  [3, { UiPath: 3, 'Blue Prism': 2, SQL: 2, Presentation: 4, Communication: 4, Mentoring: 4 }],
  [7, { 'Automation Anywhere': 3, Python: 2, SQL: 2, Copilot: 2 }],
] as [number, Record<string, number>][]).forEach(([u, m]) => Object.entries(m).forEach(([n, l]) => setLvl(u, n, l)))

// everyone else: a believable spread of levels (deterministic, so it looks the same every time)
const allNames = cats.flatMap((c) => c.skills.map((x) => x.name))
for (const u of [2, ...Array.from({ length: 13 }, (_, i) => i + 8)]) {
  allNames.forEach((n, k) => {
    const r = Math.abs(Math.sin(u * 131 + k * 17.7))
    if (r < 0.42) return
    setLvl(u, n, Math.min(4, 1 + Math.floor(((r - 0.42) / 0.58) * 4)))
  })
}

const targets: { teamId: number; skillId: number; level: number }[] = [
  { teamId: 1, skillId: sid('UiPath'), level: 3 }, { teamId: 1, skillId: sid('Python'), level: 3 },
  { teamId: 1, skillId: sid('SQL'), level: 3 }, { teamId: 1, skillId: sid('Azure'), level: 2 },
  { teamId: 2, skillId: sid('Automation Anywhere'), level: 3 },
]

interface Q { id: number; text: string; options: { id: number; text: string; correct: boolean }[] }
interface Asmt { id: number; skillId: number; title: string; description?: string; passPercent: number; durationMinutes: number; active: boolean; createdBy?: number; questions: Q[] }
const mkQ = (text: string, correct: string, ...wrong: string[]): Q => ({ id: seq++, text, options: [{ id: seq++, text: correct, correct: true }, ...wrong.map((w) => ({ id: seq++, text: w, correct: false }))].sort((a, b) => (a.text > b.text ? 1 : -1)) })
const assessments: Asmt[] = [
  { id: seq++, skillId: sid('SQL'), title: 'SQL fundamentals', description: 'Joins, filtering and aggregation basics.', passPercent: 60, durationMinutes: 10, active: true, questions: [
    mkQ('Which clause filters rows AFTER grouping?', 'HAVING', 'WHERE', 'ORDER BY', 'LIMIT'),
    mkQ('Which join returns only rows that match in both tables?', 'INNER JOIN', 'LEFT JOIN', 'FULL OUTER JOIN', 'CROSS JOIN'),
    mkQ('Which function counts the rows in a group?', 'COUNT(*)', 'SUM(*)', 'TOTAL()', 'ROWS()'),
    mkQ('What does DISTINCT do?', 'Removes duplicate rows from the result', 'Sorts the result', 'Deletes duplicate rows from the table', 'Limits the result to one row')] },
  { id: seq++, skillId: sid('Python'), title: 'Python basics', description: 'Core language knowledge for automation scripts.', passPercent: 60, durationMinutes: 10, active: true, questions: [
    mkQ('Which data type is immutable?', 'tuple', 'list', 'dict', 'set'),
    mkQ('What does len([1, 2, 3]) return?', '3', '2', '4', 'It raises an error'),
    mkQ('Which keyword handles exceptions?', 'except', 'catch', 'rescue', 'handle'),
    mkQ('How do you read a file safely so it is always closed?', 'with open(path) as f:', 'f = open(path) and never close it', 'read(path)', 'import file')] },
  { id: seq++, skillId: sid('UiPath'), title: 'UiPath essentials', description: 'Framework and stability basics.', passPercent: 60, durationMinutes: 10, active: true, questions: [
    mkQ('Which framework is recommended for transactional processes?', 'REFramework', 'A single long sequence', 'Flowchart with no error handling', 'Attended recorder only'),
    mkQ('Where should credentials be stored?', 'Orchestrator assets / credential store', 'Hard-coded in the workflow', 'In an Excel file next to the project', 'In the process name'),
    mkQ('What is the purpose of a Try Catch activity?', 'Handle exceptions without stopping the whole process', 'Speed up the robot', 'Open applications', 'Create a queue'),
    mkQ('Most reliable way to target a UI element?', 'Stable selectors with anchors or attributes', 'Fixed screen coordinates', 'Image matching only', 'Random delays')] },
]
const attempts: { id: number; assessmentId: number; userId: number; score: number; passed: boolean; takenAt: string }[] = [
  { id: seq++, assessmentId: assessments[0].id, userId: 11, score: 75, passed: true, takenAt: new Date(Date.now() - 6 * 86400000).toISOString() },
  { id: seq++, assessmentId: assessments[1].id, userId: 19, score: 100, passed: true, takenAt: new Date(Date.now() - 4 * 86400000).toISOString() },
  { id: seq++, assessmentId: assessments[2].id, userId: 13, score: 100, passed: true, takenAt: new Date(Date.now() - 9 * 86400000).toISOString() },
  { id: seq++, assessmentId: assessments[2].id, userId: 15, score: 50, passed: false, takenAt: new Date(Date.now() - 2 * 86400000).toISOString() },
  { id: seq++, assessmentId: assessments[0].id, userId: 12, score: 100, passed: true, takenAt: new Date(Date.now() - 12 * 86400000).toISOString() },
  { id: seq++, assessmentId: assessments[1].id, userId: 17, score: 50, passed: false, takenAt: new Date(Date.now() - 1 * 86400000).toISOString() },
  { id: seq++, assessmentId: assessments[0].id, userId: 6, score: 100, passed: true, takenAt: new Date(Date.now() - 3 * 86400000).toISOString() },
  { id: seq++, assessmentId: assessments[1].id, userId: 5, score: 50, passed: false, takenAt: new Date(Date.now() - 86400000).toISOString() },
]

interface Cert { id: number; userId: number; name: string; provider: string; completionDate: string; expiryDate?: string; categoryId?: number; fileName?: string }
const certs: Cert[] = []
const day = (n: number) => iso(addDays(new Date(), n))
certs.push(
  { id: seq++, userId: 5, name: 'UiPath Advanced RPA Developer', provider: 'UiPath', completionDate: day(-300), expiryDate: day(45), categoryId: 1 },
  { id: seq++, userId: 5, name: 'AZ-900 Azure Fundamentals', provider: 'Microsoft', completionDate: day(-120), categoryId: 3 },
  { id: seq++, userId: 6, name: 'PL-300 Power BI Data Analyst', provider: 'Microsoft', completionDate: day(-400), expiryDate: day(-20), categoryId: 5, fileName: 'pl300.pdf' },
  { id: seq++, userId: 4, name: 'Automation Anywhere Master RPA Professional', provider: 'Automation Anywhere', completionDate: day(-200), expiryDate: day(400), categoryId: 1, fileName: 'aa-master.pdf' },
  { id: seq++, userId: 11, name: 'UiPath RPA Associate', provider: 'UiPath', completionDate: day(-250), expiryDate: day(20), categoryId: 1 },
  { id: seq++, userId: 12, name: 'PL-300 Power BI Data Analyst', provider: 'Microsoft', completionDate: day(-90), expiryDate: day(275), categoryId: 5, fileName: 'pl300.pdf' },
  { id: seq++, userId: 13, name: 'UiPath Advanced RPA Developer', provider: 'UiPath', completionDate: day(-500), expiryDate: day(-35), categoryId: 1 },
  { id: seq++, userId: 13, name: 'AWS Cloud Practitioner', provider: 'Amazon', completionDate: day(-60), expiryDate: day(1000), categoryId: 3 },
  { id: seq++, userId: 14, name: 'ISTQB Foundation', provider: 'ISTQB', completionDate: day(-700) },
  { id: seq++, userId: 15, name: 'Automation Anywhere Advanced Professional', provider: 'Automation Anywhere', completionDate: day(-150), expiryDate: day(580), categoryId: 1, fileName: 'aa-adv.pdf' },
  { id: seq++, userId: 16, name: 'CBAP', provider: 'IIBA', completionDate: day(-320), expiryDate: day(50) },
  { id: seq++, userId: 17, name: 'Blue Prism Professional Developer', provider: 'Blue Prism', completionDate: day(-210), expiryDate: day(520), categoryId: 1 },
  { id: seq++, userId: 19, name: 'PCAP Python Associate', provider: 'Python Institute', completionDate: day(-45), categoryId: 2 },
  { id: seq++, userId: 10, name: 'AZ-305 Azure Solutions Architect', provider: 'Microsoft', completionDate: day(-100), expiryDate: day(260), categoryId: 3, fileName: 'az305.pdf' },
  { id: seq++, userId: 20, name: 'AI-900 Azure AI Fundamentals', provider: 'Microsoft', completionDate: day(-30), categoryId: 4 },
  { id: seq++, userId: 2, name: 'PMP', provider: 'PMI', completionDate: day(-800), expiryDate: day(300) },
  { id: seq++, userId: 8, name: 'PMP', provider: 'PMI', completionDate: day(-400), expiryDate: day(700) },
  { id: seq++, userId: 3, name: 'PMP', provider: 'PMI', completionDate: day(-600), expiryDate: day(500) },
)

// ---- helpers ----
const pct = (sum: number, count: number) => (count ? Math.round((sum * 100) / (4 * count)) : 0)
const certView = (c: Cert, ctx: DemoCtx) => {
  const days = c.expiryDate ? Math.round((new Date(c.expiryDate).getTime() - new Date(iso(new Date())).getTime()) / 86400000) : undefined
  const status = days === undefined ? 'NO_EXPIRY' : days < 0 ? 'EXPIRED' : days <= 60 ? 'EXPIRING' : 'ACTIVE'
  return { ...c, userName: ctx.rows.find((r) => r.id === c.userId)?.fullName ?? '', categoryName: cats.find((k) => k.id === c.categoryId)?.name, hasFile: !!c.fileName, status, daysToExpiry: days }
}

export function step3Summary(userId: number) {
  const mine = levels.get(userId)
  const vals = mine ? [...mine.values()].map((v) => v.level) : []
  const mineCerts = certs.filter((c) => c.userId === userId).map((c) => certView(c, { rows: [] } as unknown as DemoCtx))
  return { skillScore: pct(vals.reduce((a, b) => a + b, 0), vals.length), certCount: mineCerts.length, certAttention: mineCerts.filter((c) => c.status === 'EXPIRING' || c.status === 'EXPIRED').length }
}

function profile(userId: number, ctx: DemoCtx) {
  const u = ctx.rows.find((r) => r.id === userId) ?? ctx.fail(404, 'User not found')
  const mine = levels.get(userId) ?? new Map()
  const skills = cats.flatMap((c) => c.skills.map((s) => {
    const l = mine.get(s.id)
    const t = targets.find((x) => x.teamId === u.teamId && x.skillId === s.id)
    return { skillId: s.id, skillName: s.name, categoryId: c.id, categoryName: c.name, level: l?.level ?? 0, targetLevel: t?.level, updatedAt: l?.updatedAt }
  }))
  const categories = cats.map((c) => {
    const rated = skills.filter((s) => s.categoryId === c.id && s.level > 0)
    return { categoryId: c.id, category: c.name, score: pct(rated.reduce((a, s) => a + s.level, 0), rated.length) }
  })
  const rated = skills.filter((s) => s.level > 0)
  return { userId, fullName: u.fullName, skills, categories, overallScore: pct(rated.reduce((a, s) => a + s.level, 0), rated.length) }
}

const isLeader = (me: any) => ['ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD'].includes(me.role)

export function step3Handle(method: string, path: string, body: any, me: any, ctx: DemoCtx): unknown {
  const { fail } = ctx
  const needLeader = () => { if (!isLeader(me)) fail(403, 'You do not have permission to do that') }
  const needAdmin = () => { if (me.role !== 'ADMIN') fail(403, 'You do not have permission to do that') }

  // ------------- skills -------------
  if (path === '/api/skills/catalog') return cats.map((c) => ({ id: c.id, name: c.name, kind: c.kind, skills: c.skills }))
  if (path === '/api/skills/my' && method === 'GET') return profile(me.id, ctx)
  if (path === '/api/skills/my' && method === 'PUT') {
    const s = skillById().get(body.skillId) ?? fail(404, 'Skill not found')
    if (!levels.has(me.id)) levels.set(me.id, new Map())
    if (body.level === 0) levels.get(me.id)!.delete(s!.id)
    else levels.get(me.id)!.set(s!.id, { level: body.level, updatedAt: new Date().toISOString() })
    return profile(me.id, ctx)
  }
  let m = path.match(/^\/api\/skills\/user\/(\d+)$/)
  if (m) { needLeader(); if (!ctx.visibleIds(me).includes(Number(m[1]))) fail(403, "You cannot view this person's data"); return profile(Number(m[1]), ctx) }
  if (path === '/api/skills/matrix') {
    needLeader()
    const ids = ctx.visibleIds(me)
    const people = ctx.rows.filter((r) => ids.includes(r.id) && r.status === 'ACTIVE').sort((a, b) => a.fullName.localeCompare(b.fullName)).map((r) => {
      const p = profile(r.id, ctx)
      const lv: Record<string, number> = {}
      p.skills.filter((s) => s.level > 0).forEach((s) => { lv[String(s.skillId)] = s.level })
      return { userId: r.id, fullName: r.fullName, designation: r.designation, levels: lv, overallScore: p.overallScore }
    })
    const gaps: unknown[] = []
    const bySkill = new Map<number, { target: number; below: number; total: number; sum: number }>()
    people.forEach((p) => {
      const team = ctx.rows.find((r) => r.id === p.userId)?.teamId
      targets.filter((t) => t.teamId === team).forEach((t) => {
        const g = bySkill.get(t.skillId) ?? { target: 0, below: 0, total: 0, sum: 0 }
        const lvl = p.levels[String(t.skillId)] ?? 0
        g.target = Math.max(g.target, t.level); g.total++; g.sum += lvl; if (lvl < t.level) g.below++
        bySkill.set(t.skillId, g)
      })
    })
    bySkill.forEach((g, skillId) => { const s = skillById().get(skillId)!; gaps.push({ skillId, skillName: s.name, categoryName: s.categoryName, targetLevel: g.target, peopleBelow: g.below, peopleTotal: g.total, averageLevel: Math.round((g.sum * 10) / g.total) / 10 }) })
    ;(gaps as { peopleBelow: number }[]).sort((a, b) => b.peopleBelow - a.peopleBelow)
    return { catalog: cats.map((c) => ({ id: c.id, name: c.name, kind: c.kind, skills: c.skills })), people, gaps }
  }
  if (path === '/api/skills/targets') {
    needLeader()
    return targets.map((t) => ({ teamId: t.teamId, teamName: ctx.teams.find((x) => x.id === t.teamId)?.name ?? '', skillId: t.skillId, skillName: skillById().get(t.skillId)!.name, targetLevel: t.level }))
  }
  if (path === '/api/admin/skills/categories' && method === 'POST') {
    needAdmin()
    if (cats.some((c) => c.name.toLowerCase() === String(body.name).trim().toLowerCase())) fail(409, 'A category with this name already exists')
    const c = { id: seq++, name: String(body.name).trim(), kind: body.kind === 'BEHAVIORAL' ? 'BEHAVIORAL' : 'TECHNICAL', skills: [] as { id: number; name: string }[] }
    cats.push(c); return c
  }
  if (path === '/api/admin/skills' && method === 'POST') {
    needAdmin()
    const c = cats.find((x) => x.id === body.categoryId) ?? fail(404, 'Category not found')
    if (c!.skills.some((s) => s.name.toLowerCase() === String(body.name).trim().toLowerCase())) fail(409, 'This skill already exists in the category')
    const s = { id: seq++, name: String(body.name).trim() }
    c!.skills.push(s); return s
  }
  m = path.match(/^\/api\/admin\/skills\/(\d+)$/)
  if (m && method === 'DELETE') {
    needAdmin()
    const id = Number(m[1])
    cats.forEach((c) => { c.skills = c.skills.filter((s) => s.id !== id) })
    levels.forEach((l) => l.delete(id))
    for (let i = targets.length - 1; i >= 0; i--) if (targets[i].skillId === id) targets.splice(i, 1)
    assessments.forEach((a) => { if (a.skillId === id) a.active = false })
    return {}
  }
  if (path === '/api/admin/skills/targets' && method === 'PUT') {
    needAdmin()
    const i = targets.findIndex((t) => t.teamId === body.teamId && t.skillId === body.skillId)
    if (body.targetLevel === 0) { if (i >= 0) targets.splice(i, 1) }
    else if (i >= 0) targets[i].level = body.targetLevel
    else targets.push({ teamId: body.teamId, skillId: body.skillId, level: body.targetLevel })
    return {}
  }

  // ------------- assessments -------------
  const summary = (a: Asmt) => {
    const mine = attempts.filter((t) => t.assessmentId === a.id && t.userId === me.id)
    return {
      id: a.id, title: a.title, description: a.description, skillId: a.skillId, skillName: skillById().get(a.skillId)?.name ?? '', questionCount: a.questions.length,
      passPercent: a.passPercent, durationMinutes: a.durationMinutes, bestScore: mine.length ? Math.max(...mine.map((t) => t.score)) : undefined,
      passed: mine.some((t) => t.passed), lastTaken: mine.length ? mine[mine.length - 1].takenAt : undefined, createdByName: ctx.rows.find((r) => r.id === a.createdBy)?.fullName,
    }
  }
  if (path === '/api/assessments' && method === 'GET') return assessments.filter((a) => a.active).map(summary)
  if (path === '/api/assessments' && method === 'POST') {
    needLeader()
    if (!skillById().has(body.skillId)) fail(404, 'Skill not found')
    for (const q of body.questions) if (q.options.filter((o: { correct: boolean }) => o.correct).length !== 1) fail(400, `Each question needs exactly one correct answer: "${String(q.text).slice(0, 40)}"`)
    const a: Asmt = { id: seq++, skillId: body.skillId, title: body.title, description: body.description, passPercent: body.passPercent, durationMinutes: body.durationMinutes, active: true, createdBy: me.id,
      questions: body.questions.map((q: { text: string; options: { text: string; correct: boolean }[] }) => ({ id: seq++, text: q.text, options: q.options.map((o) => ({ id: seq++, text: o.text, correct: o.correct })) })) }
    assessments.push(a); return summary(a)
  }
  if (path === '/api/assessments/results') {
    needLeader()
    const ids = ctx.visibleIds(me)
    return attempts.filter((t) => ids.includes(t.userId)).sort((a, b) => b.takenAt.localeCompare(a.takenAt)).map((t) => {
      const a = assessments.find((x) => x.id === t.assessmentId)!
      return { attemptId: t.id, userId: t.userId, userName: ctx.rows.find((r) => r.id === t.userId)?.fullName ?? '', assessmentTitle: a.title, skillName: skillById().get(a.skillId)?.name ?? '', scorePercent: t.score, passed: t.passed, takenAt: t.takenAt }
    })
  }
  m = path.match(/^\/api\/assessments\/(\d+)$/)
  if (m && method === 'GET') {
    const a = assessments.find((x) => x.id === Number(m![1]) && x.active) ?? fail(404, 'Assessment not found')
    return { id: a!.id, title: a!.title, description: a!.description, skillName: skillById().get(a!.skillId)?.name ?? '', passPercent: a!.passPercent, durationMinutes: a!.durationMinutes,
      questions: a!.questions.map((q) => ({ id: q.id, text: q.text, options: q.options.map((o) => ({ id: o.id, text: o.text })) })) }
  }
  if (m && method === 'DELETE') {
    needLeader()
    const a = assessments.find((x) => x.id === Number(m![1])) ?? fail(404, 'Assessment not found')
    if (me.role !== 'ADMIN' && a!.createdBy !== me.id) fail(403, 'Only the author or an admin can remove this assessment')
    a!.active = false; return {}
  }
  m = path.match(/^\/api\/assessments\/(\d+)\/submit$/)
  if (m) {
    const a = assessments.find((x) => x.id === Number(m![1]) && x.active) ?? fail(404, 'Assessment not found')
    const right = a!.questions.filter((q) => q.options.find((o) => o.correct)?.id === body.answers?.[q.id]).length
    const score = Math.round((right * 100) / a!.questions.length)
    const passed = score >= a!.passPercent
    attempts.push({ id: seq++, assessmentId: a!.id, userId: me.id, score, passed, takenAt: new Date().toISOString() })
    let newLevel = 0, raised = false
    if (passed) {
      newLevel = score >= 90 ? 4 : score >= 80 ? 3 : 2
      const cur = levels.get(me.id)?.get(a!.skillId)?.level ?? 0
      if (newLevel > cur) { if (!levels.has(me.id)) levels.set(me.id, new Map()); levels.get(me.id)!.set(a!.skillId, { level: newLevel, updatedAt: new Date().toISOString() }); raised = true }
    }
    return { scorePercent: score, passed, correct: right, total: a!.questions.length, passPercent: a!.passPercent, newLevel, levelRaised: raised }
  }

  // ------------- certifications -------------
  if (path === '/api/certifications' && method === 'GET') return certs.filter((c) => c.userId === me.id).sort((a, b) => b.completionDate.localeCompare(a.completionDate)).map((c) => certView(c, ctx))
  if (path === '/api/certifications/team') {
    needLeader()
    const ids = ctx.visibleIds(me)
    return certs.filter((c) => ids.includes(c.userId)).map((c) => certView(c, ctx)).sort((a, b) => (a.expiryDate ?? '9999').localeCompare(b.expiryDate ?? '9999'))
  }
  if (path === '/api/certifications' && method === 'POST') {
    const fd = body as FormData
    const get = (k: string) => (fd.get(k) as string) || undefined
    const completion = get('completionDate')!, expiry = get('expiryDate')
    if (completion > iso(new Date())) fail(400, 'Completion date cannot be in the future')
    if (expiry && expiry < completion) fail(400, 'Expiry date must be after the completion date')
    const file = fd.get('file')
    const c: Cert = { id: seq++, userId: me.id, name: get('name')!, provider: get('provider')!, completionDate: completion, expiryDate: expiry, categoryId: get('categoryId') ? Number(get('categoryId')) : undefined, fileName: file instanceof File ? file.name : undefined }
    certs.push(c); return certView(c, ctx)
  }
  m = path.match(/^\/api\/certifications\/(\d+)(\/file)?$/)
  if (m) {
    const c = certs.find((x) => x.id === Number(m![1])) ?? fail(404, 'Certification not found')
    if (m[2] && method === 'POST') { const f = (body as FormData).get('file'); if (f instanceof File) c!.fileName = f.name; return certView(c!, ctx) }
    if (c!.userId !== me.id && me.role !== 'ADMIN') fail(403, 'You can only change your own certifications')
    if (method === 'PUT') {
      if (body.expiryDate && body.expiryDate < body.completionDate) fail(400, 'Expiry date must be after the completion date')
      Object.assign(c!, { name: body.name, provider: body.provider, completionDate: body.completionDate, expiryDate: body.expiryDate ?? undefined, categoryId: body.categoryId ?? undefined })
      return certView(c!, ctx)
    }
    if (method === 'DELETE') { certs.splice(certs.indexOf(c!), 1); return {} }
  }
  return undefined
}
