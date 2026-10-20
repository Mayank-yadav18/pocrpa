import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { KeyRound, Pencil, Plus, Search, Trash2, Users as UsersIcon } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { api, ApiError } from '@/lib/api'
import { ROLE_LABEL, type Role, type Team, type User } from '@/types'
import { Avatar, Badge, Dialog, PageHeader, Spinner } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Alert, Field, Input, Select } from '@/components/ui/form'

const ROLES = Object.keys(ROLE_LABEL) as Role[]
const ROLE_TONE: Record<Role, 'danger' | 'primary' | 'success' | 'warning' | 'neutral'> = {
  ADMIN: 'danger', DIRECTOR: 'primary', MANAGER: 'success', LEAD: 'warning', INDIVIDUAL_CONTRIBUTOR: 'neutral',
}

/**
 * One page, two modes.
 *  admin=true  -> Administration: add, edit, deactivate users, reset passwords, manage teams.
 *  admin=false -> "My Team": read-only list of the people in your reporting line.
 */
export default function UsersPage({ admin }: { admin: boolean }) {
  const { user: me } = useAuth()
  const [users, setUsers] = useState<User[] | null>(null)
  const [teams, setTeams] = useState<Team[]>([])
  const [q, setQ] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [editing, setEditing] = useState<User | 'new' | null>(null)
  const [resetFor, setResetFor] = useState<User | null>(null)
  const [deleteFor, setDeleteFor] = useState<User | null>(null)
  const [teamDialog, setTeamDialog] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const [u, t] = await Promise.all([
        api.get<User[]>(admin ? '/api/admin/users' : '/api/users'),
        api.get<Team[]>('/api/teams'),
      ])
      setUsers(u); setTeams(t)
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not load people') }
  }, [admin])
  useEffect(() => { load() }, [load])

  const filtered = useMemo(() => (users ?? []).filter((u) =>
    (!roleFilter || u.role === roleFilter) &&
    (!q || `${u.fullName} ${u.email} ${u.employeeId} ${u.designation ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  ), [users, q, roleFilter])

  return (
    <>
      <PageHeader
        title={admin ? 'Users & Teams' : 'My team'}
        description={admin ? 'Create accounts, assign roles and organise reporting lines.' : 'People in your reporting line.'}
        actions={admin && (<>
          <Button variant="outline" onClick={() => setTeamDialog(true)}><UsersIcon className="h-4 w-4" />New team</Button>
          <Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" />Add user</Button>
        </>)}
      />
      {error && <Alert>{error}</Alert>}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search name, email or ID" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select className="w-48" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Filter by role">
            <option value="">All roles</option>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </Select>
          <span className="text-sm text-muted-foreground">{filtered.length} {filtered.length === 1 ? 'person' : 'people'}</span>
        </div>

        {!users ? <Spinner /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Person</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="hidden px-4 py-3 font-medium md:table-cell">Team</th>
                  <th className="hidden px-4 py-3 font-medium lg:table-cell">Manager</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  {admin && <th className="px-4 py-3 text-right font-medium">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id} className="border-b last:border-0 hover:bg-muted/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={u.fullName} src={u.photoUrl} size={36} />
                        <div className="min-w-0">
                          <div className="truncate font-medium">{u.fullName}{u.id === me?.id && <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>}</div>
                          <div className="truncate text-xs text-muted-foreground">{u.designation || u.email} · {u.employeeId}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3"><Badge tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role]}</Badge></td>
                    <td className="hidden px-4 py-3 md:table-cell">{u.teamName ?? '—'}</td>
                    <td className="hidden px-4 py-3 lg:table-cell">{u.managerName ?? '—'}</td>
                    <td className="px-4 py-3"><Badge tone={u.status === 'ACTIVE' ? 'success' : 'neutral'}>{u.status === 'ACTIVE' ? 'Active' : 'Inactive'}</Badge></td>
                    {admin && (
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" onClick={() => setEditing(u)} aria-label={`Edit ${u.fullName}`} title="Edit"><Pencil className="h-4 w-4" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => setResetFor(u)} aria-label={`Reset password for ${u.fullName}`} title="Reset password"><KeyRound className="h-4 w-4" /></Button>
                          {u.id !== me?.id && <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setDeleteFor(u)} aria-label={`Delete ${u.fullName}`} title="Delete"><Trash2 className="h-4 w-4" /></Button>}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {filtered.length === 0 && <tr><td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">No people match your filters.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {admin && <UserDialog target={editing} users={users ?? []} teams={teams} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />}
      {admin && <ResetDialog target={resetFor} onClose={() => setResetFor(null)} />}
      {admin && <DeleteDialog target={deleteFor} onClose={() => setDeleteFor(null)} onDeleted={() => { setDeleteFor(null); load() }} />}
      {admin && <TeamDialog open={teamDialog} onClose={() => setTeamDialog(false)} onSaved={() => { setTeamDialog(false); load() }} />}
    </>
  )
}

function UserDialog({ target, users, teams, onClose, onSaved }: { target: User | 'new' | null; users: User[]; teams: Team[]; onClose: () => void; onSaved: () => void }) {
  const isNew = target === 'new'
  const u = target && target !== 'new' ? target : null
  const blank = { employeeId: '', fullName: '', email: '', password: '', role: 'INDIVIDUAL_CONTRIBUTOR' as Role, designation: '', teamId: '', managerId: '', status: 'ACTIVE' }
  const [f, setF] = useState(blank)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setError('')
    if (u) setF({ ...blank, employeeId: u.employeeId, fullName: u.fullName, email: u.email, role: u.role, designation: u.designation ?? '', teamId: u.teamId?.toString() ?? '', managerId: u.managerId?.toString() ?? '', status: u.status })
    else setF(blank)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      if (isNew) {
        await api.post('/api/admin/users', {
          employeeId: f.employeeId, fullName: f.fullName, email: f.email, password: f.password, role: f.role,
          designation: f.designation || null, teamId: f.teamId ? Number(f.teamId) : null, managerId: f.managerId ? Number(f.managerId) : null,
        })
      } else if (u) {
        await api.put(`/api/admin/users/${u.id}`, {
          fullName: f.fullName, role: f.role, designation: f.designation, status: f.status,
          teamId: f.teamId ? Number(f.teamId) : null, clearTeam: !f.teamId,
          managerId: f.managerId ? Number(f.managerId) : null, clearManager: !f.managerId,
        })
      }
      onSaved()
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Could not save') } finally { setBusy(false) }
  }

  const managers = users.filter((x) => x.id !== u?.id && x.status === 'ACTIVE')

  return (
    <Dialog open={!!target} onClose={onClose} title={isNew ? 'Add user' : 'Edit user'} wide>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name"><Input value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} required /></Field>
          <Field label="Employee ID"><Input value={f.employeeId} disabled={!isNew} onChange={(e) => setF({ ...f, employeeId: e.target.value })} required /></Field>
          <Field label="Email"><Input type="email" value={f.email} disabled={!isNew} onChange={(e) => setF({ ...f, email: e.target.value })} required /></Field>
          <Field label="Designation"><Input value={f.designation} onChange={(e) => setF({ ...f, designation: e.target.value })} /></Field>
          <Field label="Role">
            <Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
              {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </Select>
          </Field>
          {isNew
            ? <Field label="Temporary password" hint="8+ characters, upper, lower and a number"><Input type="text" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required /></Field>
            : <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></Select></Field>}
          <Field label="Team">
            <Select value={f.teamId} onChange={(e) => setF({ ...f, teamId: e.target.value })}>
              <option value="">No team</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </Field>
          <Field label="Reports to">
            <Select value={f.managerId} onChange={(e) => setF({ ...f, managerId: e.target.value })}>
              <option value="">No manager</option>
              {managers.map((m) => <option key={m.id} value={m.id}>{m.fullName} ({ROLE_LABEL[m.role]})</option>)}
            </Select>
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>{isNew ? 'Create user' : 'Save changes'}</Button>
        </div>
      </form>
    </Dialog>
  )
}

function ResetDialog({ target, onClose }: { target: User | null; onClose: () => void }) {
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)
  useEffect(() => { setPw(''); setMsg(null) }, [target])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!target) return
    try { await api.post(`/api/admin/users/${target.id}/reset-password`, { newPassword: pw }); setMsg({ kind: 'success', text: 'Password updated. Share it with the user securely.' }); setPw('') }
    catch (err) { setMsg({ kind: 'error', text: err instanceof ApiError ? err.message : 'Failed' }) }
  }

  return (
    <Dialog open={!!target} onClose={onClose} title={`Reset password — ${target?.fullName ?? ''}`}>
      <form onSubmit={submit} className="space-y-4">
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <Field label="New temporary password" hint="8+ characters, upper, lower and a number"><Input value={pw} onChange={(e) => setPw(e.target.value)} required /></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Close</Button><Button type="submit" disabled={!pw}>Set password</Button></div>
      </form>
    </Dialog>
  )
}

function DeleteDialog({ target, onClose, onDeleted }: { target: User | null; onClose: () => void; onDeleted: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { setError('') }, [target])

  async function confirm() {
    if (!target) return
    setBusy(true); setError('')
    try { await api.del(`/api/admin/users/${target.id}`); onDeleted() }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Could not delete') } finally { setBusy(false) }
  }

  return (
    <Dialog open={!!target} onClose={onClose} title={`Delete ${target?.fullName ?? ''}?`}>
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <p className="text-sm text-muted-foreground">This permanently removes the account and all of their records (attendance, leave, certifications, skills, ideas). It cannot be undone. To keep their history, set them to Inactive instead.</p>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="button" variant="destructive" loading={busy} onClick={confirm}>Delete permanently</Button></div>
      </div>
    </Dialog>
  )
}

function TeamDialog({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { setName(''); setDescription(''); setError('') }, [open])

  async function submit(e: FormEvent) {
    e.preventDefault()
    try { await api.post('/api/admin/teams', { name, description }); onSaved() }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Failed') }
  }

  return (
    <Dialog open={open} onClose={onClose} title="New team">
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Field label="Team name"><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
        <Field label="Description"><Input value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" disabled={!name.trim()}>Create team</Button></div>
      </form>
    </Dialog>
  )
}
