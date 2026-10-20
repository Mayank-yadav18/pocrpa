// Demo-mode data for Innovation bank, Events and Notifications (Step 4). See demo.ts for how it is plugged in.
import { addDays } from '@/lib/dates'
import type { DemoCtx } from '@/lib/demoStep3'
import { demoPoster } from '@/lib/demoArt'

let seq = 9000
const now = () => new Date().toISOString()
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString()

// ------------- ideas -------------
type St = 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'IMPLEMENTED' | 'REJECTED'
interface IdeaRec { id: number; title: string; problem: string; solution: string; benefits?: string; estimatedSavings: number; technology?: string; status: St; submittedBy: number; createdAt: string; updatedAt: string; attachments: { id: number; fileName: string }[]; history: { fromStatus?: string; toStatus: string; changedBy?: number; comment?: string; changedAt: string }[] }
const FLOW: Record<St, St[]> = { SUBMITTED: ['UNDER_REVIEW', 'REJECTED'], UNDER_REVIEW: ['APPROVED', 'REJECTED'], APPROVED: ['IMPLEMENTED', 'REJECTED'], IMPLEMENTED: [], REJECTED: ['UNDER_REVIEW'] }
const ideas: IdeaRec[] = [
  { id: seq++, title: 'Auto-triage of claim emails', problem: 'Analysts spend about 2 hours a day sorting claim emails into queues by hand.', solution: 'A bot reads the mailbox, classifies each email with a small AI model and drops it into the right Orchestrator queue.', benefits: 'Saves roughly 40 hours a month and removes mis-routing.', estimatedSavings: 480000, technology: 'UiPath + AI', status: 'IMPLEMENTED', submittedBy: 5, createdAt: daysAgo(70), updatedAt: daysAgo(10), attachments: [], history: [
    { toStatus: 'SUBMITTED', changedBy: 5, changedAt: daysAgo(70) }, { fromStatus: 'SUBMITTED', toStatus: 'UNDER_REVIEW', changedBy: 3, changedAt: daysAgo(60) }, { fromStatus: 'UNDER_REVIEW', toStatus: 'APPROVED', changedBy: 3, comment: 'Great fit for Q4.', changedAt: daysAgo(45) }, { fromStatus: 'APPROVED', toStatus: 'IMPLEMENTED', changedBy: 3, changedAt: daysAgo(10) }] },
  { id: seq++, title: 'Power BI dashboard for bot run health', problem: 'Bot failures are found only when users complain.', solution: 'Publish a Power BI dashboard on top of Orchestrator logs with alerts for failed runs.', estimatedSavings: 150000, technology: 'Power BI, SQL', status: 'APPROVED', submittedBy: 6, createdAt: daysAgo(30), updatedAt: daysAgo(5), attachments: [], history: [
    { toStatus: 'SUBMITTED', changedBy: 6, changedAt: daysAgo(30) }, { fromStatus: 'SUBMITTED', toStatus: 'UNDER_REVIEW', changedBy: 3, changedAt: daysAgo(20) }, { fromStatus: 'UNDER_REVIEW', toStatus: 'APPROVED', changedBy: 3, changedAt: daysAgo(5) }] },
  { id: seq++, title: 'Reusable logging library', problem: 'Every project writes its own logging activities, with inconsistent formats.', solution: 'Package one tested logging component and share it through the internal feed.', estimatedSavings: 90000, technology: 'UiPath', status: 'UNDER_REVIEW', submittedBy: 4, createdAt: daysAgo(8), updatedAt: daysAgo(2), attachments: [], history: [
    { toStatus: 'SUBMITTED', changedBy: 4, changedAt: daysAgo(8) }, { fromStatus: 'SUBMITTED', toStatus: 'UNDER_REVIEW', changedBy: 3, changedAt: daysAgo(2) }] },
  { id: seq++, title: 'Self-service credential rotation', problem: 'Robot passwords are rotated manually every 90 days and often late.', solution: 'A scheduled bot rotates passwords in the vault and updates Orchestrator assets.', estimatedSavings: 60000, technology: 'Python', status: 'SUBMITTED', submittedBy: 5, createdAt: daysAgo(1), updatedAt: daysAgo(1), attachments: [], history: [{ toStatus: 'SUBMITTED', changedBy: 5, changedAt: daysAgo(1) }] },
]

