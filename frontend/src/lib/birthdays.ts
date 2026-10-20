import type { Birthday } from '@/types'

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** Days from `from` until this person's next birthday (0 = today). 29 Feb is celebrated on 28 Feb in non-leap years. */
export function daysUntil(b: Pick<Birthday, 'month' | 'day'>, from = new Date()): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  const at = (y: number) => {
    const leap = new Date(y, 1, 29).getMonth() === 1
    return new Date(y, b.month - 1, b.month === 2 && b.day === 29 && !leap ? 28 : b.day)
  }
  let d = at(start.getFullYear())
  if (d < start) d = at(start.getFullYear() + 1)
  return Math.round((d.getTime() - start.getTime()) / 86400000)
}

export const birthdayLabel = (b: Pick<Birthday, 'month' | 'day'>) => `${b.day} ${MONTH_NAMES[b.month - 1].slice(0, 3)}`
export const whenText = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `in ${n} days`)
