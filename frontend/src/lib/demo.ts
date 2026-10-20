// =====================================================================
// DEMO MODE - a pretend backend that lives inside the browser.
// Used by `npm run demo` so you can click through the whole portal with
// NO Docker, NO Java and NO database. Data resets when you refresh.
// It is switched on only by `npm run demo` (see vite.config.ts); the real build never uses it.
// =====================================================================
import type { Role, Team, User } from '@/types'
import { addDays, iso, parseISO, startOfWeek } from '@/lib/dates'
import { step3Handle, step3Summary, type DemoCtx } from '@/lib/demoStep3'
import { step4Handle } from '@/lib/demoStep4'
import { step5Handle } from '@/lib/demoStep5'
import { step6Handle } from '@/lib/demoStep6'
import { step7Handle } from '@/lib/demoStep7'
import { demoAvatar } from '@/lib/demoArt'

const DEMO_PASSWORD = 'Demo@12345'
const ADMIN_PASSWORD = 'Admin@12345'

type Row = Omit<User, 'teamName' | 'managerName'> & { password: string }

let nextId = 100
const teams: { id: number; name: string; description?: string }[] = [
  { id: 1, name: 'Automation CoE', description: 'Automation / RPA Centre of Excellence' },
  { id: 2, name: 'Healthcare Delivery', description: 'Claims and enrolment automations' },
]

function row(id: number, employeeId: string, fullName: string, email: string, role: Role, designation: string, managerId?: number, teamId = 1, password = DEMO_PASSWORD): Row {
  return { id, employeeId, fullName, email, role, designation, teamId, managerId, status: 'ACTIVE', workStatus: 'AVAILABLE', leaveBalance: 18, password }
}

const rows: Row[] = [
  row(1, 'ADMIN001', 'Portal Administrator', 'admin@pocrpa.local', 'ADMIN', 'Portal Administrator', undefined, 1, ADMIN_PASSWORD),
  row(2, 'DEMO001', 'Diana Director', 'director@pocrpa.local', 'DIRECTOR', 'Director - Automation'),
  row(3, 'DEMO002', 'Manoj Manager', 'manager@pocrpa.local', 'MANAGER', 'Delivery Manager', 2),
  row(4, 'DEMO003', 'Leena Lead', 'lead@pocrpa.local', 'LEAD', 'RPA Tech Lead', 3),
  row(5, 'DEMO004', 'Ishaan Developer', 'ic1@pocrpa.local', 'INDIVIDUAL_CONTRIBUTOR', 'RPA Developer', 4),
  row(6, 'DEMO005', 'Isha Analyst', 'ic2@pocrpa.local', 'INDIVIDUAL_CONTRIBUTOR', 'Automation Analyst', 4),
  row(7, 'DEMO006', 'Rohan Developer', 'ic3@pocrpa.local', 'INDIVIDUAL_CONTRIBUTOR', 'RPA Developer', 10, 2),
  row(8, 'DEMO007', 'Meera Manager', 'meera@pocrpa.local', 'MANAGER', 'Delivery Manager - Healthcare', 2, 2),
  row(9, 'DEMO008', 'Arjun Lead', 'arjun@pocrpa.local', 'LEAD', 'RPA Tech Lead', 3),
  row(10, 'DEMO009', 'Sneha Lead', 'sneha@pocrpa.local', 'LEAD', 'Solution Architect', 8, 2),
  row(11, 'DEMO010', 'Karthik Nair', 'karthik@pocrpa.local', 'INDIVIDUAL_CONTRIBUTOR', 'RPA Developer', 4),
  row(12, 'DEMO011', 'Priya Sharma', 'priya@pocrpa.local', 'INDIVIDUAL_CONTRIBUTOR', 'Automation Analyst', 4),
  row(13, 'DEMO012', 'Vikram Rao', 'vikram@pocrpa.local', 'INDIVIDUAL_CONTRIBUTOR', 'Senior RPA Developer', 9),
  row(14, 'DEMO013', 'Ananya Iyer', 'ananya@pocrpa.local', 'INDIVIDUAL_CONTRIBUTOR', 'Test Engineer', 9),
  row(15, 'DEMO014', 'Rahul Verma', 'rahul@pocrpa.local', 'INDIVIDUAL_CONTRIBUTOR', 'RPA Developer', 9),
  row(16, 'DEMO015', 'Divya Menon', 'divya@pocrpa.local', 'INDIVIDUAL_CONTRIBUTOR', 'Business Analyst', 10, 2),
  row(17, 'DEMO016', 'Suresh Kumar', 'suresh@pocrpa.local', 'INDIVIDUAL_CONTRIBUTOR', 'RPA Developer', 10, 2),
  row(18, 'DEMO017', 'Pooja Singh', 'pooja@pocrpa.local', 'INDIVIDUAL_CONTRIBUTOR', 'Automation Analyst', 10, 2),
  row(19, 'DEMO018', 'Naveen Gowda', 'naveen@pocrpa.local', 'INDIVIDUAL_CONTRIBUTOR', 'Python Developer', 10, 2),
  row(20, 'DEMO019', 'Tanvi Desai', 'tanvi@pocrpa.local', 'INDIVIDUAL_CONTRIBUTOR', 'RPA Developer', 4),
]
rows.find((r) => r.id === 14)!.workStatus = 'LEAVE'
rows.find((r) => r.id === 18)!.workStatus = 'OOO'

