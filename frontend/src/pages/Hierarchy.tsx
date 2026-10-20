import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, Search } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { ROLE_LABEL, type OrgNode, type Role } from '@/types'
import { Avatar, PageHeader, Spinner } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Alert, Input } from '@/components/ui/form'

interface TreeNode extends OrgNode { children: TreeNode[] }

const RING: Record<Role, string> = {
  ADMIN: 'ring-slate-400', DIRECTOR: 'ring-violet-500', MANAGER: 'ring-blue-500', LEAD: 'ring-amber-500', INDIVIDUAL_CONTRIBUTOR: 'ring-teal-500',
}
const BAR: Record<Role, string> = {
  ADMIN: 'bg-slate-400', DIRECTOR: 'bg-violet-500', MANAGER: 'bg-blue-500', LEAD: 'bg-amber-500', INDIVIDUAL_CONTRIBUTOR: 'bg-teal-500',
}

function build(list: OrgNode[]): TreeNode[] {
  const map = new Map<number, TreeNode>(list.map((n) => [n.id, { ...n, children: [] }]))
  const roots: TreeNode[] = []
  map.forEach((n) => { const p = n.managerId ? map.get(n.managerId) : undefined; if (p) p.children.push(n); else roots.push(n) })
  const sort = (n: TreeNode) => { n.children.sort((a, b) => a.fullName.localeCompare(b.fullName)); n.children.forEach(sort) }
  roots.forEach(sort)
  return roots
}
const count = (n: TreeNode): number => n.children.reduce((t, c) => t + 1 + count(c), 0)
const matches = (n: TreeNode, q: string) => `${n.fullName} ${n.designation ?? ''} ${n.teamName ?? ''}`.toLowerCase().includes(q)
const hasMatch = (n: TreeNode, q: string): boolean => matches(n, q) || n.children.some((c) => hasMatch(c, q))

function Card_({ n, me, hit, collapsed, onToggle }: { n: TreeNode; me: boolean; hit: boolean; collapsed: boolean; onToggle: () => void }) {
  const reports = count(n)
  return (
    <div className={cn('relative w-[184px] rounded-xl border bg-card p-3 pt-4 text-center shadow-card transition-all hover:-translate-y-0.5 hover:shadow-pop', me && 'border-primary', hit && 'ring-2 ring-primary ring-offset-2 ring-offset-background')}>
      <span className={cn('absolute inset-x-6 top-0 h-1 rounded-b', BAR[n.role])} />
      <div className={cn('mx-auto w-fit rounded-full ring-[3px] ring-offset-2 ring-offset-card', RING[n.role])}><Avatar name={n.fullName} src={n.photoUrl} size={60} /></div>
      <div className="mt-2 truncate text-sm font-semibold" title={n.fullName}>{n.fullName}{me && <span className="ml-1 text-[10px] font-medium text-primary">(you)</span>}</div>
      <div className="truncate text-xs text-muted-foreground" title={n.designation}>{n.designation ?? ROLE_LABEL[n.role]}</div>
      {n.teamName && <div className="mt-1 truncate text-[10px] uppercase tracking-wide text-muted-foreground/80">{n.teamName}</div>}
      {n.children.length > 0 && (
        <button onClick={onToggle} className="mx-auto mt-2 flex items-center gap-1 rounded-full border bg-muted/50 px-2 py-0.5 text-[11px] font-medium hover:bg-muted" aria-label={collapsed ? 'Show team' : 'Hide team'}>
          {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}{reports} {reports === 1 ? 'person' : 'people'}
        </button>
      )}
    </div>
  )
}

function Branch({ n, meId, q, closed, toggle }: { n: TreeNode; meId?: number; q: string; closed: Set<number>; toggle: (id: number) => void }) {
  const searching = q.length > 1
  const collapsed = !searching && closed.has(n.id)
  const kids = collapsed ? [] : n.children
  const allLeaves = kids.length > 0 && kids.every((c) => c.children.length === 0)
  return (
    <li>
      <Card_ n={n} me={n.id === meId} hit={searching && matches(n, q)} collapsed={collapsed} onToggle={() => toggle(n.id)} />
      {kids.length > 0 && (allLeaves ? (
        <div className="org-stack">
          {kids.map((c) => <Card_ key={c.id} n={c} me={c.id === meId} hit={searching && matches(c, q)} collapsed={false} onToggle={() => undefined} />)}
        </div>
      ) : (
        <ul>{kids.map((c) => <Branch key={c.id} n={c} meId={meId} q={q} closed={closed} toggle={toggle} />)}</ul>
      ))}
    </li>
  )
}

export default function Hierarchy() {
  const { user } = useAuth()
  const [list, setList] = useState<OrgNode[] | null>(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [closed, setClosed] = useState<Set<number>>(new Set())

  useEffect(() => { api.get<OrgNode[]>('/api/org/tree').then(setList).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load the team tree')) }, [])
  const roots = useMemo(() => build(list ?? []), [list])
  const term = q.trim().toLowerCase()
  const shown = term.length > 1 ? roots.filter((r) => hasMatch(r, term)) : roots

  const toggle = (id: number) => setClosed((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const collapseAll = () => setClosed(new Set((list ?? []).filter((n) => (list ?? []).some((c) => c.managerId === n.id)).map((n) => n.id)))

  return (
    <>
      <PageHeader title="Team Tree" description="Who reports to whom. Click a person's team count to fold or open that branch." />
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" placeholder="Find a person..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <Button variant="outline" size="sm" onClick={() => setClosed(new Set())}>Expand all</Button>
            <Button variant="outline" size="sm" onClick={collapseAll}>Collapse all</Button>
            <div className="ml-auto flex flex-wrap gap-3 text-xs text-muted-foreground">
              {(['DIRECTOR', 'MANAGER', 'LEAD', 'INDIVIDUAL_CONTRIBUTOR'] as Role[]).map((r) => <span key={r} className="flex items-center gap-1.5"><span className={cn('h-2.5 w-2.5 rounded-full', BAR[r])} />{ROLE_LABEL[r]}</span>)}
            </div>
          </div>
          {!list ? <div className="flex justify-center py-16"><Spinner /></div> : (
            <div className="org overflow-x-auto pb-6">
              <div className="mx-auto w-max min-w-full">
                <ul className="!pt-0">{shown.map((r) => <Branch key={r.id} n={r} meId={user?.id} q={term} closed={closed} toggle={toggle} />)}</ul>
                {!shown.length && <p className="py-12 text-center text-sm text-muted-foreground">Nobody matches that search.</p>}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  )
}
