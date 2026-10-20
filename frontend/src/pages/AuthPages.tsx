import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/lib/auth'
import { api, ApiError } from '@/lib/api'
import AuthShell from '@/components/layout/AuthShell'
import { Button } from '@/components/ui/button'
import { Alert, Field, Input } from '@/components/ui/form'
import { DEMO_ACCOUNTS } from '@/lib/demo'

const PASSWORD_HINT = '8+ characters with upper-case, lower-case and a number'

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation() as { state?: { from?: string } }
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)

  if (user) return <Navigate to={location.state?.from ?? '/'} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(''); setBusy(true)
    try {
      await login(loginId, password)
      navigate(location.state?.from ?? '/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed')
    } finally { setBusy(false) }
  }

  return (
    <AuthShell title="Sign in" subtitle="Use your work email or employee ID.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <Field label="Email or Employee ID">
          <Input autoFocus autoComplete="username" value={loginId} onChange={(e) => setLoginId(e.target.value)} placeholder="you@company.com" required />
        </Field>
        <Field label="Password">
          <div className="relative">
            <Input type={show ? 'text' : 'password'} autoComplete="current-password" className="pr-10" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" required />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground" aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <div className="flex justify-end"><Link to="/forgot-password" className="text-sm font-medium text-primary hover:underline">Forgot password?</Link></div>
        <Button type="submit" className="h-11 w-full text-base font-semibold" loading={busy} disabled={!loginId || !password}>Sign in</Button>
        {import.meta.env.VITE_DEMO === 'true' && (
          <div className="rounded-md border border-dashed bg-accent/50 p-3">
            <p className="mb-2 text-xs font-medium text-accent-foreground">DEMO MODE - tap a role to fill the login:</p>
            <div className="flex flex-wrap gap-1.5">
              {DEMO_ACCOUNTS.map((a) => (
                <button key={a.email} type="button" onClick={() => { setLoginId(a.email); setPassword(a.password) }}
                  className="rounded-full border bg-card px-3 py-1 text-xs font-medium hover:bg-muted">{a.label}</button>
              ))}
            </div>
          </div>
        )}
        <p className="pt-2 text-center text-sm text-muted-foreground">New to the team? <Link to="/register" className="font-medium text-primary hover:underline">Create an account</Link></p>
      </form>
    </AuthShell>
  )
}

export function RegisterPage() {
  const [f, setF] = useState({ employeeId: '', fullName: '', email: '', designation: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(''); setFieldErrors({})
    if (f.password !== f.confirm) { setError('Passwords do not match'); return }
    setBusy(true)
    try {
      const { confirm: _c, ...body } = f
      void _c
      await api.post('/api/auth/register', body)
      setDone(true)
    } catch (err) {
      if (err instanceof ApiError) { setError(err.message); setFieldErrors(err.fieldErrors ?? {}) } else setError('Registration failed')
    } finally { setBusy(false) }
  }

  if (done) {
    return (
      <AuthShell title="Account created" subtitle="You're all set.">
        <Alert kind="success">Your account is ready. Your manager or an admin will place you in the right team.</Alert>
        <Button asChild className="mt-5 w-full"><Link to="/login">Go to sign in</Link></Button>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Create your account" subtitle="Use your work email and employee ID.">
      <form onSubmit={submit} className="space-y-3.5" noValidate>
        {error && <Alert>{error}</Alert>}
        <Field label="Full name" error={fieldErrors.fullName}><Input value={f.fullName} onChange={set('fullName')} required /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Employee ID" error={fieldErrors.employeeId}><Input value={f.employeeId} onChange={set('employeeId')} required /></Field>
          <Field label="Designation"><Input value={f.designation} onChange={set('designation')} placeholder="RPA Developer" /></Field>
        </div>
        <Field label="Work email" error={fieldErrors.email}><Input type="email" autoComplete="email" value={f.email} onChange={set('email')} required /></Field>
        <Field label="Password" hint={PASSWORD_HINT}><Input type="password" autoComplete="new-password" value={f.password} onChange={set('password')} required /></Field>
        <Field label="Confirm password"><Input type="password" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} required /></Field>
        <Button type="submit" className="w-full" loading={busy} disabled={!f.fullName || !f.employeeId || !f.email || !f.password}>Create account</Button>
        <p className="text-center text-sm text-muted-foreground">Already registered? <Link to="/login" className="font-medium text-primary hover:underline">Sign in</Link></p>
      </form>
    </AuthShell>
  )
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(''); setBusy(true)
    try {
      const r = await api.post<{ message: string }>('/api/auth/forgot-password', { email })
      setMsg(r.message)
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Request failed') } finally { setBusy(false) }
  }

  return (
    <AuthShell title="Forgot your password?" subtitle="Enter your work email to request a reset link.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert>{error}</Alert>}
        {msg && <Alert kind="success">{msg}</Alert>}
        <Field label="Work email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
        <Button type="submit" className="w-full" loading={busy} disabled={!email}>Request reset link</Button>
        <p className="text-center text-sm"><Link to="/login" className="font-medium text-primary hover:underline">Back to sign in</Link></p>
      </form>
    </AuthShell>
  )
}

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [pw, setPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (pw !== confirm) { setError('Passwords do not match'); return }
    setBusy(true)
    try { await api.post('/api/auth/reset-password', { token, newPassword: pw }); setDone(true) }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Reset failed') } finally { setBusy(false) }
  }

  return (
    <AuthShell title="Set a new password" subtitle="Choose a strong password you have not used before.">
      {done ? (
        <>
          <Alert kind="success">Password updated.</Alert>
          <Button asChild className="mt-5 w-full"><Link to="/login">Sign in</Link></Button>
        </>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {!token && <Alert>This link is missing its reset token.</Alert>}
          {error && <Alert>{error}</Alert>}
          <Field label="New password" hint={PASSWORD_HINT}><Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <Field label="Confirm new password"><Input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
          <Button type="submit" className="w-full" loading={busy} disabled={!token || !pw}>Update password</Button>
        </form>
      )}
    </AuthShell>
  )
}
