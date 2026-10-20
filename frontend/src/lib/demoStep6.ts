// Demo-mode data for Birthdays and the Team Tree. See demo.ts for how it is plugged in.
import type { DemoCtx } from '@/lib/demoStep3'
import { demoAvatar } from '@/lib/demoArt'

// Everyone gets a birthday spread over the coming weeks so the calendar and widgets look alive. Ananya has hers today.
const mine = new Map<number, { month: number; day: number }>()
const spread = [0, 2, 5, 9, 13, 18, 24, 31, 38, 47, 60, 75, 90, -4, 120, 160, 200, 250]
let k = 0
;[14, 5, 6, 4, 11, 12, 13, 15, 16, 17, 19, 20, 7, 9, 10, 3, 8, 2].forEach((uid) => {
  const d = new Date(); d.setDate(d.getDate() + spread[k++])
  mine.set(uid, { month: d.getMonth() + 1, day: d.getDate() })
})

// The admin's birthday name list (people without an account). Ids here are list ids, shown on the calendar as negative user ids.
const directory: { id: number; fullName: string; month: number; day: number }[] = [
  ['Sohan Kumar R', 2, 10], ['Harshavardhana S', 3, 5], ['Navyashree', 3, 14], ['Mayank', 3, 18], ['Preksha', 3, 21], ['Bhanukeerthy', 4, 21],
  ['Sourabh Shende', 4, 28], ['Golla Papaiah', 4, 28], ['Shreyas T V', 5, 1], ['Sendil', 6, 17], ['Archana K B', 7, 4], ['Nikita Yadav', 7, 23],
  ['Kadali Mahesh Babu', 8, 24], ['Supritha', 8, 27], ['Radhika', 9, 4], ['Nisarga', 9, 13], ['Megharaj T Shediyannanavar', 9, 13],
  ['Huma Shireen', 9, 25], ['Subhash Nadar', 9, 26], ['Sushma', 9, 29], ['Rachana', 10, 7], ['Hemchand', 10, 17], ['Prapti', 10, 29],
  ['Ram', 11, 1], ['Ashwini', 11, 2], ['Yashaswini', 11, 7], ['Girish M', 11, 17], ['Gowri P Gowda', 11, 23], ['Pooja DV', 11, 25],
  ['Bharath L', 12, 19], ['Nikitha HM', 12, 25],
].map(([fullName, month, day], i) => ({ id: i + 1, fullName: fullName as string, month: month as number, day: day as number }))
let dirSeq = 100

export function step6Handle(method: string, path: string, body: any, me: any, ctx: DemoCtx): unknown {
  const photo = (r: { id: number; role: string }) => (r.role === 'ADMIN' ? undefined : demoAvatar(r.id))
  if (path === '/api/org/tree') {
    return ctx.rows.filter((r) => r.status === 'ACTIVE' && r.role !== 'ADMIN').map((r) => ({
      id: r.id, fullName: r.fullName, designation: r.designation, role: r.role, managerId: r.managerId, teamName: ctx.teams.find((t) => t.id === r.teamId)?.name, photoUrl: photo(r),
    }))
  }
  if (path === '/api/birthdays' && method === 'GET') {
    const own = ctx.rows.filter((r) => r.status === 'ACTIVE' && mine.has(r.id)).map((r) => ({
      userId: r.id, fullName: r.fullName, designation: r.designation, teamName: ctx.teams.find((t) => t.id === r.teamId)?.name, photoUrl: photo(r), ...mine.get(r.id)!,
    }))
    const listed = directory.filter((e) => !ctx.rows.some((r) => r.status === 'ACTIVE' && r.fullName.toLowerCase() === e.fullName.toLowerCase() && mine.has(r.id)))
      .map((e) => ({ userId: -e.id, fullName: e.fullName, month: e.month, day: e.day }))
    return [...own, ...listed].sort((a, b) => a.month - b.month || a.day - b.day || a.fullName.localeCompare(b.fullName))
  }
  if (path === '/api/admin/birthdays') {
    if (me.role !== 'ADMIN') ctx.fail(403, 'You do not have permission to do that')
    if (method === 'GET') return [...directory].sort((a, b) => a.month - b.month || a.day - b.day || a.fullName.localeCompare(b.fullName))
    if (method === 'POST') {
      const name = String(body.fullName ?? '').trim()
      if (!name) ctx.fail(400, 'Name is required')
      if (body.month < 1 || body.month > 12) ctx.fail(400, 'Month must be 1 to 12')
      if (body.day < 1 || body.day > new Date(2024, body.month, 0).getDate()) ctx.fail(400, 'That day does not exist in this month')
      if (directory.some((e) => e.fullName.toLowerCase() === name.toLowerCase())) ctx.fail(409, 'This name is already in the list')
      const e = { id: dirSeq++, fullName: name, month: body.month, day: body.day }; directory.push(e); return e
    }
  }
  const dm = path.match(/^\/api\/admin\/birthdays\/(\d+)$/)
  if (dm && method === 'DELETE') {
    if (me.role !== 'ADMIN') ctx.fail(403, 'You do not have permission to do that')
    const i = directory.findIndex((e) => e.id === Number(dm[1])); if (i < 0) ctx.fail(404, 'Entry not found')
    directory.splice(i, 1); return {}
  }
  if (path === '/api/birthdays/me') {
    if (method === 'GET') return mine.get(me.id) ?? {}
    if (method === 'DELETE') { mine.delete(me.id); return {} }
    if (method === 'PUT') {
      const { month, day } = body
      if (month < 1 || month > 12) ctx.fail(400, 'Month must be 1 to 12')
      if (day < 1 || day > new Date(2024, month, 0).getDate()) ctx.fail(400, 'That day does not exist in this month')
      mine.set(me.id, { month, day }); return mine.get(me.id)
    }
  }
  return undefined
}
