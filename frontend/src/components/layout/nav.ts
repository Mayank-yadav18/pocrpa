import {
  LayoutDashboard, Clock, CalendarOff, Radar, Award, Lightbulb, CalendarDays, Network, FolderKanban, BarChart3, Users, ShieldCheck, UserCircle,
  type LucideIcon,
} from 'lucide-react'
import type { Role } from '@/types'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  roles?: Role[]          // if omitted, everyone sees it
  soon?: boolean          // module not built yet -> shows a "Soon" tag
  group: 'Workspace' | 'Insights' | 'Administration'
}

/**
 * THE MENU. To add a new page: add a line here, then add the matching <Route> in App.tsx.
 * When a module is finished, remove its `soon: true`.
 */
export const NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, group: 'Workspace' },
  { to: '/projects', label: 'Projects', icon: FolderKanban, group: 'Workspace' },
  { to: '/attendance', label: 'Attendance', icon: Clock, group: 'Workspace' },
  { to: '/leave', label: 'Leave Planner', icon: CalendarOff, group: 'Workspace' },
  { to: '/skills', label: 'Skill Matrix', icon: Radar, group: 'Workspace' },
  { to: '/certifications', label: 'Certifications', icon: Award, group: 'Workspace' },
  { to: '/innovation', label: 'Innovation Bank', icon: Lightbulb, group: 'Workspace' },
  { to: '/events', label: 'Events', icon: CalendarDays, group: 'Workspace' },
  { to: '/hierarchy', label: 'Team Tree', icon: Network, group: 'Workspace' },
  { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['ADMIN', 'DIRECTOR', 'MANAGER', 'LEAD'], group: 'Insights' },
  { to: '/team', label: 'My Team', icon: Users, roles: ['DIRECTOR', 'MANAGER', 'LEAD'], group: 'Insights' },
  { to: '/admin/users', label: 'Users & Teams', icon: ShieldCheck, roles: ['ADMIN'], group: 'Administration' },
  { to: '/profile', label: 'My Profile', icon: UserCircle, group: 'Administration' },
]