const mkIdea = (title: string, problem: string, solution: string, estimatedSavings: number, technology: string, status: St, submittedBy: number, ago: number, comment?: string) => {
  const path: St[] = status === 'REJECTED' ? ['SUBMITTED', 'UNDER_REVIEW', 'REJECTED'] : (['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'IMPLEMENTED'] as St[]).slice(0, (['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'IMPLEMENTED'] as St[]).indexOf(status) + 1)
  const history = path.map((st, k) => ({ fromStatus: k ? path[k - 1] : undefined, toStatus: st, changedBy: k ? 3 : submittedBy, comment: st === 'REJECTED' ? comment : undefined, changedAt: daysAgo(Math.max(0, ago - k * Math.ceil(ago / path.length))) }))
  ideas.push({ id: seq++, title, problem, solution, estimatedSavings, technology, status, submittedBy, createdAt: daysAgo(ago), updatedAt: history[history.length - 1].changedAt, attachments: [], history })
}
mkIdea('Invoice data extraction with Document Understanding', 'AP team keys invoice data by hand, 300 invoices a week.', 'Use Document Understanding with a validation station for exceptions only.', 720000, 'UiPath DU', 'IMPLEMENTED', 13, 95)
mkIdea('Bot health Teams alerts', 'Failures are noticed hours late.', 'Post failed-run alerts with a deep link to Orchestrator into a Teams channel.', 120000, 'Power Automate', 'IMPLEMENTED', 11, 60)
mkIdea('Reusable Excel utilities package', 'Every project re-implements the same Excel cleanups.', 'Publish a versioned library of tested Excel activities.', 200000, 'UiPath', 'APPROVED', 15, 25)
mkIdea('Copilot-assisted test case generation', 'Writing UAT cases takes about 3 days per release.', 'Generate first-draft test cases from process documents with an LLM and review them.', 260000, 'GPT, Python', 'UNDER_REVIEW', 14, 6)
mkIdea('Auto-reconciliation of daily claims files', 'Two analysts reconcile claim files manually each morning.', 'Python job compares files, flags mismatches and posts a summary.', 540000, 'Python, SQL', 'UNDER_REVIEW', 19, 4)
mkIdea('Central secrets vault for all bots', 'Credentials are scattered across projects.', 'Move every robot credential into one vault with rotation.', 310000, 'CyberArk', 'APPROVED', 17, 18)
mkIdea('Voice bot for HR queries', 'HR answers the same 20 questions daily.', 'Build a voice assistant for common HR queries.', 90000, 'Azure AI', 'REJECTED', 16, 30, 'Overlaps with the HR portal chatbot already planned. Please join that effort.')
mkIdea('Process mining for onboarding flow', 'We do not know where onboarding cases get stuck.', 'Run process mining on the case logs to find bottlenecks before automating.', 180000, 'Celonis', 'SUBMITTED', 12, 2)
mkIdea('Standard exception-handling template', 'Error handling varies a lot between developers.', 'One reviewed template covering retries, screenshots and notifications.', 150000, 'UiPath', 'SUBMITTED', 20, 1)