export const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@pocrpa.local', password: ADMIN_PASSWORD },
  { label: 'Director', email: 'director@pocrpa.local', password: DEMO_PASSWORD },
  { label: 'Manager', email: 'manager@pocrpa.local', password: DEMO_PASSWORD },
  { label: 'Lead', email: 'lead@pocrpa.local', password: DEMO_PASSWORD },
  { label: 'Contributor', email: 'ic1@pocrpa.local', password: DEMO_PASSWORD },
]

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}
const fail = (status: number, message: string): never => { throw new HttpError(status, message) }

function view(r: Row): User {
  const { password: _p, ...rest } = r
  void _p
  return {
    ...rest,
    photoUrl: rest.photoUrl ?? (r.role === 'ADMIN' ? undefined : demoAvatar(r.id)),
    teamName: teams.find((t) => t.id === r.teamId)?.name,
    managerName: rows.find((x) => x.id === r.managerId)?.fullName,
  }
}

function subordinates(id: number): number[] {
  const out: number[] = []
  const walk = (m: number) => rows.filter((r) => r.managerId === m).forEach((r) => { out.push(r.id); walk(r.id) })
  walk(id)
  return out
}

function visibleIds(me: Row): number[] {
  if (me.role === 'ADMIN') return rows.map((r) => r.id)
  if (me.role === 'INDIVIDUAL_CONTRIBUTOR') return [me.id]
  return [me.id, ...subordinates(me.id)]
}

function checkPassword(pw: string) {
  const ok = pw.length >= 8 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /\d/.test(pw)
  if (!ok) fail(400, 'Password must be 8+ characters with upper-case, lower-case and a number')
}


// ---------------- attendance + leave demo data ----------------
type Att = { id: number; userId: number; workDate: string; startTime: string; endTime: string; activityType: string; workMode: string; remarks?: string; hours: number }
type Lv = { id: number; userId: number; startDate: string; endDate: string; days: number; leaveType: string; reason?: string; status: string; reviewedByName?: string; reviewComment?: string; reviewedAt?: string; createdAt: string }
const attendance: Att[] = []
const leaves: Lv[] = []
const holidays: { id: number; date: string; name: string }[] = []
let seq = 1000

