import type { ReactNode } from 'react'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/lib/theme'
import { BRAND } from '@/lib/brand'

/** Large brand mark: a "P" inside an automation loop. */
function BigLogo() {
  return (
    <svg viewBox="0 0 160 160" className="h-40 w-40 drop-shadow-[0_12px_30px_rgba(20,184,166,0.35)]" aria-hidden="true">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2dd4bf" /><stop offset="1" stopColor="#0d9488" /></linearGradient>
      </defs>
      <circle cx="80" cy="80" r="74" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" strokeDasharray="2 6" />
      <path d="M80 12 A68 68 0 0 1 148 80" fill="none" stroke="#5eead4" strokeWidth="5" strokeLinecap="round" />
      <path d="M80 148 A68 68 0 0 1 12 80" fill="none" stroke="#5eead4" strokeWidth="5" strokeLinecap="round" opacity="0.55" />
      <polygon points="148,80 141,70 155,70" fill="#5eead4" transform="rotate(8 148 80)" />
      <polygon points="12,80 19,90 5,90" fill="#5eead4" opacity="0.55" transform="rotate(8 12 80)" />
      <rect x="36" y="36" width="88" height="88" rx="24" fill="url(#lg)" />
      <path d="M64 108V54h26a19 19 0 010 38H76v16z" fill="none" stroke="#fff" strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

function Mark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center rounded-xl bg-teal-500 text-white shadow-lg shadow-teal-900/30 ${className}`}>
      <svg viewBox="0 0 32 32" className="h-[58%] w-[58%]"><path d="M9 23V9h8a5 5 0 010 10h-4v4z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" /></svg>
    </div>
  )
}

/** Split-screen frame used by Login / Register / Forgot / Reset pages. */
export default function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { theme, toggle } = useTheme()
  return (
    <div className="grid min-h-full lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-[#0b1e3a] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        {/* quiet grid texture + one soft glow */}
        <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)', backgroundSize: '44px 44px' }} />
        <div className="absolute -bottom-40 -right-32 h-[28rem] w-[28rem] rounded-full bg-teal-500/25 blur-3xl" />

        <div />
        <div className="relative flex flex-col items-center text-center">
          <BigLogo />
          <h2 className="mt-8 text-5xl font-extrabold tracking-tight">{BRAND.name}</h2>
          <div className="mt-2 text-sm font-semibold uppercase tracking-[0.35em] text-teal-300">Automation Central</div>
          <div className="my-8 h-px w-16 bg-white/25" />
          <p className="text-2xl font-medium leading-snug text-white/90">Productive today.<br /><span className="text-teal-300">Better tomorrow.</span></p>
        </div>
        <p className="relative text-xs text-white/50">Internal use only · available on the office network</p>
      </div>

      <div className="relative flex items-center justify-center p-6 sm:p-10">
        <button onClick={toggle} className="absolute right-5 top-5 rounded-md p-2 hover:bg-muted" aria-label="Toggle theme">
          {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </button>
        <div className="fade-up w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <Mark className="h-9 w-9" />
            <div className="leading-tight"><div className="text-lg font-bold">{BRAND.name}</div><div className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Automation Central</div></div>
          </div>
          <div className="mb-7">
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}
