// Demo-mode data for Projects and resource allocation. See demo.ts for how it is plugged in.
import type { DemoCtx } from '@/lib/demoStep3'
import { demoAvatar } from '@/lib/demoArt'

type Stage = 'INTAKE' | 'DESIGN' | 'BUILD' | 'UAT' | 'LIVE'
interface Alloc { id: number; userId: number; roleOnProject?: string; allocationPct: number; startDate: string; endDate?: string }
interface Upd { id: number; authorId: number; note?: string; progressPct?: number; health?: string; stage?: string; createdAt: string }
interface Proj {
  id: number; code: string; name: string; client?: string; description?: string; ownerId?: number
  status: string; stage: Stage; health: string; priority: string; startDate?: string; targetDate?: string; progressPct: number
  allocs: Alloc[]; updates: Upd[]
  pdev?: number; dev?: string; issues: Iss[]; reports: Rep[]
}
interface Iss { id: number; kind: string; title: string; description?: string; criticality: string; status: string; ownerId?: number; ask?: string; raisedById: number; raisedAt: string; resolvedAt?: string; resolutionNote?: string }
interface Rep { id: number; kind: string; authorId: number; createdAt: string; stage: string; devSubstage?: string; health: string; progressPct: number; summary?: string; accomplishments?: string; nextSteps?: string }

const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString()
let nextProject = 8, nextAlloc = 100, nextUpd = 100, nextIss = 100, nextRep = 100
const I = (id: number, kind: string, title: string, criticality: string, status: string, ownerId: number, raisedBy: number, daysOpen: number, description?: string, ask?: string): Iss => ({ id, kind, title, description, criticality, status, ownerId, ask, raisedById: raisedBy, raisedAt: ago(daysOpen * 24) })
const R = (id: number, kind: string, authorId: number, hrs: number, stage: string, dev: string | undefined, health: string, pct: number, summary: string, done: string, next: string): Rep => ({ id, kind, authorId, createdAt: ago(hrs), stage, devSubstage: dev, health, progressPct: pct, summary, accomplishments: done, nextSteps: next })
const A = (userId: number, role: string, pct: number, start = -60, end?: number): Alloc => ({ id: nextAlloc++, userId, roleOnProject: role, allocationPct: pct, startDate: day(start), endDate: end == null ? undefined : day(end) })

