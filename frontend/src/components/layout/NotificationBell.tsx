import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { AppNotification } from '@/types'

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  if (m < 1440) return `${Math.round(m / 60)} h ago`
  return `${Math.round(m / 1440)} d ago`
}

/** The bell in the top bar. Checks for new notifications every 30 seconds. */
export default function NotificationBell() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [count, setCount] = useState(0)
  const [items, setItems] = useState<AppNotification[]>([])
  const ref = useRef<HTMLDivElement>(null)

  const refreshCount = useCallback(() => api.get<{ count: number }>('/api/notifications/unread-count').then((r) => setCount(r.count)).catch(() => undefined), [])
  const refreshList = useCallback(() => api.get<AppNotification[]>('/api/notifications').then(setItems).catch(() => undefined), [])

  useEffect(() => { refreshCount(); const t = setInterval(refreshCount, 30000); return () => clearInterval(t) }, [refreshCount])
  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  async function toggle() {
    const next = !open
    setOpen(next)
    if (next) await refreshList()
  }
  async function go(n: AppNotification) {
    if (!n.read) { await api.post(`/api/notifications/${n.id}/read`).catch(() => undefined); refreshCount() }
    setOpen(false)
    if (n.link) navigate(n.link)
  }
  async function readAll() {
    await api.post('/api/notifications/read-all').catch(() => undefined)
    setCount(0); refreshList()
  }

  return (
    <div className="relative" ref={ref}>
      <button onClick={toggle} className="relative rounded-md p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label={`Notifications${count ? `, ${count} unread` : ''}`} aria-haspopup="menu" aria-expanded={open}>
        <Bell className="h-[18px] w-[18px]" />
        {count > 0 && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">{count > 9 ? '9+' : count}</span>}
      </button>
      {open && (
        <div className="fade-up absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-lg border bg-card text-foreground shadow-pop" role="menu">
          <div className="flex items-center justify-between border-b px-4 py-2.5"><span className="text-sm font-semibold">Notifications</span>
            {count > 0 && <button onClick={readAll} className="text-xs font-medium text-primary hover:underline">Mark all read</button>}</div>
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? <p className="px-4 py-8 text-center text-sm text-muted-foreground">You are all caught up.</p> : items.map((n) => (
              <button key={n.id} onClick={() => go(n)} className={cn('block w-full border-b px-4 py-3 text-left last:border-0 hover:bg-muted', !n.read && 'bg-accent/50')}>
                <div className="flex items-start gap-2">{!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                  <div className="min-w-0"><div className="text-sm font-medium leading-snug">{n.title}</div>{n.message && <div className="truncate text-xs text-muted-foreground">{n.message}</div>}
                    <div className="mt-0.5 text-[11px] text-muted-foreground">{ago(n.createdAt)}</div></div></div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
