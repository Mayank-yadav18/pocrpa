import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Award, ExternalLink, Paperclip, Pencil, Plus, Trash2 } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { api, ApiError } from '@/lib/api'
import { fmtDay, todayISO } from '@/lib/dates'
import { cn } from '@/lib/utils'
import type { CertStatus, Certification, SkillCategory } from '@/types'
import { Badge, Dialog, PageHeader, Spinner } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Alert, Field, Input, Select } from '@/components/ui/form'

const STATUS: Record<CertStatus, { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  ACTIVE: { label: 'Active', tone: 'success' }, EXPIRING: { label: 'Expiring soon', tone: 'warning' },
  EXPIRED: { label: 'Expired', tone: 'danger' }, NO_EXPIRY: { label: 'No expiry', tone: 'neutral' },
}

export default function Certifications() {
  const { hasRole } = useAuth()
  const leader = hasRole('ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD')
  const [tab, setTab] = useState<'mine' | 'team'>('mine')
  const [mine, setMine] = useState<Certification[] | null>(null)
  const [team, setTeam] = useState<Certification[] | null>(null)
  const [editing, setEditing] = useState<Certification | 'new' | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    api.get<Certification[]>('/api/certifications').then(setMine).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load'))
    if (leader) api.get<Certification[]>('/api/certifications/team').then(setTeam).catch(() => undefined)
  }, [leader])
  useEffect(() => { load() }, [load])

  async function open(c: Certification) {
    try {
      const blob = await api.blob(`/api/certifications/${c.id}/file`)
      window.open(URL.createObjectURL(blob), '_blank', 'noopener')
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not open the file') }
  }
  async function remove(c: Certification) {
    if (!window.confirm(`Delete "${c.name}"?`)) return
    try { await api.del(`/api/certifications/${c.id}`); load() } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not delete') }
  }

  const list = tab === 'mine' ? mine : team
  const count = (s: CertStatus) => (mine ?? []).filter((c) => c.status === s).length

  return (
    <>
      <PageHeader title="Certifications" description="Keep your certificates in one place and never miss a renewal." actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" />Add certification</Button>} />
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat label="Total" value={(mine ?? []).length} tone="primary" />
        <Stat label="Expiring within 60 days" value={count('EXPIRING')} tone="warning" />
        <Stat label="Expired" value={count('EXPIRED')} tone="danger" />
      </div>

      {leader && (
        <div className="mb-4 inline-flex rounded-lg border bg-card p-1" role="tablist">
          {([['mine', 'My certifications'], ['team', 'Team']] as const).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={cn('rounded-md px-4 py-1.5 text-sm font-medium transition-colors', tab === k ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>{label}</button>
          ))}
        </div>
      )}

      {!list ? <Spinner /> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                {tab === 'team' && <th className="px-4 py-3 font-medium">Person</th>}
                <th className="px-4 py-3 font-medium">Certification</th><th className="px-4 py-3 font-medium">Completed</th>
                <th className="px-4 py-3 font-medium">Expires</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3" />
              </tr></thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id} className="border-b last:border-0 hover:bg-muted/40">
                    {tab === 'team' && <td className="px-4 py-3 font-medium">{c.userName}</td>}
                    <td className="px-4 py-3"><div className="flex items-center gap-2 font-medium"><Award className="h-4 w-4 text-primary" />{c.name}</div>
                      <div className="ml-6 text-xs text-muted-foreground">{c.provider}{c.categoryName ? ` · ${c.categoryName}` : ''}</div></td>
                    <td className="px-4 py-3 tabular-nums">{fmtDay(c.completionDate)}</td>
                    <td className="px-4 py-3 tabular-nums">{c.expiryDate ? <>{fmtDay(c.expiryDate)}<div className="text-xs text-muted-foreground">{c.daysToExpiry! < 0 ? `${-c.daysToExpiry!} days ago` : `in ${c.daysToExpiry} days`}</div></> : '–'}</td>
                    <td className="px-4 py-3"><Badge tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Badge></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        {c.hasFile && <Button size="icon" variant="ghost" onClick={() => open(c)} aria-label="View certificate" title="View certificate"><ExternalLink className="h-4 w-4" /></Button>}
                        {tab === 'mine' && <>
                          <Button size="icon" variant="ghost" onClick={() => setEditing(c)} aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => remove(c)} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button></>}
                      </div>
                    </td>
                  </tr>
                ))}
                {list.length === 0 && <tr><td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">{tab === 'mine' ? 'No certifications yet. Add your first one to start tracking it.' : 'No certifications in your reporting line yet.'}</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <CertDialog state={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />
    </>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone: 'primary' | 'warning' | 'danger' }) {
  const bar = { primary: 'bg-primary', warning: 'bg-warning', danger: 'bg-destructive' }[tone]
  return (
    <Card className="relative overflow-hidden"><span className={`absolute inset-y-3 left-0 w-1 rounded-r ${bar}`} />
      <CardContent className="p-4"><div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div><div className="text-3xl font-semibold tabular-nums">{value}</div></CardContent></Card>
  )
}

