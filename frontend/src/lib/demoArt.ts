// Demo-mode artwork: little illustrated "photos" for people and generated posters for events. Real portals use uploaded pictures.
const enc = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`

const SKIN = ['#f1c9a5', '#e0ac82', '#c68a5f', '#a86b43', '#8d5532', '#f5d5b8']
const HAIR = ['#1f1a17', '#2b2118', '#4a3322', '#0f0f12', '#5a3b22', '#7a4a2a']
const BG: [string, string][] = [['#6366f1', '#38bdf8'], ['#14b8a6', '#22d3ee'], ['#f59e0b', '#f472b6'], ['#8b5cf6', '#ec4899'], ['#10b981', '#84cc16'], ['#0ea5e9', '#6366f1'], ['#f97316', '#facc15'], ['#ef4444', '#f97316']]

export function demoAvatar(id: number): string {
  const [a, b] = BG[id % BG.length]
  const skin = SKIN[(id * 3) % SKIN.length], hair = HAIR[(id * 5) % HAIR.length]
  const long = id % 3 === 0 // some longer hair for variety
  const shirt = ['#1e3a8a', '#0f766e', '#7c2d12', '#4c1d95', '#334155', '#9d174d'][id % 6]
  return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/>${long ? `<path d="M26 52c-2-26 12-34 24-34s26 8 24 34c0 12 3 20 3 28H23c0-8 3-16 3-28z" fill="${hair}"/>` : ''}<path d="M18 100c0-20 14-30 32-30s32 10 32 30z" fill="${shirt}"/><rect x="43" y="58" width="14" height="16" rx="6" fill="${skin}"/><ellipse cx="50" cy="42" rx="17" ry="20" fill="${skin}"/><path d="M33 40c-1-14 8-22 17-22s18 8 17 22c-4-7-10-10-17-10s-13 3-17 10z" fill="${hair}"/><circle cx="43.5" cy="44" r="1.8" fill="#2a2a2a"/><circle cx="56.5" cy="44" r="1.8" fill="#2a2a2a"/><path d="M44 52q6 5 12 0" stroke="#7a3b2e" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`)
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
function wrap(text: string, max: number): string[] {
  const out: string[] = []; let line = ''
  text.split(' ').forEach((w) => { if ((line + ' ' + w).trim().length > max) { out.push(line); line = w } else line = (line + ' ' + w).trim() })
  if (line) out.push(line)
  return out.slice(0, 4)
}

export function demoPoster(title: string, kicker: string, when: string, theme: 0 | 1 | 2 | 3 | 4): string {
  const T: [string, string, string][] = [['#1b1464', '#2438d6', '#f472b6'], ['#064e3b', '#0d9488', '#fde047'], ['#7c2d12', '#ea580c', '#fef08a'], ['#4c1d95', '#a21caf', '#67e8f9'], ['#0f172a', '#0369a1', '#34d399']]
  const [c1, c2, hi] = T[theme]
  const lines = wrap(title.toUpperCase(), 14)
  const fs = Math.min(52, Math.floor(400 / (Math.max(...lines.map((l) => l.length)) * 0.64)))
  const t = lines.map((l, i) => `<text x="40" y="${300 + i * 62}" font-family="Segoe UI,Arial,sans-serif" font-weight="800" font-size="${fs}" fill="#fff">${esc(l)}</text>`).join('')
  return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 640"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="480" height="640" fill="url(#g)"/><circle cx="420" cy="90" r="150" fill="${hi}" opacity=".28"/><circle cx="40" cy="600" r="190" fill="#fff" opacity=".10"/><circle cx="360" cy="520" r="70" fill="${hi}" opacity=".5"/><rect x="40" y="70" width="120" height="8" rx="4" fill="${hi}"/><text x="40" y="130" font-family="Segoe UI,Arial,sans-serif" font-weight="700" font-size="22" letter-spacing="4" fill="${hi}">${esc(kicker.toUpperCase())}</text>${t}<rect x="40" y="${300 + lines.length * 62 + 10}" width="${Math.min(380, when.length * 15 + 40)}" height="44" rx="22" fill="${hi}"/><text x="60" y="${300 + lines.length * 62 + 39}" font-family="Segoe UI,Arial,sans-serif" font-weight="700" font-size="20" fill="#111">${esc(when)}</text><text x="40" y="610" font-family="Segoe UI,Arial,sans-serif" font-size="18" fill="#fff" opacity=".8">POCRPA  |  Automation Team</text></svg>`)
}