const hoursBetween = (a: string, b: string) => (Number(b.slice(0, 2)) * 60 + Number(b.slice(3, 5)) - Number(a.slice(0, 2)) * 60 - Number(a.slice(3, 5))) / 60
const isWeekendStr = (s: string) => { const d = parseISO(s).getDay(); return d === 0 || d === 6 }
const holidaySet = () => new Set(holidays.map((h) => h.date))
function workingDays(a: string, b: string): number {
  let n = 0; const hs = holidaySet()
  for (let d = parseISO(a); iso(d) <= b; d = addDays(d, 1)) if (!isWeekendStr(iso(d)) && !hs.has(iso(d))) n++
  return n
}
function pendingFor(me: Row): Lv[] {
  if (!['ADMIN', 'DIRECTOR', 'MANAGER'].includes(me.role)) return []
  const ids = me.role === 'ADMIN' ? rows.map((r) => r.id) : subordinates(me.id)
  return leaves.filter((l) => ids.includes(l.userId) && l.userId !== me.id)
}
const lvView = (l: Lv) => ({ ...l, userName: rows.find((r) => r.id === l.userId)?.fullName ?? '' })

function seedDemoData() {
  const mon = startOfWeek(new Date())
  const today = iso(new Date())
  const slots: [string, string, string][] = [['09:00', '10:00', 'MEETING'], ['10:00', '13:00', 'WORK'], ['13:00', '14:00', 'BREAK'], ['14:00', '17:30', 'WORK']]
  for (const uid of rows.filter((r) => r.role !== 'ADMIN').map((r) => r.id)) {
    for (let w = -3; w <= 0; w++) {
      for (let i = 0; i < 5; i++) {
        const day = iso(addDays(mon, w * 7 + i))
        if (day >= today && !(w === 0 && day === today)) continue
        if (day > today) continue
        slots.forEach(([s, e, t], k) => {
          if ((uid + i + k) % 7 === 0) return
          attendance.push({ id: seq++, userId: uid, workDate: day, startTime: s, endTime: e, activityType: t, workMode: (i + uid) % 3 === 0 ? 'HOME' : 'OFFICE', hours: hoursBetween(s, e) })
        })
        if ((uid + i) % 5 === 0) attendance.push({ id: seq++, userId: uid, workDate: day, startTime: '17:30', endTime: '18:30', activityType: 'TRAINING', workMode: 'OFFICE', remarks: 'Internal learning session', hours: 1 })
      }
    }
  }
  const mk = (userId: number, from: number, len: number, leaveType: string, status: string, reason: string) => {
    const a = iso(addDays(mon, from)); const b = iso(addDays(mon, from + len - 1))
    leaves.push({ id: seq++, userId, startDate: a, endDate: b, days: workingDays(a, b), leaveType, reason, status, createdAt: new Date().toISOString(), ...(status === 'APPROVED' ? { reviewedByName: 'Manoj Manager' } : {}) })
  }
  mk(5, 9, 3, 'ANNUAL', 'APPROVED', 'Family trip')
  mk(6, 14, 2, 'ANNUAL', 'REQUESTED', 'Wedding in hometown')
  mk(4, 16, 1, 'CASUAL', 'REQUESTED', 'Personal work')
  mk(3, 21, 5, 'ANNUAL', 'APPROVED', 'Vacation')
  mk(11, 7, 2, 'CASUAL', 'APPROVED', 'Personal work')
  mk(12, 10, 4, 'ANNUAL', 'REQUESTED', 'Family function')
  mk(13, 3, 1, 'SICK', 'APPROVED', 'Fever')
  mk(14, -1, 5, 'ANNUAL', 'APPROVED', 'Vacation')
  mk(15, 17, 3, 'ANNUAL', 'REQUESTED', 'Travel home')
  mk(16, 8, 2, 'COMP_OFF', 'APPROVED', 'Weekend deployment')
  mk(17, 15, 1, 'CASUAL', 'REQUESTED', 'Bank work')
  mk(18, 0, 3, 'SICK', 'APPROVED', 'Recovering from flu')
  mk(19, 22, 5, 'ANNUAL', 'REQUESTED', 'Holiday trip')
  mk(20, 12, 2, 'CASUAL', 'REQUESTED', 'Festival')
  mk(9, 18, 2, 'ANNUAL', 'APPROVED', 'Short break')
  holidays.push({ id: seq++, date: iso(addDays(mon, 11)), name: 'Founders Day' })
}
seedDemoData()