function CertDialog({ state, onClose, onSaved }: { state: Certification | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const editing = state && state !== 'new' ? state : null
  const [f, setF] = useState({ name: '', provider: '', completionDate: todayISO(), expiryDate: '', categoryId: '' })
  const [file, setFile] = useState<File | null>(null)
  const [cats, setCats] = useState<SkillCategory[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!state) return
    setError(''); setFile(null)
    setF(editing ? { name: editing.name, provider: editing.provider, completionDate: editing.completionDate, expiryDate: editing.expiryDate ?? '', categoryId: editing.categoryId ? String(editing.categoryId) : '' }
      : { name: '', provider: '', completionDate: todayISO(), expiryDate: '', categoryId: '' })
    api.get<SkillCategory[]>('/api/skills/catalog').then(setCats).catch(() => undefined)
  }, [state, editing])

  async function submit(e: FormEvent) {
    e.preventDefault(); setError('')
    if (f.expiryDate && f.expiryDate < f.completionDate) return setError('Expiry date must be after the completion date')
    if (file && file.size > 10 * 1024 * 1024) return setError('The file is larger than 10 MB')
    setBusy(true)
    try {
      if (editing) {
        await api.put(`/api/certifications/${editing.id}`, { name: f.name, provider: f.provider, completionDate: f.completionDate, expiryDate: f.expiryDate || null, categoryId: f.categoryId ? Number(f.categoryId) : null })
        if (file) { const fd = new FormData(); fd.append('file', file); await api.upload(`/api/certifications/${editing.id}/file`, fd) }
      } else {
        const fd = new FormData()
        fd.append('name', f.name); fd.append('provider', f.provider); fd.append('completionDate', f.completionDate)
        if (f.expiryDate) fd.append('expiryDate', f.expiryDate)
        if (f.categoryId) fd.append('categoryId', f.categoryId)
        if (file) fd.append('file', file)
        await api.upload('/api/certifications', fd)
      }
      onSaved()
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not save') } finally { setBusy(false) }
  }

  return (
    <Dialog open={!!state} onClose={onClose} title={editing ? 'Edit certification' : 'Add certification'}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Field label="Certification name"><Input value={f.name} maxLength={200} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. UiPath Advanced RPA Developer" required /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Provider"><Input value={f.provider} maxLength={150} onChange={(e) => setF({ ...f, provider: e.target.value })} placeholder="UiPath, Microsoft, ..." required /></Field>
          <Field label="Skill category" hint="Optional"><Select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}><option value="">None</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Completed on"><Input type="date" max={todayISO()} value={f.completionDate} onChange={(e) => setF({ ...f, completionDate: e.target.value })} required /></Field>
          <Field label="Expires on" hint="Leave empty if it never expires"><Input type="date" min={f.completionDate} value={f.expiryDate} onChange={(e) => setF({ ...f, expiryDate: e.target.value })} /></Field>
        </div>
        <Field label="Certificate file" hint={editing?.hasFile ? `Current file: ${editing.fileName}. Choose a new one to replace it. PDF, PNG, JPG or WEBP, up to 10 MB.` : 'PDF, PNG, JPG or WEBP, up to 10 MB. Optional.'}>
          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-3 text-sm text-muted-foreground hover:bg-muted">
            <Paperclip className="h-4 w-4" />{file ? file.name : 'Choose a file'}
            <input type="file" className="hidden" accept="application/pdf,image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        </Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Save</Button></div>
      </form>
    </Dialog>
  )
}
