import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { CornerDownLeft, HelpCircle, Search, User as UserIcon } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { ASK_EXAMPLES } from '@/lib/brand'
import type { User } from '@/types'
import { ROLE_LABEL } from '@/types'
import { NAV } from './nav'

interface Item { key: string; label: string; hint: string; to: string; kind: 'page' | 'ask' | 'person'; icon: typeof Search }

/** "Find anything" box (Ctrl+K or the search button): jump to a page, ask a common question, or find a person. */
export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, hasRole } = useAuth()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const [people, setPeople] = useState<User[]>([])
  const input = useRef<HTMLInputElement>(null)
  const leader = hasRole('ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD')

  useEffect(() => {
    if (!open) return
    setQ(''); setActive(0)
    setTimeout(() => input.current?.focus(), 30)
    if (leader && !people.length) api.get<User[]>('/api/users').then(setPeople).catch(() => undefined)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const items = useMemo<Item[]>(() => {
    const pages: Item[] = NAV.filter((n) => !n.roles || (user && n.roles.includes(user.role)))
      .map((n) => ({ key: 'p' + n.to, label: n.label, hint: 'Go to page', to: n.to, kind: 'page', icon: n.icon }))
    const asks: Item[] = ASK_EXAMPLES.map((a) => ({ key: 'a' + a.q, label: a.q, hint: 'Ask the portal', to: a.to, kind: 'ask', icon: HelpCircle }))
    const term = q.trim().toLowerCase()
    const ppl: Item[] = term.length < 2 ? [] : people.filter((p) => `${p.fullName} ${p.designation ?? ''} ${p.email}`.toLowerCase().includes(term)).slice(0, 5)
      .map((p) => ({ key: 'u' + p.id, label: p.fullName, hint: `${p.designation ?? ROLE_LABEL[p.role]}`, to: '/team', kind: 'person', icon: UserIcon }))
    if (!term) return [...pages, ...asks.slice(0, 4)]
    return [...ppl, ...pages.filter((i) => i.label.toLowerCase().includes(term)), ...asks.filter((i) => i.label.toLowerCase().includes(term))]
  }, [q, people, user])

  useEffect(() => { setActive(0) }, [q])
  if (!open) return null

  const go = (it: Item | undefined) => { if (!it) return; onClose(); navigate(it.to) }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); go(items[active]) }
    else if (e.key === 'Escape') onClose()
  }

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[14vh]" role="dialog" aria-label="Find anything">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className="fade-up relative w-full max-w-xl overflow-hidden rounded-xl border bg-card shadow-pop" onKeyDown={onKey}>
        <div className="flex items-center gap-3 border-b px-4">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={leader ? 'Search pages, questions or people...' : 'Search pages or questions...'}
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          <kbd className="rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground">Esc</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {items.map((it, i) => (
            <li key={it.key}>
              <button onMouseEnter={() => setActive(i)} onClick={() => go(it)}
                className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm', i === active ? 'bg-accent text-accent-foreground' : 'hover:bg-muted')}>
                <it.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="flex-1 truncate">{it.label}</span>
                <span className="text-xs text-muted-foreground">{it.hint}</span>
                {i === active && <CornerDownLeft className="h-3.5 w-3.5 text-muted-foreground" />}
              </button>
            </li>
          ))}
          {!items.length && <li className="px-3 py-8 text-center text-sm text-muted-foreground">Nothing found. Try a page name like "leave" or "skills".</li>}
        </ul>
      </div>
    </div>,
    document.body,
  )
}