function attendanceHandle(method: string, path: string, query: URLSearchParams, body: any, me: Row): unknown {
  if (path === '/api/attendance' && method === 'GET') {
    const from = query.get('from')!, to = query.get('to')!
    const uid = Number(query.get('userId') ?? me.id)
    if (!visibleIds(me).includes(uid)) fail(403, 'You do not have permission to do that')
    return attendance.filter((a) => a.userId === uid && a.workDate >= from && a.workDate <= to).sort((a, b) => (a.workDate + a.startTime).localeCompare(b.workDate + b.startTime))
  }
  const check = (b: any, ignore?: number) => {
    if (b.workDate > iso(new Date())) fail(400, 'You cannot log time for a future date')
    if (b.endTime <= b.startTime) fail(400, 'End time must be after start time')
    if (attendance.some((a) => a.id !== ignore && a.userId === me.id && a.workDate === b.workDate && a.startTime < b.endTime && b.startTime < a.endTime)) fail(409, 'This overlaps another entry on the same day')
  }
  if (path === '/api/attendance' && method === 'POST') {
    check(body)
    const a: Att = { id: seq++, userId: me.id, ...body, hours: hoursBetween(body.startTime, body.endTime) }
    attendance.push(a); return a
  }
  const m = path.match(/^\/api\/attendance\/(\d+)$/)
  if (m) {
    const a = attendance.find((x) => x.id === Number(m[1]) && x.userId === me.id) ?? fail(404, 'Entry not found')
    if (method === 'PUT') { check(body, a!.id); Object.assign(a!, body, { hours: hoursBetween(body.startTime, body.endTime) }); return a }
    if (method === 'DELETE') { attendance.splice(attendance.indexOf(a!), 1); return {} }
  }
  if (path === '/api/attendance/team') {
    if (me.role === 'INDIVIDUAL_CONTRIBUTOR') fail(403, 'You do not have permission to do that')
    const from = query.get('from')!, to = query.get('to')!
    const todayStr = iso(new Date()); const end = to < todayStr ? to : todayStr
    const ids = visibleIds(me)
    const outRows = ids.map((id) => {
      const r = rows.find((x) => x.id === id)!
      const mine = attendance.filter((a) => a.userId === id && a.workDate >= from && a.workDate <= to)
      const sum = (t: string) => Math.round(mine.filter((a) => a.activityType === t).reduce((s, a) => s + a.hours, 0) * 10) / 10
      const work = sum('WORK'), meet = sum('MEETING'), train = sum('TRAINING'), brk = sum('BREAK')
      const away = new Set<string>()
      leaves.filter((l) => l.userId === id && l.status === 'APPROVED').forEach((l) => { for (let d = parseISO(l.startDate); iso(d) <= l.endDate; d = addDays(d, 1)) away.add(iso(d)) })
      let days = 0; const hs = holidaySet()
      for (let d = parseISO(from); iso(d) <= end; d = addDays(d, 1)) if (!isWeekendStr(iso(d)) && !hs.has(iso(d)) && !away.has(iso(d))) days++
      const expected = days * 8; const productive = work + meet + train
      return { userId: id, fullName: r.fullName, designation: r.designation, workHours: work, meetingHours: meet, trainingHours: train, breakHours: brk, productiveHours: productive, expectedHours: expected, utilizationPercent: expected ? Math.round((productive / expected) * 1000) / 10 : 0 }
    })
    const daily: { date: string; hours: number }[] = []
    for (let d = parseISO(from); iso(d) <= to; d = addDays(d, 1)) {
      const k = iso(d)
      daily.push({ date: k, hours: Math.round(attendance.filter((a) => ids.includes(a.userId) && a.workDate === k && a.activityType !== 'BREAK').reduce((s, a) => s + a.hours, 0) * 10) / 10 })
    }
    const tp = outRows.reduce((s, r) => s + r.productiveHours, 0), te = outRows.reduce((s, r) => s + r.expectedHours, 0)
    return { from, to, rows: outRows, daily, teamProductiveHours: tp, teamExpectedHours: te, teamUtilizationPercent: te ? Math.round((tp / te) * 1000) / 10 : 0 }
  }
  return undefined
}

