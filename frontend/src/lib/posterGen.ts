// Builds an event poster picture in the browser (no server, no internet, nothing leaves the office).
// Used by the "Generate poster" button in the event form; the result is uploaded like any other picture.

export interface PosterInput {
  title: string
  kicker: string        // e.g. "Friday Fun"
  date: string          // yyyy-mm-dd
  start: string         // HH:mm
  end: string           // HH:mm
  location: string
  description: string
  theme: number         // index into POSTER_THEMES
}

export const POSTER_THEMES: { name: string; c1: string; c2: string; hi: string }[] = [
  { name: 'Indigo', c1: '#1b1464', c2: '#2438d6', hi: '#f472b6' },
  { name: 'Teal', c1: '#064e3b', c2: '#0d9488', hi: '#fde047' },
  { name: 'Sunset', c1: '#7c2d12', c2: '#ea580c', hi: '#fef08a' },
  { name: 'Violet', c1: '#4c1d95', c2: '#a21caf', hi: '#67e8f9' },
  { name: 'Ocean', c1: '#0f172a', c2: '#0369a1', hi: '#34d399' },
]

/** Sensible starting colour for each event category. */
export const CATEGORY_THEME: Record<string, number> = {
  FRIDAY_FUN: 3, TECHNICAL_SESSION: 4, LEARNING: 0, SPORTS: 1, CULTURAL: 2, TEAM_OUTING: 1,
}

const W = 480, H = 640, SCALE = 2
const FONT = '"Segoe UI", Arial, sans-serif'

function hash(s: string): number { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h }

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const out: string[] = []; let line = ''
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxW && line) { out.push(line); line = w } else line = test
  }
  if (line) out.push(line)
  if (out.length > maxLines) {
    const cut = out.slice(0, maxLines)
    cut[maxLines - 1] = cut[maxLines - 1].replace(/\s*\S{0,3}$/, '') + '…'
    return cut
  }
  return out
}

function when(date: string, start: string, end: string): { day: string; time: string } {
  const d = new Date(`${date}T${start}`)
  const t = (hm: string) => new Date(`${date}T${hm}`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()
  return {
    day: isNaN(d.getTime()) ? date : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
    time: `${t(start)} – ${t(end)}`,
  }
}

/** First sentence(s) of the description, kept short enough to read on a poster. */
function tagline(desc: string): string {
  const clean = desc.replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  const first = clean.match(/^.{20,}?[.!?](\s|$)/)?.[0].trim() ?? clean
  return first.length > 120 ? first.slice(0, 117).trimEnd() + '…' : first
}

export function renderPoster(p: PosterInput): Promise<Blob> {
  const theme = POSTER_THEMES[p.theme % POSTER_THEMES.length]
  const canvas = document.createElement('canvas')
  canvas.width = W * SCALE; canvas.height = H * SCALE
  const ctx = canvas.getContext('2d')!
  ctx.scale(SCALE, SCALE)

  // background
  const g = ctx.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, theme.c1); g.addColorStop(1, theme.c2)
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)

  // decorative shapes
  const circle = (x: number, y: number, r: number, color: string, a: number) => { ctx.globalAlpha = a; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1 }
  circle(430, 80, 150, theme.hi, 0.26)
  circle(30, 610, 190, '#ffffff', 0.1)
  circle(370, 540, 70, theme.hi, 0.45)
  // confetti, placed from the title so every event looks a little different
  let seed = hash(p.title || 'event')
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
  for (let i = 0; i < 26; i++) circle(rnd() * W, rnd() * 230, 2 + rnd() * 4, i % 3 ? '#ffffff' : theme.hi, 0.35 + rnd() * 0.4)

  const left = 40, maxW = W - left * 2

  // kicker
  ctx.fillStyle = theme.hi; ctx.fillRect(left, 60, 120, 8)
  ctx.font = `700 20px ${FONT}`; ctx.textBaseline = 'alphabetic'
  ctx.letterSpacing = '4px'
  ctx.fillText((p.kicker || 'Team event').toUpperCase(), left, 112)
  ctx.letterSpacing = '0px'

  // title, auto-sized to fit 4 lines
  const title = (p.title || 'Your event title').toUpperCase()
  let fs = 60, lines: string[] = []
  for (; fs >= 30; fs -= 2) {
    ctx.font = `800 ${fs}px ${FONT}`
    lines = wrapLines(ctx, title, maxW, 5)
    if (lines.length <= 4 && !lines.some((l) => l.endsWith('…'))) break
  }
  ctx.font = `800 ${fs}px ${FONT}`
  lines = wrapLines(ctx, title, maxW, 4)
  ctx.fillStyle = '#ffffff'
  let y = 175 + fs * 0.35
  lines.forEach((l) => { y += fs * 1.08; ctx.fillText(l, left, y) })

  // date pill
  const { day, time } = when(p.date, p.start, p.end)
  y += 26
  ctx.font = `700 20px ${FONT}`
  const pill = `${day}  |  ${time}`
  const pw = Math.min(maxW, ctx.measureText(pill).width + 40)
  ctx.fillStyle = theme.hi
  ctx.beginPath(); ctx.roundRect(left, y, pw, 44, 22); ctx.fill()
  ctx.fillStyle = '#111827'; ctx.fillText(pill, left + 20, y + 29)
  y += 44

  // location
  if (p.location.trim()) {
    ctx.font = `600 18px ${FONT}`; ctx.fillStyle = '#ffffff'
    const loc = wrapLines(ctx, p.location.trim(), maxW - 24, 1)[0]
    y += 34
    ctx.globalAlpha = 0.95; ctx.fillText('@  ' + loc, left, y); ctx.globalAlpha = 1
  }

  // tagline from the description
  const tag = tagline(p.description)
  if (tag) {
    ctx.font = `500 17px ${FONT}`; ctx.fillStyle = '#ffffff'
    ctx.globalAlpha = 0.88
    y += 34
    wrapLines(ctx, tag, maxW, 3).forEach((l, i) => ctx.fillText(l, left, y + i * 24))
    ctx.globalAlpha = 1
  }

  // footer
  ctx.font = `400 16px ${FONT}`; ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.8
  ctx.fillText('POCRPA  |  Automation Team', left, H - 30); ctx.globalAlpha = 1

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not draw the poster'))), 'image/png'))
}
