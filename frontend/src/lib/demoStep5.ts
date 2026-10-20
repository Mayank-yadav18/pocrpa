// Demo-mode data for Reports (Step 5). Builds small, believable tables from the demo people. See demo.ts for how it is plugged in.
import type { DemoCtx } from '@/lib/demoStep3'

const INFO = [
  { type: 'attendance', title: 'Attendance and utilisation', description: 'Productive hours against expected hours for each person.', usesDates: true },
  { type: 'daily', title: 'Daily team report', description: 'One row per person per day: hours by activity, first start, last finish and work mode.', usesDates: true },
  { type: 'leave', title: 'Leave summary', description: 'Leave requests and approved days for the selected period.', usesDates: true },
  { type: 'skills', title: 'Skill matrix', description: "Everyone's skill levels side by side.", usesDates: false },
  { type: 'certifications', title: 'Certification status', description: 'All certifications with expiry status.', usesDates: false },
  { type: 'innovation', title: 'Innovation pipeline', description: 'All ideas with status and estimated savings.', usesDates: false },
  { type: 'events', title: 'Event participation', description: 'Responses for events in the selected period.', usesDates: true },
]

// small deterministic pseudo-random so the demo numbers do not jump around on every click
const rnd = (seed: number) => { const x = Math.sin(seed * 9301 + 49297) * 233280; return x - Math.floor(x) }