function leaveHandle(method: string, path: string, query: URLSearchParams, body: any, me: Row): unknown {
  if (path === '/api/leave/my') return leaves.filter((l) => l.userId === me.id).sort((a, b) => b.startDate.localeCompare(a.startDate)).map(lvView)
  if (path === '/api/leave' && method === 'POST') {
    if (body.endDate < body.startDate) fail(400, 'End date cannot be before start date')
    const days = workingDays(body.startDate, body.endDate)
    if (days === 0) fail(400, 'The selected dates have no working days')
    if (body.leaveType !== 'SICK' && body.startDate < iso(new Date())) fail(400, 'Only sick leave can be back-dated')
    if (leaves.some((l) => l.userId === me.id && ['REQUESTED', 'APPROVED'].includes(l.status) && l.startDate <= body.endDate && body.startDate <= l.endDate)) fail(409, 'You already have leave in this period')
    if (body.leaveType === 'ANNUAL') {
      const held = leaves.filter((l) => l.userId === me.id && l.status === 'REQUESTED' && l.leaveType === 'ANNUAL').reduce((s, l) => s + l.days, 0)
      if (days + held > me.leaveBalance) fail(400, `Not enough annual leave. Balance ${me.leaveBalance}, already requested ${held}.`)
    }
    const l: Lv = { id: seq++, userId: me.id, startDate: body.startDate, endDate: body.endDate, days, leaveType: body.leaveType, reason: body.reason, status: 'REQUESTED', createdAt: new Date().toISOString() }
    leaves.push(l); return lvView(l)
  }
  let m = path.match(/^\/api\/leave\/(\d+)\/cancel$/)
  if (m) {
    const l = leaves.find((x) => x.id === Number(m![1]) && x.userId === me.id) ?? fail(404, 'Request not found')
    if (!['REQUESTED', 'APPROVED'].includes(l!.status)) fail(400, 'This request can no longer be cancelled')
    if (l!.status === 'APPROVED' && l!.leaveType === 'ANNUAL') me.leaveBalance += l!.days
    l!.status = 'CANCELLED'; return lvView(l!)
  }
  if (path === '/api/leave/approvals') {
    if (!['ADMIN', 'DIRECTOR', 'MANAGER'].includes(me.role)) fail(403, 'You do not have permission to do that')
    return pendingFor(me).sort((a, b) => (a.status === 'REQUESTED' ? 0 : 1) - (b.status === 'REQUESTED' ? 0 : 1) || a.startDate.localeCompare(b.startDate)).map(lvView)
  }
  m = path.match(/^\/api\/leave\/(\d+)\/decision$/)
  if (m) {
    const l = pendingFor(me).find((x) => x.id === Number(m![1])) ?? fail(403, 'You cannot decide this request')
    if (l!.status !== 'REQUESTED') fail(400, 'This request was already decided')
    l!.status = body.approve ? 'APPROVED' : 'REJECTED'; l!.reviewedByName = me.fullName; l!.reviewComment = body.comment; l!.reviewedAt = new Date().toISOString()
    if (body.approve && l!.leaveType === 'ANNUAL') { const r = rows.find((x) => x.id === l!.userId)!; r.leaveBalance -= l!.days }
    return lvView(l!)
  }
  if (path === '/api/leave/calendar') {
    const from = query.get('from')!, to = query.get('to')!
    const ids = visibleIds(me); const lead = ['ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD'].includes(me.role)
    const peers = me.managerId ? [me.managerId, ...rows.filter((r) => r.managerId === me.managerId).map((r) => r.id)] : ids
    const list = leaves.filter((l) => l.startDate <= to && l.endDate >= from).filter((l) =>
      l.userId === me.id ? !['REJECTED', 'CANCELLED'].includes(l.status)
        : l.status === 'APPROVED' ? (ids.includes(l.userId) || peers.includes(l.userId))
          : l.status === 'REQUESTED' && lead && ids.includes(l.userId))
    return { holidays: holidays.filter((h) => h.date >= from && h.date <= to), leaves: list.map((l) => ({ id: l.id, userId: l.userId, userName: rows.find((r) => r.id === l.userId)!.fullName, startDate: l.startDate, endDate: l.endDate, leaveType: l.leaveType, status: l.status, mine: l.userId === me.id })) }
  }
  if (path === '/api/holidays') return holidays.filter((h) => h.date >= query.get('from')! && h.date <= query.get('to')!)
  if (path === '/api/admin/holidays' && method === 'POST') {
    if (me.role !== 'ADMIN') fail(403, 'You do not have permission to do that')
    if (holidays.some((h) => h.date === body.date)) fail(409, 'A holiday already exists on this date')
    const h = { id: seq++, date: body.date, name: String(body.name).trim() }
    holidays.push(h); return h
  }
  m = path.match(/^\/api\/admin\/holidays\/(\d+)$/)
  if (m && method === 'DELETE') {
    if (me.role !== 'ADMIN') fail(403, 'You do not have permission to do that')
    const i = holidays.findIndex((h) => h.id === Number(m![1])); if (i >= 0) holidays.splice(i, 1); return {}
  }
  return undefined
}