// ------------- events -------------
type Rs = 'GOING' | 'MAYBE' | 'NOT_GOING'
interface EventRec { id: number; title: string; category: string; description?: string; location?: string; startAt: string; endAt: string; remindMinutesBefore: number; createdBy?: number; posterUrl?: string; rsvps: Map<number, Rs> }
const at = (dayOffset: number, h: number, m = 0) => { const d = addDays(new Date(), dayOffset); d.setHours(h, m, 0, 0); return d.toISOString() }
const events: EventRec[] = [
  { id: seq++, title: 'Friday Fun: Board games', category: 'FRIDAY_FUN', description: 'Bring your favourite game. Snacks on us.', location: 'Cafeteria', startAt: at(((5 - new Date().getDay() + 7) % 7) || 7, 16), endAt: at(((5 - new Date().getDay() + 7) % 7) || 7, 17, 30), remindMinutesBefore: 60, createdBy: 3, rsvps: new Map([[5, 'GOING'], [6, 'MAYBE']]) },
  { id: seq++, title: 'Tech talk: Document Understanding in practice', category: 'TECHNICAL_SESSION', description: 'Lessons from the claims intake project.', location: 'Meeting room 2 / Teams', startAt: at(3, 15), endAt: at(3, 16), remindMinutesBefore: 30, createdBy: 4, rsvps: new Map([[5, 'GOING'], [6, 'GOING'], [7, 'GOING']]) },
  { id: seq++, title: 'Lunch & Learn: Python for automation', category: 'LEARNING', location: 'Training room', startAt: at(9, 13), endAt: at(9, 14), remindMinutesBefore: 60, createdBy: 3, rsvps: new Map() },
  { id: seq++, title: 'Inter-team cricket', category: 'SPORTS', location: 'Sports ground', startAt: at(16, 10), endAt: at(16, 13), remindMinutesBefore: 1440, createdBy: 2, rsvps: new Map([[4, 'GOING']]) },
  { id: seq++, title: 'Sprint demo day', category: 'TECHNICAL_SESSION', description: 'Teams show what they shipped this sprint.', location: 'Auditorium / Teams', startAt: at(5, 11), endAt: at(5, 12, 30), remindMinutesBefore: 30, createdBy: 3, rsvps: new Map() },
  { id: seq++, title: 'Team outing: Nandi Hills sunrise', category: 'TEAM_OUTING', location: 'Meet at office gate 5 AM', startAt: at(12, 5), endAt: at(12, 12), remindMinutesBefore: 1440, createdBy: 8, rsvps: new Map() },
  { id: seq++, title: 'Hackathon kick-off', category: 'LEARNING', description: 'Build something useful in 24 hours.', location: 'Training room', startAt: at(19, 10), endAt: at(19, 11), remindMinutesBefore: 60, createdBy: 4, rsvps: new Map() },
  { id: seq++, title: 'Diwali celebration', category: 'CULTURAL', location: 'Main hall', startAt: at(24, 17), endAt: at(24, 20), remindMinutesBefore: 1440, createdBy: 1, rsvps: new Map() },
]

// everyone answers a few events so the attendee lists look alive
events.forEach((e, k) => { for (let u = 3; u <= 20; u++) { const r = Math.abs(Math.sin(u * 7.3 + k * 3.1)); if (r > 0.75) continue; e.rsvps.set(u, r < 0.4 ? 'GOING' : r < 0.55 ? 'MAYBE' : 'NOT_GOING') } })

// a few events come with generated posters
;([['Tech talk', 'Tech talk', 'Technical session', 0], ['Friday Fun', 'Friday Fun', 'Friday fun', 3], ['Team outing', 'Team outing', 'Team outing', 1], ['Hackathon', 'Hackathon', 'Learning', 4], ['Diwali', 'Diwali', 'Celebration', 2]] as [string, string, string, 0 | 1 | 2 | 3 | 4][]).forEach(([find, , kicker, theme]) => {
  const e = events.find((x) => x.title.includes(find))
  if (e) e.posterUrl = demoPoster(e.title.replace(/^[^:]*:\s*/, ''), kicker, new Date(e.startAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ' | ' + new Date(e.startAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }), theme)
})

// ------------- notifications -------------
interface Note { id: number; userId: number; title: string; message?: string; link?: string; read: boolean; createdAt: string }
const notes: Note[] = [
  { id: seq++, userId: 5, title: 'Your idea is now implemented', message: 'Auto-triage of claim emails', link: '/innovation', read: false, createdAt: daysAgo(10) },
  { id: seq++, userId: 5, title: 'New event: Tech talk: Document Understanding in practice', message: 'Open the Events page to respond.', link: '/events', read: false, createdAt: daysAgo(1) },
  { id: seq++, userId: 3, title: 'Leave request from Isha Analyst', message: 'Please review.', link: '/leave?tab=approvals', read: false, createdAt: daysAgo(1) },
  { id: seq++, userId: 3, title: 'New idea: Self-service credential rotation', message: 'Submitted by Ishaan Developer', link: '/innovation', read: false, createdAt: daysAgo(1) },
]
const tell = (userId: number, title: string, message?: string, link?: string) => notes.unshift({ id: seq++, userId, title, message, link, read: false, createdAt: now() })

