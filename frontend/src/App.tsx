import type { ReactNode } from 'react'
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from '@/lib/auth'
import { ThemeProvider } from '@/lib/theme'
import type { Role } from '@/types'
import AppLayout from '@/components/layout/AppLayout'
import { Spinner } from '@/components/ui/misc'
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from '@/pages/AuthPages'
import Dashboard from '@/pages/Dashboard'
import Profile from '@/pages/Profile'
import UsersPage from '@/pages/UsersPage'
import Reports from '@/pages/Reports'
import Hierarchy from '@/pages/Hierarchy'
import Attendance from '@/pages/Attendance'
import Leave from '@/pages/Leave'
import Skills from '@/pages/Skills'
import Certifications from '@/pages/Certifications'
import Innovation from '@/pages/Innovation'
import Events from '@/pages/Events'
import Projects from '@/pages/Projects'

// Demo mode may be hosted on a page that cannot rewrite URLs, so it uses #/ style addresses.
const Router = import.meta.env.VITE_DEMO === 'true' ? HashRouter : BrowserRouter

/** Sends logged-out visitors to /login; optionally limits a page to certain roles. */
function Guard({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Spinner />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route element={<Guard><AppLayout /></Guard>}>
              <Route index element={<Dashboard />} />
              <Route path="profile" element={<Profile />} />

              {/* ---- modules still to be built: replace each ComingSoon with the real page ---- */}
              <Route path="projects" element={<Projects />} />
              <Route path="attendance" element={<Attendance />} />
              <Route path="leave" element={<Leave />} />
              <Route path="skills" element={<Skills />} />
              <Route path="certifications" element={<Certifications />} />
              <Route path="innovation" element={<Innovation />} />
              <Route path="events" element={<Events />} />
              <Route path="hierarchy" element={<Hierarchy />} />
              <Route path="reports" element={<Guard roles={['ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD']}><Reports /></Guard>} />

              <Route path="team" element={<Guard roles={['DIRECTOR', 'MANAGER', 'LEAD']}><UsersPage admin={false} /></Guard>} />
              <Route path="admin/users" element={<Guard roles={['ADMIN']}><UsersPage admin /></Guard>} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </AuthProvider>
    </ThemeProvider>
  )
}