function handle(method: string, path: string, body: any, token: string | null, query = new URLSearchParams()): unknown {
  const me = token?.startsWith('demo-') ? rows.find((r) => r.id === Number(token.slice(5))) : undefined
  const needUser = () => me ?? fail(401, 'Please log in again')
  const needAdmin = () => { if (needUser().role !== 'ADMIN') fail(403, 'You do not have permission to do that'); return me! }

  // ---- auth ----
  if (path === '/api/auth/login' && method === 'POST') {
    const key = String(body.login ?? '').trim().toLowerCase()
    const r = rows.find((x) => x.email === key || x.employeeId.toLowerCase() === key)
    if (!r || r.password !== body.password) fail(401, 'Invalid login or password')
    if (r!.status !== 'ACTIVE') fail(401, 'This account is inactive. Please contact an administrator.')
    return { token: `demo-${r!.id}`, expiresInSeconds: 28800, user: view(r!) }
  }
  if (path === '/api/auth/register' && method === 'POST') {
    checkPassword(body.password)
    if (rows.some((r) => r.email === String(body.email).toLowerCase())) fail(409, 'This email is already registered')
    if (rows.some((r) => r.employeeId.toLowerCase() === String(body.employeeId).toLowerCase())) fail(409, 'This employee ID is already registered')
    rows.push({ ...row(nextId++, body.employeeId, body.fullName, String(body.email).toLowerCase(), 'INDIVIDUAL_CONTRIBUTOR', body.designation ?? ''), teamId: undefined, password: body.password })
    return { message: 'Account created. You can log in now.' }
  }
  if (path === '/api/auth/forgot-password') return { message: 'Demo mode: no email is sent. In the real portal the reset link is written to the server log.' }
  if (path === '/api/auth/reset-password') { checkPassword(body.newPassword); return { message: 'Password updated (demo).' } }
  if (path === '/api/auth/change-password') {
    const u = needUser()
    if (u.password !== body.currentPassword) fail(400, 'Current password is incorrect')
    checkPassword(body.newPassword)
    u.password = body.newPassword
    return { message: 'Password changed' }
  }
  if (path === '/api/auth/logout') return { message: 'Logged out' }

  // ---- profile ----
  if (path === '/api/me' && method === 'GET') return view(needUser())
  if (path === '/api/me' && method === 'PUT') {
    const u = needUser()
    if (!String(body.fullName ?? '').trim()) fail(400, 'Full name is required')
    u.fullName = body.fullName.trim(); u.designation = body.designation; u.aboutMe = body.aboutMe
    return view(u)
  }
  if (path === '/api/me/photo') {
    const u = needUser()
    const file = (body as FormData).get('file')
    if (file instanceof File) u.photoUrl = URL.createObjectURL(file)
    return view(u)
  }

  // ---- people ----
  if (path === '/api/dashboard/summary') {
    const u = needUser(); const n = visibleIds(u).length
    const mon = iso(startOfWeek(new Date())); const todayStr = iso(new Date())
    const hrs = attendance.filter((a) => a.userId === u.id && a.workDate >= mon && a.workDate <= todayStr && a.activityType !== 'BREAK').reduce((t, a) => t + a.hours, 0)
    const pending = pendingFor(u).filter((l) => l.status === 'REQUESTED').length
    return { workStatus: u.workStatus, leaveBalance: u.leaveBalance, teamSize: Math.max(n - 1, 0), visiblePeople: n, hoursThisWeek: Math.round(hrs * 10) / 10, pendingApprovals: pending, ...step3Summary(u.id) }
  }
  if (path.startsWith('/api/attendance')) { const r = attendanceHandle(method, path, query, body, needUser()); if (r !== undefined) return r }
  if (path.startsWith('/api/skills') || path.startsWith('/api/assessments') || path.startsWith('/api/certifications') || path.startsWith('/api/admin/skills')) {
    const u = needUser()
    const ctx: DemoCtx = { rows, teams, visibleIds, fail }
    const r = step3Handle(method, path, body, u, ctx); if (r !== undefined) return r
  }
  if (path.startsWith('/api/ideas') || path.startsWith('/api/events') || path.startsWith('/api/notifications')) {
    const u = needUser()
    const r = step4Handle(method, path, query, body, u, { rows, teams, visibleIds, fail }); if (r !== undefined) return r
  }
  if (path.startsWith('/api/birthdays') || path.startsWith('/api/admin/birthdays') || path === '/api/org/tree') { const r = step6Handle(method, path, body, needUser(), { rows, teams, visibleIds, fail }); if (r !== undefined) return r }
  if (path.startsWith('/api/projects')) { const r = step7Handle(method, path, body, needUser(), { rows, teams, visibleIds, fail }); if (r !== undefined) return r }
  if (path.startsWith('/api/reports')) { const r = step5Handle(path, query, needUser(), { rows, teams, visibleIds, fail }); if (r !== undefined) return r }
  if (path.startsWith('/api/leave') || path === '/api/holidays' || path.startsWith('/api/admin/holidays')) { const r = leaveHandle(method, path, query, body, needUser()); if (r !== undefined) return r }
  if (path === '/api/users' && method === 'GET') {
    const u = needUser()
    if (u.role === 'INDIVIDUAL_CONTRIBUTOR') fail(403, 'You do not have permission to do that')
    const ids = visibleIds(u)
    return rows.filter((r) => ids.includes(r.id)).map(view).sort((a, b) => a.fullName.localeCompare(b.fullName))
  }
  if (path === '/api/teams' && method === 'GET') {
    needUser()
    return teams.map((t) => ({ ...t, memberCount: rows.filter((r) => r.teamId === t.id).length } as Team))
  }

  // ---- admin ----
  if (path === '/api/admin/users' && method === 'GET') { needAdmin(); return rows.map(view).sort((a, b) => a.fullName.localeCompare(b.fullName)) }
  if (path === '/api/admin/users' && method === 'POST') {
    needAdmin(); checkPassword(body.password)
    if (rows.some((r) => r.email === String(body.email).toLowerCase())) fail(409, 'This email is already registered')
    if (rows.some((r) => r.employeeId.toLowerCase() === String(body.employeeId).toLowerCase())) fail(409, 'This employee ID is already registered')
    const r: Row = { ...row(nextId++, body.employeeId, body.fullName, String(body.email).toLowerCase(), body.role, body.designation ?? '', body.managerId ?? undefined, body.teamId ?? undefined), password: body.password }
    rows.push(r)
    return view(r)
  }
  let m = path.match(/^\/api\/admin\/users\/(\d+)$/)
  if (m && method === 'DELETE') {
    const admin = needAdmin(); const i = rows.findIndex((x) => x.id === Number(m![1]))
    if (i < 0) fail(404, 'User not found')
    if (rows[i].id === admin.id) fail(400, 'You cannot delete your own account')
    rows.splice(i, 1); rows.forEach((r) => { if (r.managerId === Number(m![1])) r.managerId = undefined })
    return undefined
  }
  if (m && method === 'PUT') {
    const admin = needAdmin(); const r = rows.find((x) => x.id === Number(m![1])) ?? fail(404, 'User not found')
    if (body.fullName) r.fullName = body.fullName
    if (body.designation !== undefined) r.designation = body.designation
    if (body.role) { if (r.id === admin.id && body.role !== 'ADMIN') fail(400, 'You cannot remove your own admin role'); r.role = body.role }
    if (body.status) { if (r.id === admin.id && body.status === 'INACTIVE') fail(400, 'You cannot deactivate yourself'); r.status = body.status }
    r.teamId = body.clearTeam ? undefined : (body.teamId ?? r.teamId)
    if (body.clearManager) r.managerId = undefined
    else if (body.managerId) {
      if (body.managerId === r.id) fail(400, 'A person cannot be their own manager')
      if (subordinates(r.id).includes(body.managerId)) fail(400, 'This would create a reporting loop')
      r.managerId = body.managerId
    }
    return view(r)
  }
  m = path.match(/^\/api\/admin\/users\/(\d+)\/reset-password$/)
  if (m && method === 'POST') {
    needAdmin(); checkPassword(body.newPassword)
    ;(rows.find((x) => x.id === Number(m![1])) ?? fail(404, 'User not found')).password = body.newPassword
    return {}
  }
  if (path === '/api/admin/teams' && method === 'POST') {
    needAdmin()
    if (teams.some((t) => t.name.toLowerCase() === String(body.name).trim().toLowerCase())) fail(409, 'A team with this name already exists')
    const t = { id: nextId++, name: String(body.name).trim(), description: body.description }
    teams.push(t)
    return { ...t, memberCount: 0 }
  }

  return fail(404, 'Not available in demo mode')
}

/** Replaces window.fetch so every /api/... call is answered by the code above. */
export function installDemoApi() {
  const realFetch = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url
    if (!url.startsWith('/api/')) return realFetch(input, init)
    await new Promise((r) => setTimeout(r, 180)) // feels like a real network call
    const headers = new Headers(init?.headers)
    const token = headers.get('Authorization')?.replace('Bearer ', '') ?? null
    let body: any = init?.body
    if (typeof body === 'string') { try { body = JSON.parse(body) } catch { body = {} } }
    try {
      const [pathOnly, qs = ''] = url.split('?')
      const data = handle((init?.method ?? 'GET').toUpperCase(), pathOnly, body ?? {}, token, new URLSearchParams(qs))
      return new Response(JSON.stringify(data ?? {}), { status: 200, headers: { 'Content-Type': 'application/json' } })
    } catch (e) {
      if (e instanceof HttpError) {
        return new Response(JSON.stringify({ message: e.message }), { status: e.status, headers: { 'Content-Type': 'application/json' } })
      }
      throw e
    }
  }
}