const view = (i: IdeaRec, ctx: DemoCtx, detail: boolean) => ({
  ...i, submittedByName: ctx.rows.find((r) => r.id === i.submittedBy)?.fullName ?? '',
  history: detail ? i.history.map((h) => ({ ...h, changedByName: ctx.rows.find((r) => r.id === h.changedBy)?.fullName })) : undefined,
})
const evView = (e: EventRec, me: { id: number }, ctx: DemoCtx) => ({
  id: e.id, title: e.title, category: e.category, description: e.description, location: e.location, startAt: e.startAt, endAt: e.endAt, remindMinutesBefore: e.remindMinutesBefore,
  createdBy: e.createdBy, createdByName: ctx.rows.find((r) => r.id === e.createdBy)?.fullName,
  posterUrl: e.posterUrl,
  going: [...e.rsvps.values()].filter((v) => v === 'GOING').length, maybe: [...e.rsvps.values()].filter((v) => v === 'MAYBE').length, myResponse: e.rsvps.get(me.id),
})

export function step4Handle(method: string, path: string, query: URLSearchParams, body: any, me: any, ctx: DemoCtx): unknown {
  const { fail } = ctx
  const leader = ['ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD'].includes(me.role)
  const reviewer = ['ADMIN', 'DIRECTOR', 'MANAGER'].includes(me.role)

  // ----- notifications -----
  if (path === '/api/notifications' && method === 'GET') return notes.filter((n) => n.userId === me.id).slice(0, 30)
  if (path === '/api/notifications/unread-count') return { count: notes.filter((n) => n.userId === me.id && !n.read).length }
  if (path === '/api/notifications/read-all') { notes.filter((n) => n.userId === me.id).forEach((n) => { n.read = true }); return {} }
  let m = path.match(/^\/api\/notifications\/(\d+)\/read$/)
  if (m) { const n = notes.find((x) => x.id === Number(m![1]) && x.userId === me.id); if (n) n.read = true; return {} }

  // ----- ideas -----
  if (path === '/api/ideas/stats') {
    const by = (['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'IMPLEMENTED', 'REJECTED'] as St[]).map((s) => ({ status: s, count: ideas.filter((i) => i.status === s).length })).filter((x) => x.count)
    const sum = (s: St) => ideas.filter((i) => i.status === s).reduce((t, i) => t + i.estimatedSavings, 0)
    return { byStatus: by, savingsApproved: sum('APPROVED'), savingsImplemented: sum('IMPLEMENTED'), total: ideas.length }
  }
  if (path === '/api/ideas' && method === 'GET') {
    const st = query.get('status'), mine = query.get('mine') === 'true'
    return ideas.filter((i) => (!st || i.status === st) && (!mine || i.submittedBy === me.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((i) => view(i, ctx, false))
  }
  if (path === '/api/ideas' && method === 'POST') {
    const i: IdeaRec = { id: seq++, title: body.title, problem: body.problem, solution: body.solution, benefits: body.benefits || undefined, estimatedSavings: body.estimatedSavings ?? 0, technology: body.technology || undefined, status: 'SUBMITTED', submittedBy: me.id, createdAt: now(), updatedAt: now(), attachments: [], history: [{ toStatus: 'SUBMITTED', changedBy: me.id, changedAt: now() }] }
    ideas.unshift(i)
    ctx.rows.filter((r) => ['ADMIN', 'DIRECTOR', 'MANAGER'].includes(r.role) && r.id !== me.id).forEach((r) => tell(r.id, `New idea: ${i.title}`, `Submitted by ${me.fullName}`, '/innovation'))
    return view(i, ctx, true)
  }
  m = path.match(/^\/api\/ideas\/(\d+)(\/status|\/attachments)?$/)
  if (m) {
    const i = ideas.find((x) => x.id === Number(m![1])) ?? fail(404, 'Idea not found')
    if (!m[2] && method === 'GET') return view(i!, ctx, true)
    if (!m[2] && method === 'PUT') {
      if (i!.submittedBy !== me.id) fail(403, 'Only the author can edit an idea')
      if (i!.status !== 'SUBMITTED') fail(409, 'An idea can only be edited before review starts')
      Object.assign(i!, { title: body.title, problem: body.problem, solution: body.solution, benefits: body.benefits || undefined, estimatedSavings: body.estimatedSavings, technology: body.technology || undefined, updatedAt: now() })
      return view(i!, ctx, true)
    }
    if (!m[2] && method === 'DELETE') {
      if (me.role !== 'ADMIN' && !(i!.submittedBy === me.id && i!.status === 'SUBMITTED')) fail(403, 'Only the author (before review) or an admin can delete an idea')
      ideas.splice(ideas.indexOf(i!), 1); return {}
    }
    if (m[2] === '/attachments') { const f = (body as FormData).get('file'); if (f instanceof File) i!.attachments.push({ id: seq++, fileName: f.name }); return view(i!, ctx, true) }
    if (m[2] === '/status') {
      if (!reviewer) fail(403, 'You do not have permission to do that')
      const to = body.status as St
      if (!FLOW[i!.status].includes(to)) fail(409, `An idea cannot move from ${i!.status} to ${to}`)
      if (to === 'REJECTED' && !String(body.comment ?? '').trim()) fail(400, 'Please give a reason when rejecting an idea')
      if (i!.submittedBy === me.id && me.role !== 'ADMIN') fail(403, 'You cannot review your own idea')
      i!.history.push({ fromStatus: i!.status, toStatus: to, changedBy: me.id, comment: body.comment || undefined, changedAt: now() })
      i!.status = to; i!.updatedAt = now()
      tell(i!.submittedBy, `Your idea is now ${to.replace('_', ' ').toLowerCase()}`, i!.title, '/innovation')
      return view(i!, ctx, true)
    }
  }

  // ----- events -----
  if (path === '/api/events' && method === 'GET') {
    const from = query.get('from')!, to = query.get('to')!
    return events.filter((e) => e.startAt < to && e.endAt >= from).sort((a, b) => a.startAt.localeCompare(b.startAt)).map((e) => evView(e, me, ctx))
  }
  if (path === '/api/events/upcoming') {
    return events.filter((e) => e.endAt >= now()).sort((a, b) => a.startAt.localeCompare(b.startAt)).slice(0, Number(query.get('limit') ?? 5)).map((e) => evView(e, me, ctx))
  }
  if (path === '/api/events' && method === 'POST') {
    if (!leader) fail(403, 'You do not have permission to do that')
    if (body.endAt < body.startAt) fail(400, 'The event cannot end before it starts')
    const e: EventRec = { id: seq++, title: body.title, category: body.category, description: body.description || undefined, location: body.location || undefined, startAt: body.startAt, endAt: body.endAt, remindMinutesBefore: body.remindMinutesBefore, createdBy: me.id, rsvps: new Map() }
    events.push(e)
    ctx.rows.filter((r) => r.id !== me.id && r.status === 'ACTIVE').forEach((r) => tell(r.id, `New event: ${e.title}`, 'Open the Events page to respond.', '/events'))
    return evView(e, me, ctx)
  }
  m = path.match(/^\/api\/events\/(\d+)\/poster$/)
  if (m) {
    const e = events.find((x) => x.id === Number(m![1])) ?? fail(404, 'Event not found')
    if (!leader) fail(403, 'You do not have permission to do that')
    if (me.role !== 'ADMIN' && e!.createdBy !== me.id) fail(403, 'Only the organiser or an admin can change this event')
    if (method === 'POST') {
      const f = body instanceof FormData ? body.get('file') : null
      if (!(f instanceof File)) fail(400, 'Please choose a picture')
      if (!['image/jpeg', 'image/png', 'image/webp'].includes((f as File).type)) fail(400, 'Only JPG, PNG or WebP pictures are allowed')
      e!.posterUrl = URL.createObjectURL(f as File)
    } else e!.posterUrl = undefined
    return evView(e!, me, ctx)
  }
  m = path.match(/^\/api\/events\/(\d+)(\/rsvp|\/attendees)?$/)
  if (m) {
    const e = events.find((x) => x.id === Number(m![1])) ?? fail(404, 'Event not found')
    if (m[2] === '/rsvp') { e!.rsvps.set(me.id, body.response); return evView(e!, me, ctx) }
    if (m[2] === '/attendees') {
      if (!leader) fail(403, 'You do not have permission to do that')
      return [...e!.rsvps.entries()].map(([userId, response]) => ({ userId, fullName: ctx.rows.find((r) => r.id === userId)?.fullName ?? '', response }))
    }
    if (!leader) fail(403, 'You do not have permission to do that')
    if (me.role !== 'ADMIN' && e!.createdBy !== me.id) fail(403, 'Only the organiser or an admin can change this event')
    if (method === 'PUT') { Object.assign(e!, { title: body.title, category: body.category, description: body.description || undefined, location: body.location || undefined, startAt: body.startAt, endAt: body.endAt, remindMinutesBefore: body.remindMinutesBefore }); return evView(e!, me, ctx) }
    if (method === 'DELETE') { events.splice(events.indexOf(e!), 1); return {} }
  }
  return undefined
}
