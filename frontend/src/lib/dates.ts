// Small date helpers. Dates travel to/from the backend as "YYYY-MM-DD" text and are
// always built from LOCAL time so a date never shifts by a day because of the time zone.

export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const parseISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const todayISO = () => iso(new Date())
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const startOfWeek = (d: Date) => addDays(d, -((d.getDay() + 6) % 7)) // Monday
export const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1)
export const endOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0)
export const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6

export const fmtDay = (s: string) => parseISO(s).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
export const fmtLong = (s: string) => parseISO(s).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const fmtMonth = (d: Date) => d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
export const fmtRange = (a: string, b: string) => (a === b ? fmtDay(a) : `${fmtDay(a)} – ${fmtDay(b)}`)

/** "09:30:00" -> "09:30" */
export const hhmm = (t: string) => t.slice(0, 5)
export const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
export const fmtHours = (h: number) => `${Number.isInteger(h) ? h : h.toFixed(1)}h`
