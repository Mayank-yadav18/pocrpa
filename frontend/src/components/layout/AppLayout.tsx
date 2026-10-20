import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Menu, Moon, Search, Sun, UserCircle, X, KeyRound } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { Avatar } from '@/components/ui/misc'
import { ROLE_LABEL } from '@/types'
import { NAV } from './nav'
import NotificationBell from './NotificationBell'
import CommandPalette from './CommandPalette'

function Logo() {
  return (
    <div className="flex items-center gap-2.5 px-5 py-5">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
        <svg viewBox="0 0 32 32" className="h-5 w-5"><path d="M9 23V9h8a5 5 0 010 10h-4v4z" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" /></svg>
      </div>
      <div className="leading-tight">
        <div className="text-base font-semibold tracking-tight text-white">POCRPA</div>
        <div className="text-[11px] text-sidebar-muted">Automation Team Portal</div>
      </div>
    </div>
  )
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth()
  const items = NAV.filter((n) => !n.roles || (user && n.roles.includes(user.role)))
  const groups = ['Workspace', 'Insights', 'Administration'] as const
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <Logo />
      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Main">
        {groups.map((g) => {
          const list = items.filter((i) => i.group === g)
          if (!list.length) return null
          return (
            <div key={g} className="mb-4">
              <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-sidebar-muted">{g}</div>
              {list.map((i) => (
                <NavLink
                  key={i.to}
                  to={i.to}
                  end={i.to === '/'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn('group relative mb-0.5 flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                      isActive ? 'bg-sidebar-active text-white' : 'text-sidebar-foreground hover:bg-sidebar-active/60 hover:text-white')
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && <span className="absolute left-0 top-1.5 h-6 w-[3px] rounded-r bg-[hsl(176,70%,46%)]" />}
                      <i.icon className={cn('h-[18px] w-[18px]', isActive && 'text-[hsl(176,70%,56%)]')} />
                      <span className="flex-1">{i.label}</span>
                      {i.soon && <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-sidebar-muted">Soon</span>}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          )
        })}
      </nav>
    </div>
  )
}

function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  if (!user) return null
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-white/10" aria-haspopup="menu" aria-expanded={open}>
        <Avatar name={user.fullName} src={user.photoUrl} size={34} />
        <div className="hidden text-left leading-tight sm:block">
          <div className="text-sm font-medium text-white">{user.fullName}</div>
          <div className="text-[11px] text-white/60">{ROLE_LABEL[user.role]}</div>
        </div>
      </button>
      {open && (
        <div className="fade-up absolute right-0 z-40 mt-2 w-72 overflow-hidden rounded-xl border border-border bg-card p-1.5 text-foreground shadow-pop ring-1 ring-black/5" role="menu">
          <div className="flex items-center gap-3 rounded-lg bg-muted/60 px-3 py-3">
            <Avatar name={user.fullName} src={user.photoUrl} size={44} />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-foreground">{user.fullName}</div>
              <div className="truncate text-xs text-foreground/70">{user.email}</div>
              <div className="mt-1 inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">{ROLE_LABEL[user.role]}</div>
            </div>
          </div>
          <div className="my-1.5 h-px bg-border" />
          <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted" onClick={() => { setOpen(false); navigate('/profile') }}>
            <UserCircle className="h-4 w-4 text-foreground/70" /> My profile
          </button>
          <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted" onClick={() => { setOpen(false); navigate('/profile#password') }}>
            <KeyRound className="h-4 w-4 text-foreground/70" /> Change password
          </button>
          <div className="my-1.5 h-px bg-border" />
          <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40" onClick={logout}>
            <LogOut className="h-4 w-4" /> Log out
          </button>
        </div>
      )}
    </div>
  )
}

export default function AppLayout() {
  const { theme, toggle } = useTheme()
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const [searchOpen, setSearchOpen] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen((o) => !o) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const current = NAV.find((n) => (n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)))

  return (
    <div className="flex h-full">
      {/* desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-white/5 lg:block"><Sidebar /></aside>

      {/* mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="fade-up absolute inset-y-0 left-0 w-64 border-r shadow-pop">
            <button className="absolute right-3 top-4 rounded p-1 text-white hover:bg-white/10" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between bg-topbar px-4 text-white shadow-sm sm:px-6">
          <div className="flex items-center gap-3">
            <button className="rounded-md p-2 hover:bg-white/10 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
            <div className="text-sm font-medium text-white/80">{current?.label ?? 'POCRPA'}</div>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setSearchOpen(true)} className="mr-1 hidden items-center gap-2 rounded-md bg-white/10 px-3 py-1.5 text-sm text-white/70 hover:bg-white/15 hover:text-white sm:flex" aria-label="Find anything">
              <Search className="h-4 w-4" /> Find anything <kbd className="ml-3 rounded border border-white/25 px-1.5 text-[10px]">Ctrl K</kbd>
            </button>
            <button onClick={() => setSearchOpen(true)} className="rounded-md p-2 text-white/80 hover:bg-white/10 sm:hidden" aria-label="Find anything"><Search className="h-[18px] w-[18px]" /></button>
            <NotificationBell />
            <button onClick={toggle} className="rounded-md p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title="Toggle theme">
              {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </button>
            <UserMenu />
          </div>
        </header>
        <main className="flex-1 overflow-y-auto">
          <div className="fade-up mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8" key={location.pathname}>
            <Outlet />
          </div>
        </main>
      </div>
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  )
}