const projects: Proj[] = [
  { id: 1, code: 'PRJ-001', name: 'Invoice Processing Bot', client: 'Finance Ops', description: 'Automate three-way match and posting of vendor invoices in SAP.', ownerId: 4, status: 'ACTIVE', stage: 'BUILD', health: 'GREEN', priority: 'HIGH', startDate: day(-50), targetDate: day(25), progressPct: 58,
    pdev: 5, dev: 'CODING', issues: [I(1, 'CHALLENGE', 'SAP session timeouts on long batches', 'MEDIUM', 'MITIGATING', 5, 4, 6, 'Bot loses the SAP GUI session after ~40 invoices.')], reports: [R(1, 'DEV', 5, 20, 'BUILD', 'CODING', 'GREEN', 58, 'Posting module started', 'Exception handling for missing PO numbers done', 'Finish posting module, begin code review'), R(2, 'STATUS', 4, 70, 'BUILD', undefined, 'GREEN', 50, 'On track for UAT in 3 weeks', 'Match logic complete', 'Posting module')], allocs: [A(5, 'RPA Developer', 60), A(6, 'Business Analyst', 40), A(11, 'RPA Developer', 50)],
    updates: [{ id: 1, authorId: 4, note: 'Exception handling for missing PO numbers is done. Starting the posting module.', progressPct: 58, health: 'GREEN', createdAt: ago(20) }, { id: 2, authorId: 4, note: 'Moved to Build', stage: 'BUILD', progressPct: 40, createdAt: ago(300) }] },
  { id: 2, code: 'PRJ-002', name: 'Claims Intake Automation', client: 'Healthcare Claims', description: 'Read claim forms with document AI and route to adjudication.', ownerId: 8, status: 'ACTIVE', stage: 'UAT', health: 'AMBER', priority: 'CRITICAL', startDate: day(-90), targetDate: day(6), progressPct: 85,
    pdev: 7, dev: 'TESTING', issues: [I(2, 'BLOCKER', 'UAT environment down intermittently', 'HIGH', 'OPEN', 14, 8, 3, 'Test runs fail when the claims sandbox restarts.', 'IT infra to stabilise sandbox this week'), I(3, 'CHALLENGE', 'OCR accuracy on handwritten forms', 'CRITICAL', 'OPEN', 7, 7, 9, '4 defects in confidence rules; go-live at risk.', 'Approval for extra 2 weeks of tuning')], reports: [R(3, 'DEV', 7, 8, 'UAT', 'TESTING', 'AMBER', 85, 'Defect fixing in UAT', 'Fixed 2 of 4 OCR defects', 'Re-run regression suite'), R(4, 'STATUS', 8, 50, 'UAT', undefined, 'AMBER', 82, 'Go-live date at risk', 'UAT started', 'Close defects')], allocs: [A(7, 'RPA Developer', 70), A(14, 'Test Engineer', 80), A(16, 'Business Analyst', 50)],
    updates: [{ id: 3, authorId: 8, note: 'UAT found 4 defects in the OCR confidence rules. Fixes in progress; go-live date at risk.', progressPct: 85, health: 'AMBER', createdAt: ago(8) }] },
  { id: 3, code: 'PRJ-003', name: 'HR Onboarding Workflow', client: 'People Team', description: 'Create accounts and access for new joiners from the HRMS trigger.', ownerId: 3, status: 'ACTIVE', stage: 'DESIGN', health: 'GREEN', priority: 'MEDIUM', startDate: day(-14), targetDate: day(70), progressPct: 22,
    pdev: 13, issues: [], reports: [R(5, 'STATUS', 3, 40, 'DESIGN', undefined, 'GREEN', 22, 'Design document with HR for sign-off', 'Process mapped', 'Sign-off and handover to build')], allocs: [A(12, 'Business Analyst', 60), A(13, 'Senior Developer', 30)],
    updates: [{ id: 4, authorId: 3, note: 'Process design document shared with HR for sign-off.', progressPct: 22, createdAt: ago(40) }] },
  { id: 4, code: 'PRJ-004', name: 'Reconciliation Dashboard', client: 'Treasury', description: 'Power BI view of daily bank reconciliation exceptions.', ownerId: 9, status: 'ACTIVE', stage: 'BUILD', health: 'RED', priority: 'HIGH', startDate: day(-70), targetDate: day(-4), progressPct: 64,
    pdev: 13, dev: 'CODING', issues: [I(4, 'BLOCKER', 'Source data feed delayed', 'CRITICAL', 'OPEN', 9, 13, 12, 'Treasury feed late by two weeks.', 'Director to escalate to Treasury head'), I(5, 'CHALLENGE', 'Dashboard refresh exceeds 30 min', 'HIGH', 'OPEN', 15, 15, 5, 'Dataset too large for a single refresh.')], reports: [R(6, 'DEV', 13, 30, 'BUILD', 'CODING', 'RED', 64, 'Blocked on data feed', 'Model and 6 of 9 visuals built', 'Resume once feed arrives'), R(7, 'STATUS', 9, 100, 'BUILD', undefined, 'RED', 60, 'Past target date', 'Build in progress', 'Escalate feed issue')], allocs: [A(13, 'Data Engineer', 80), A(15, 'RPA Developer', 60), A(5, 'RPA Developer', 30)],
    updates: [{ id: 5, authorId: 9, note: 'Source data feed delayed by two weeks. Escalated to Treasury IT.', progressPct: 64, health: 'RED', createdAt: ago(30) }] },
  { id: 5, code: 'PRJ-005', name: 'Customer Email Triage (GenAI)', client: 'Customer Support', description: 'Classify and draft replies for inbound support email.', ownerId: 10, status: 'ACTIVE', stage: 'INTAKE', health: 'GREEN', priority: 'MEDIUM', startDate: day(3), targetDate: day(120), progressPct: 5,
    pdev: 19, issues: [], reports: [], allocs: [A(10, 'Solution Architect', 40, 3), A(19, 'Python Developer', 30, 10)],
    updates: [{ id: 6, authorId: 10, note: 'Feasibility workshop booked for next week.', progressPct: 5, createdAt: ago(60) }] },
  { id: 6, code: 'PRJ-006', name: 'Payroll Validation Bot', client: 'Payroll', description: 'Daily validation of payroll inputs before month-end run.', ownerId: 4, status: 'ACTIVE', stage: 'LIVE', health: 'GREEN', priority: 'LOW', startDate: day(-120), targetDate: day(-10), progressPct: 100,
    pdev: 20, issues: [], reports: [R(8, 'STATUS', 4, 120, 'LIVE', undefined, 'GREEN', 100, 'Live; hypercare', 'Go-live done', 'Two weeks of hypercare')], allocs: [A(20, 'RPA Developer', 20, -120, 20), A(11, 'Support', 25, -20)],
    updates: [{ id: 7, authorId: 4, note: 'Live since last Friday. Hypercare for two weeks.', progressPct: 100, stage: 'LIVE', createdAt: ago(120) }] },
  { id: 7, code: 'PRJ-007', name: 'Vendor Master Clean-up', client: 'Procurement', description: 'One-time data cleansing of duplicate vendors.', ownerId: 3, status: 'COMPLETED', stage: 'LIVE', health: 'GREEN', priority: 'LOW', startDate: day(-150), targetDate: day(-60), progressPct: 100,
    issues: [], reports: [], allocs: [A(17, 'RPA Developer', 30, -150, -60)], updates: [{ id: 8, authorId: 3, note: 'Closed. 1,240 duplicates merged.', progressPct: 100, createdAt: ago(1500) }] },
]

