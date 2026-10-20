import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Camera } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { api, ApiError } from '@/lib/api'
import { ROLE_LABEL } from '@/types'
import { MONTH_NAMES } from '@/lib/birthdays'
import type { User } from '@/types'
import { Avatar, Badge, PageHeader } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, Field, Input, Select, Textarea } from '@/components/ui/form'

export default function Profile() {
  const { user, refresh } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState({ fullName: '', designation: '', aboutMe: '' })
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [bd, setBd] = useState<{ month: string; day: string }>({ month: '', day: '' })
  const [bdMsg, setBdMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [pwMsg, setPwMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    if (user) setForm({ fullName: user.fullName, designation: user.designation ?? '', aboutMe: user.aboutMe ?? '' })
  }, [user])

  useEffect(() => {
    api.get<{ month?: number; day?: number }>('/api/birthdays/me').then((b) => setBd({ month: b.month ? String(b.month) : '', day: b.day ? String(b.day) : '' })).catch(() => undefined)
  }, [])

  useEffect(() => {
    if (location.hash === '#password') document.getElementById('password')?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  if (!user) return null

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setMsg(null)
    try { await api.put<User>('/api/me', form); await refresh(); setMsg({ kind: 'success', text: 'Profile saved' }) }
    catch (err) { setMsg({ kind: 'error', text: err instanceof ApiError ? err.message : 'Could not save' }) }
    finally { setBusy(false) }
  }

  async function saveBirthday(e: FormEvent) {
    e.preventDefault(); setBdMsg(null)
    try {
      if (!bd.month || !bd.day) await api.del('/api/birthdays/me')
      else await api.put('/api/birthdays/me', { month: Number(bd.month), day: Number(bd.day) })
      setBdMsg({ kind: 'success', text: bd.month && bd.day ? 'Birthday saved. Your team will see it on the calendar.' : 'Birthday removed' })
    } catch (err) { setBdMsg({ kind: 'error', text: err instanceof ApiError ? err.message : 'Could not save' }) }
  }

  async function uploadPhoto(file?: File) {
    if (!file) return
    const fd = new FormData(); fd.append('file', file)
    try { await api.upload<User>('/api/me/photo', fd); await refresh(); setMsg({ kind: 'success', text: 'Photo updated' }) }
    catch (err) { setMsg({ kind: 'error', text: err instanceof ApiError ? err.message : 'Upload failed' }) }
  }

  async function changePw(e: FormEvent) {
    e.preventDefault()
    setPwMsg(null)
    if (pw.newPassword !== pw.confirm) { setPwMsg({ kind: 'error', text: 'New passwords do not match' }); return }
    try {
      await api.post('/api/auth/change-password', { currentPassword: pw.currentPassword, newPassword: pw.newPassword })
      setPw({ currentPassword: '', newPassword: '', confirm: '' })
      setPwMsg({ kind: 'success', text: 'Password changed' })
    } catch (err) { setPwMsg({ kind: 'error', text: err instanceof ApiError ? err.message : 'Could not change password' }) }
  }

  return (
    <>
      <PageHeader title="My profile" description="Your details as the rest of the team sees them." />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardContent className="flex flex-col items-center p-6 text-center">
            <div className="relative">
              <Avatar name={user.fullName} src={user.photoUrl} size={104} />
              <button onClick={() => fileRef.current?.click()} className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow" aria-label="Change photo">
                <Camera className="h-4 w-4" />
              </button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => uploadPhoto(e.target.files?.[0])} />
            </div>
            <h2 className="mt-4 text-lg font-semibold">{user.fullName}</h2>
            <p className="text-sm text-muted-foreground">{user.designation || 'No designation set'}</p>
            <Badge tone="primary" className="mt-3">{ROLE_LABEL[user.role]}</Badge>
            <dl className="mt-6 w-full space-y-3 border-t pt-4 text-left text-sm">
              {[['Employee ID', user.employeeId], ['Email', user.email], ['Team', user.teamName ?? '—'], ['Manager', user.managerName ?? '—']].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className="truncate font-medium">{v}</dd></div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader><div><CardTitle>Personal details</CardTitle><CardDescription>Team, manager and role are set by an administrator.</CardDescription></div></CardHeader>
            <CardContent>
              <form onSubmit={save} className="space-y-4">
                {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name"><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required /></Field>
                  <Field label="Designation"><Input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></Field>
                </div>
                <Field label="About me" hint="A short introduction for your teammates (max 1000 characters)">
                  <Textarea value={form.aboutMe} onChange={(e) => setForm({ ...form, aboutMe: e.target.value })} maxLength={1000} />
                </Field>
                <div className="flex justify-end"><Button type="submit" loading={busy} disabled={!form.fullName.trim()}>Save changes</Button></div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><div><CardTitle>Birthday</CardTitle><CardDescription>Only the day and month are stored, never the year. Teammates see it on the Events calendar and get a reminder on the day.</CardDescription></div></CardHeader>
            <CardContent>
              <form onSubmit={saveBirthday} className="space-y-4">
                {bdMsg && <Alert kind={bdMsg.kind}>{bdMsg.text}</Alert>}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Month"><Select value={bd.month} onChange={(e) => setBd({ ...bd, month: e.target.value })}><option value="">Not shared</option>{MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Select></Field>
                  <Field label="Day"><Select value={bd.day} onChange={(e) => setBd({ ...bd, day: e.target.value })}><option value="">-</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</Select></Field>
                </div>
                <div className="flex justify-end"><Button type="submit" variant="outline">Save birthday</Button></div>
              </form>
            </CardContent>
          </Card>

          <Card id="password">
            <CardHeader><div><CardTitle>Change password</CardTitle><CardDescription>Use 8+ characters with upper-case, lower-case and a number.</CardDescription></div></CardHeader>
            <CardContent>
              <form onSubmit={changePw} className="space-y-4">
                {pwMsg && <Alert kind={pwMsg.kind}>{pwMsg.text}</Alert>}
                <Field label="Current password"><Input type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="New password"><Input type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
                  <Field label="Confirm new password"><Input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
                </div>
                <div className="flex justify-end"><Button type="submit" variant="outline" disabled={!pw.currentPassword || !pw.newPassword}>Update password</Button></div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