export function step5Handle(path: string, query: URLSearchParams, me: any, ctx: DemoCtx): unknown {
  if (!path.startsWith('/api/reports')) return undefined
  if (!['ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD'].includes(me.role)) ctx.fail(403, 'You do not have permission to do that')
  if (path === '/api/reports') return INFO
  const type = path.replace('/api/reports/', '')
  const info = INFO.find((i) => i.type === type)
  if (!info) ctx.fail(404, 'Unknown report')
  const from = query.get('from') ?? '', to = query.get('to') ?? ''
  const people = ctx.rows.filter((r) => ctx.visibleIds(me).includes(r.id) && r.status === 'ACTIVE' && r.role !== 'ADMIN')
  const period = `${from} to ${to}`
  const first = (n: string) => n.split(' ')[0]

  if (type === 'attendance') {
    const rows = people.map((p) => { const exp = 120, prod = Math.round((70 + rnd(p.id) * 45) * 10) / 10, work = prod + 6, meet = Math.round(rnd(p.id + 3) * 14 * 10) / 10; return { p, exp, prod, work, meet, util: Math.round((prod / exp) * 1000) / 10 } })
    const prod = rows.reduce((t, r) => t + r.prod, 0), exp = rows.reduce((t, r) => t + r.exp, 0)
    return { type, title: info!.title, subtitle: period,
      kpis: [{ label: 'Team utilisation', value: `${exp ? Math.round((prod / exp) * 1000) / 10 : 0}%` }, { label: 'Productive hours', value: String(Math.round(prod)) }, { label: 'Expected hours', value: String(exp) }, { label: 'People', value: String(rows.length) }],
      chart: { title: 'Utilisation by person (%)', labels: rows.map((r) => first(r.p.fullName)), values: rows.map((r) => r.util) },
      columns: ['Person', 'Designation', 'Work (h)', 'Meetings (h)', 'Training (h)', 'Breaks (h)', 'Productive (h)', 'Expected (h)', 'Utilisation'],
      rows: rows.map((r) => [r.p.fullName, r.p.designation ?? '', String(r.work), String(r.meet), '4', '8', String(r.prod), String(r.exp), `${r.util}%`]) }
  }
  if (type === 'daily') {
    const rows = people.map((p, i) => { const w = Math.round((4 + rnd(p.id) * 4) * 10) / 10, m = Math.round(rnd(p.id + 2) * 2 * 10) / 10; return [from, p.fullName, String(w), String(m), i % 2 ? '1' : '0', '1', String(Math.round((w + m + (i % 2)) * 10) / 10), '09:30', '18:15', i % 3 === 0 ? 'Home' : 'Office'] })
    return { type, title: info!.title, subtitle: period,
      kpis: [{ label: 'People logged', value: String(rows.length) }, { label: 'Productive hours', value: String(Math.round(rows.reduce((t, r) => t + Number(r[6]), 0) * 10) / 10) }, { label: 'Rows', value: String(rows.length) }],
      columns: ['Date', 'Person', 'Work (h)', 'Meetings (h)', 'Training (h)', 'Breaks (h)', 'Productive (h)', 'First start', 'Last finish', 'Work mode'], rows }
  }
  if (type === 'leave') {
    const kinds = ['Annual', 'Sick', 'Casual']
    const rows = people.slice(0, 6).map((p, i) => [p.fullName, kinds[i % 3], from, from, String(1 + (i % 3)), i % 4 === 0 ? 'Requested' : 'Approved', i % 4 === 0 ? '' : 'Manoj Manager'])
    const approved = rows.filter((r) => r[5] === 'Approved')
    return { type, title: info!.title, subtitle: period,
      kpis: [{ label: 'Requests', value: String(rows.length) }, { label: 'Approved days', value: String(approved.reduce((t, r) => t + Number(r[4]), 0)) }, { label: 'Pending', value: String(rows.length - approved.length) }],
      chart: { title: 'Approved leave days by person', labels: approved.map((r) => first(r[0])), values: approved.map((r) => Number(r[4])) },
      columns: ['Person', 'Type', 'From', 'To', 'Days', 'Status', 'Reviewed by'], rows }
  }
  if (type === 'skills') {
    const skills = ['UiPath', 'Python', 'SQL', 'Power BI', 'Document Understanding']
    const rows = people.map((p) => { const lv = skills.map((_, k) => Math.floor(rnd(p.id * 7 + k) * 5)); const rated = lv.filter((x) => x > 0); const score = rated.length ? Math.round((rated.reduce((a, b) => a + b, 0) / rated.length / 4) * 100) : 0; return [p.fullName, ...lv.map((x) => (x ? String(x) : '')), `${score}%`] })
    const scores = rows.map((r) => Number(String(r[r.length - 1]).replace('%', '')))
    return { type, title: info!.title, subtitle: 'Levels: 1 Beginner, 2 Intermediate, 3 Advanced, 4 Expert. Blank = not rated.',
      kpis: [{ label: 'People', value: String(rows.length) }, { label: 'Average score', value: `${scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0}%` }, { label: 'Biggest gap', value: 'Document Understanding (3 below target)' }],
      chart: { title: 'Overall skill score (%)', labels: rows.map((r) => first(String(r[0]))), values: scores },
      columns: ['Person', ...skills, 'Score'], rows }
  }
  if (type === 'certifications') {
    const certs = [['UiPath RPA Developer Advanced', 'UiPath', 'Active'], ['PL-300 Power BI Analyst', 'Microsoft', 'Expiring soon'], ['AZ-900 Azure Fundamentals', 'Microsoft', 'No expiry'], ['Python Institute PCAP', 'Python Institute', 'Expired']]
    const rows = people.slice(0, 8).map((p, i) => { const c = certs[i % 4]; return [p.fullName, c[0], c[1], 'Automation', '12 Jan 2025', c[2] === 'No expiry' ? '' : '12 Jan 2027', c[2]] })
    const n = (s: string) => rows.filter((r) => r[6] === s).length
    return { type, title: info!.title, subtitle: 'All certifications in your reporting line.',
      kpis: [{ label: 'Total', value: String(rows.length) }, { label: 'Expiring soon', value: String(n('Expiring soon')) }, { label: 'Expired', value: String(n('Expired')) }],
      chart: { title: 'Certifications by status', labels: ['Active', 'Expiring soon', 'Expired', 'No expiry'], values: ['Active', 'Expiring soon', 'Expired', 'No expiry'].map(n) },
      columns: ['Person', 'Certification', 'Provider', 'Skill category', 'Completed', 'Expires', 'Status'], rows }
  }
  if (type === 'innovation') {
    const rows = [['Auto-triage of claim emails', 'Isha Analyst', 'UiPath + AI', 'Implemented', 'Rs 480000', '28 Jul 2026'], ['Power BI dashboard for bot run health', 'Ishaan Dev', 'Power BI, SQL', 'Approved', 'Rs 150000', '06 Sep 2026'], ['Reusable logging library', 'Leena Lead', 'UiPath', 'Under review', 'Rs 90000', '28 Sep 2026'], ['Self-service credential rotation', 'Isha Analyst', 'Python', 'Submitted', 'Rs 60000', '05 Oct 2026']]
    return { type, title: info!.title, subtitle: 'All ideas in the innovation bank.',
      kpis: [{ label: 'Ideas', value: '4' }, { label: 'Approved savings / yr', value: 'Rs 150000' }, { label: 'Implemented savings / yr', value: 'Rs 480000' }],
      chart: { title: 'Ideas by status', labels: ['Implemented', 'Approved', 'Under review', 'Submitted'], values: [1, 1, 1, 1] },
      columns: ['Idea', 'Submitted by', 'Technology', 'Status', 'Estimated savings / yr', 'Submitted on'], rows }
  }
  const ev = [['Friday Fun: Board games', 'Friday fun', 'Cafeteria', 12, 4, 2], ['Tech talk: Document Understanding', 'Technical session', 'Meeting room 2 / Teams', 18, 3, 1], ['Lunch & Learn: Python', 'Learning', 'Training room', 14, 6, 2], ['Inter-team cricket', 'Sports', 'Sports ground', 22, 2, 3]]
  return { type, title: info!.title, subtitle: period,
    kpis: [{ label: 'Events', value: String(ev.length) }, { label: "Total 'going' answers", value: String(ev.reduce((t, e) => t + (e[3] as number), 0)) }],
    chart: { title: 'Going per event', labels: ev.map((e) => String(e[0]).slice(0, 16)), values: ev.map((e) => e[3] as number) },
    columns: ['Event', 'Category', 'When', 'Location', 'Going', 'Maybe', 'Not going'], rows: ev.map((e) => [e[0], e[1], from, e[2], String(e[3]), String(e[4]), String(e[5])]) }
}