const LEADERS = ['ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD']

export function step7Handle(method: string, path: string, body: any, me: any, ctx: DemoCtx): unknown {
  const leader = LEADERS.includes(me.role)
  const seesAll = me.role === 'ADMIN' || me.role === 'DIRECTOR'
  const ids = ctx.visibleIds(me)
  const photo = (id: number) => { const r = ctx.rows.find((x) => x.id === id); return !r || r.role === 'ADMIN' ? undefined : demoAvatar(id) }
  const name = (id?: number) => ctx.rows.find((r) => r.id === id)?.fullName
  const pref = (id?: number) => { const r = ctx.rows.find((x) => x.id === id); return r ? { id: r.id, fullName: r.fullName, role: r.role, photoUrl: photo(r.id) } : undefined }
  const chain = (p: Proj) => { const out: any[] = []; let cur = ctx.rows.find((r) => r.id === p.ownerId); let n = 0; while (cur && n++ < 6) { out.push(pref(cur.id)); cur = ctx.rows.find((r) => r.id === (cur as any).managerId) } return out }
  const issueView = (p: Proj, i: Iss) => ({ id: i.id, projectId: p.id, projectCode: p.code, projectName: p.name, kind: i.kind, title: i.title, description: i.description, criticality: i.criticality, status: i.status, ownerId: i.ownerId, ownerName: name(i.ownerId), ask: i.ask, raisedByName: name(i.raisedById), raisedAt: i.raisedAt, resolvedAt: i.resolvedAt, resolutionNote: i.resolutionNote })
  const canSee = (p: Proj) => seesAll || p.allocs.some((a) => ids.includes(a.userId)) || (p.ownerId != null && ids.includes(p.ownerId))
  const view = (p: Proj) => ({
    id: p.id, code: p.code, name: p.name, client: p.client, description: p.description, ownerId: p.ownerId, ownerName: name(p.ownerId),
    status: p.status, stage: p.stage, health: p.health, priority: p.priority, startDate: p.startDate, targetDate: p.targetDate, progressPct: p.progressPct, canEdit: leader, ownerManagerName: name((ctx.rows.find((r) => r.id === p.ownerId) as any)?.managerId), primaryDeveloper: pref(p.pdev), devSubstage: p.dev,
    openBlockers: p.issues.filter((i) => i.kind === 'BLOCKER' && i.status !== 'RESOLVED').length, openChallenges: p.issues.filter((i) => i.kind === 'CHALLENGE' && i.status !== 'RESOLVED').length,
    topCriticality: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].find((c) => p.issues.some((i) => i.status !== 'RESOLVED' && i.criticality === c)), lastReportAt: [...p.reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.createdAt,
    team: [...p.allocs].sort((a, b) => b.allocationPct - a.allocationPct).map((a) => ({ allocationId: a.id, userId: a.userId, fullName: name(a.userId), photoUrl: photo(a.userId), roleOnProject: a.roleOnProject, allocationPct: a.allocationPct, startDate: a.startDate, endDate: a.endDate })),
  })
  const detail = (p: Proj) => ({ project: view(p), updates: [...p.updates].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((u) => ({ id: u.id, authorName: name(u.authorId), note: u.note, progressPct: u.progressPct, health: u.health, stage: u.stage, createdAt: u.createdAt })), chain: chain(p), reports: [...p.reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => ({ ...r, authorName: name(r.authorId) })), issues: p.issues.map((i) => issueView(p, i)) })
  const find = (id: number) => { const p = projects.find((x) => x.id === id); if (!p || !canSee(p)) ctx.fail(404, 'Project not found'); return p! }
  const needLeader = () => { if (!leader) ctx.fail(403, 'Only team leaders can do that') }

  if (path === '/api/projects' && method === 'GET') return projects.filter(canSee).map(view)
  if (path === '/api/projects' && method === 'POST') {
    needLeader()
    const p: Proj = { id: nextProject, code: `PRJ-${String(nextProject).padStart(3, '0')}`, name: body.name, client: body.client ?? undefined, description: body.description ?? undefined, ownerId: body.ownerId ?? me.id, status: body.status, stage: body.stage, health: body.health, priority: body.priority, startDate: body.startDate ?? undefined, targetDate: body.targetDate ?? undefined, progressPct: body.progressPct, pdev: body.primaryDeveloperId ?? undefined, allocs: [], updates: [], issues: [], reports: [] }
    nextProject++; projects.unshift(p); return view(p)
  }
  if (path === '/api/projects/issues') return projects.filter(canSee).flatMap((p) => p.issues.map((i) => issueView(p, i)))
  if (path === '/api/projects/resources') {
    const pool = leader ? ids : [me.id]
    const today = day(0)
    return ctx.rows.filter((r) => r.status === 'ACTIVE' && pool.includes(r.id) && (r.role !== 'ADMIN' || r.id === me.id)).map((r) => {
      const assignments = projects.filter((p) => p.status === 'ACTIVE').flatMap((p) => p.allocs.filter((a) => a.userId === r.id && a.startDate <= today && (!a.endDate || a.endDate >= today)).map((a) => ({ projectId: p.id, projectCode: p.code, projectName: p.name, allocationPct: a.allocationPct, roleOnProject: a.roleOnProject })))
      return { userId: r.id, fullName: r.fullName, photoUrl: photo(r.id), designation: r.designation, role: r.role, totalPct: assignments.reduce((s, a) => s + a.allocationPct, 0), assignments }
    }).sort((a, b) => a.fullName.localeCompare(b.fullName))
  }
  const m = path.match(/^\/api\/projects\/(\d+)(?:\/(stage|updates|allocations|reports|issues)(?:\/(\d+))?)?$/)
  if (!m) return undefined
  const p = find(Number(m[1])), sub = m[2]
  if (!sub) {
    if (method === 'GET') return detail(p)
    needLeader()
    if (method === 'PUT') {
      const stageChanged = p.stage !== body.stage || p.health !== body.health || p.progressPct !== body.progressPct
      Object.assign(p, { name: body.name, client: body.client ?? undefined, description: body.description ?? undefined, ownerId: body.ownerId ?? p.ownerId, status: body.status, stage: body.stage, health: body.health, priority: body.priority, startDate: body.startDate ?? undefined, targetDate: body.targetDate ?? undefined, progressPct: body.progressPct, pdev: body.primaryDeveloperId ?? undefined })
      if (stageChanged) p.updates.push({ id: nextUpd++, authorId: me.id, progressPct: p.progressPct, health: p.health, stage: p.stage, createdAt: new Date().toISOString() })
      return view(p)
    }
    if (method === 'DELETE') { projects.splice(projects.indexOf(p), 1); return {} }
  }
  if (sub === 'stage' && method === 'PUT') {
    needLeader(); p.stage = body.stage
    p.updates.push({ id: nextUpd++, authorId: me.id, note: `Moved to ${body.stage}`, progressPct: p.progressPct, health: p.health, stage: body.stage, createdAt: new Date().toISOString() })
    return view(p)
  }
  if (sub === 'updates' && method === 'POST') {
    const changes = body.progressPct != null || body.health || body.stage
    if (!body.note?.trim() && !changes) ctx.fail(400, 'Write a note or change the progress')
    if (changes && !leader) ctx.fail(403, 'Only team leaders can change progress, health or stage')
    if (body.progressPct != null) p.progressPct = body.progressPct
    if (body.health) p.health = body.health
    if (body.stage) p.stage = body.stage
    p.updates.push({ id: nextUpd++, authorId: me.id, note: body.note?.trim() || undefined, progressPct: body.progressPct ?? undefined, health: body.health ?? undefined, stage: body.stage ?? undefined, createdAt: new Date().toISOString() })
    return detail(p)
  }
  if (sub === 'reports' && method === 'POST') {
    const isDev = p.pdev === me.id
    if (!leader && !(isDev && body.kind === 'DEV')) ctx.fail(403, 'Only team leaders or the primary developer can post this report')
    if (body.kind === 'DEV' && !body.devSubstage) ctx.fail(400, 'Choose the development step')
    if (!body.summary?.trim() && !body.nextSteps?.trim() && !(body.issues ?? []).length) ctx.fail(400, 'Add a summary, next steps or an issue')
    p.reports.push({ id: nextRep++, kind: body.kind, authorId: me.id, createdAt: new Date().toISOString(), stage: body.stage ?? p.stage, devSubstage: body.devSubstage ?? undefined, health: body.health, progressPct: body.progressPct, summary: body.summary, accomplishments: body.accomplishments, nextSteps: body.nextSteps })
    if (leader && body.stage) p.stage = body.stage
    if (body.devSubstage) p.dev = body.devSubstage
    p.health = body.health; p.progressPct = body.progressPct
    ;(body.issues ?? []).forEach((i: any) => p.issues.push({ id: nextIss++, kind: i.kind, title: i.title, description: i.description ?? undefined, criticality: i.criticality, status: 'OPEN', ownerId: i.ownerId ?? undefined, ask: i.ask ?? undefined, raisedById: me.id, raisedAt: new Date().toISOString() }))
    return detail(p)
  }
  if (sub === 'issues' && method === 'PUT') {
    const it = p.issues.find((x) => x.id === Number(m[3])); if (!it) ctx.fail(404, 'Issue not found')
    if (body.status) { it!.status = body.status; if (body.status === 'RESOLVED') { it!.resolvedAt = new Date().toISOString(); it!.resolutionNote = body.resolutionNote ?? undefined } }
    if (body.criticality) it!.criticality = body.criticality
    return detail(p)
  }
  if (sub === 'issues' && method === 'POST') { needLeader(); p.issues.push({ id: nextIss++, kind: body.kind, title: body.title, description: body.description ?? undefined, criticality: body.criticality, status: 'OPEN', ownerId: body.ownerId ?? undefined, ask: body.ask ?? undefined, raisedById: me.id, raisedAt: new Date().toISOString() }); return detail(p) }
  if (sub === 'allocations') {
    needLeader()
    if (method === 'POST') {
      if (!ids.includes(body.userId) && me.role !== 'ADMIN') ctx.fail(403, 'You can only allocate people in your reporting line')
      if (body.allocationPct < 1 || body.allocationPct > 100) ctx.fail(400, 'Allocation must be between 1 and 100')
      const ex = p.allocs.find((a) => a.userId === body.userId)
      const next = { roleOnProject: body.roleOnProject ?? undefined, allocationPct: body.allocationPct, startDate: body.startDate, endDate: body.endDate ?? undefined }
      if (ex) Object.assign(ex, next); else p.allocs.push({ id: nextAlloc++, userId: body.userId, ...next })
      return view(p)
    }
    if (method === 'DELETE') { p.allocs = p.allocs.filter((a) => a.id !== Number(m[3])); return view(p) }
  }
  return undefined
}
