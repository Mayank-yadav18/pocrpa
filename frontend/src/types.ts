// Shapes of the data coming from the backend. Keep in sync with backend UserDtos.java.

export type Role = 'ADMIN' | 'DIRECTOR' | 'MANAGER' | 'LEAD' | 'INDIVIDUAL_CONTRIBUTOR'

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Admin',
  DIRECTOR: 'Director',
  MANAGER: 'Manager',
  LEAD: 'Lead',
  INDIVIDUAL_CONTRIBUTOR: 'Individual Contributor',
}

export interface User {
  id: number
  employeeId: string
  fullName: string
  email: string
  role: Role
  designation?: string
  teamId?: number
  teamName?: string
  managerId?: number
  managerName?: string
  aboutMe?: string
  photoUrl?: string
  status: 'ACTIVE' | 'INACTIVE'
  workStatus: 'AVAILABLE' | 'LEAVE' | 'OOO'
  leaveBalance: number
}

export interface Team {
  id: number
  name: string
  description?: string
  memberCount: number
}

export interface LoginResponse {
  token: string
  expiresInSeconds: number
  user: User
}

export interface DashboardSummary {
  workStatus: string
  leaveBalance: number
  teamSize: number
  visiblePeople: number
  hoursThisWeek: number
  pendingApprovals: number
  skillScore: number
  certCount: number
  certAttention: number
}

// ---------- Attendance ----------
export type ActivityType = 'WORK' | 'MEETING' | 'TRAINING' | 'BREAK'
export type WorkMode = 'OFFICE' | 'HOME'

export const ACTIVITY_LABEL: Record<ActivityType, string> = { WORK: 'Work', MEETING: 'Meeting', TRAINING: 'Training', BREAK: 'Break' }

export interface AttendanceEntry {
  id: number
  userId: number
  workDate: string
  startTime: string
  endTime: string
  activityType: ActivityType
  workMode: WorkMode
  remarks?: string
  hours: number
}

export interface TeamRow {
  userId: number
  fullName: string
  designation?: string
  workHours: number
  meetingHours: number
  trainingHours: number
  breakHours: number
  productiveHours: number
  expectedHours: number
  utilizationPercent: number
}

export interface TeamAttendance {
  from: string
  to: string
  rows: TeamRow[]
  daily: { date: string; hours: number }[]
  teamProductiveHours: number
  teamExpectedHours: number
  teamUtilizationPercent: number
}

// ---------- Leave ----------
export type LeaveType = 'ANNUAL' | 'SICK' | 'CASUAL' | 'COMP_OFF' | 'OTHER'
export type LeaveStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED'

export const LEAVE_TYPE_LABEL: Record<LeaveType, string> = {
  ANNUAL: 'Annual leave', SICK: 'Sick leave', CASUAL: 'Casual leave', COMP_OFF: 'Comp-off', OTHER: 'Out of office',
}

export interface LeaveRequest {
  id: number
  userId: number
  userName: string
  startDate: string
  endDate: string
  days: number
  leaveType: LeaveType
  reason?: string
  status: LeaveStatus
  reviewedByName?: string
  reviewComment?: string
  reviewedAt?: string
  createdAt: string
}

export interface Holiday { id: number; date: string; name: string }

export interface CalendarLeave {
  id: number
  userId: number
  userName: string
  startDate: string
  endDate: string
  leaveType: LeaveType
  status: LeaveStatus
  mine: boolean
}

export interface LeaveCalendar { holidays: Holiday[]; leaves: CalendarLeave[] }

// ---------- Skills ----------
export const LEVEL_LABEL = ['Not rated', 'Beginner', 'Intermediate', 'Advanced', 'Expert'] as const

export interface SkillRow {
  skillId: number
  skillName: string
  categoryId: number
  categoryName: string
  level: number
  targetLevel?: number
  updatedAt?: string
}
export interface CategoryScore { categoryId: number; category: string; score: number }
export interface SkillProfile { userId: number; fullName: string; skills: SkillRow[]; categories: CategoryScore[]; overallScore: number }
export interface SkillCategory { id: number; name: string; kind: 'TECHNICAL' | 'BEHAVIORAL'; skills: { id: number; name: string }[] }
export interface MatrixPerson { userId: number; fullName: string; designation?: string; levels: Record<string, number>; overallScore: number }
export interface GapRow { skillId: number; skillName: string; categoryName: string; targetLevel: number; peopleBelow: number; peopleTotal: number; averageLevel: number }
export interface SkillMatrix { catalog: SkillCategory[]; people: MatrixPerson[]; gaps: GapRow[] }
export interface SkillTarget { teamId: number; teamName: string; skillId: number; skillName: string; targetLevel: number }

export interface AssessmentSummary {
  id: number; title: string; description?: string; skillId: number; skillName: string
  questionCount: number; passPercent: number; durationMinutes: number
  bestScore?: number; passed: boolean; lastTaken?: string; createdByName?: string
}
export interface AssessmentPaper {
  id: number; title: string; description?: string; skillName: string; passPercent: number; durationMinutes: number
  questions: { id: number; text: string; options: { id: number; text: string }[] }[]
}
export interface AttemptResult { scorePercent: number; passed: boolean; correct: number; total: number; passPercent: number; newLevel: number; levelRaised: boolean }
export interface AttemptRow { attemptId: number; userId: number; userName: string; assessmentTitle: string; skillName: string; scorePercent: number; passed: boolean; takenAt: string }

// ---------- Certifications ----------
export type CertStatus = 'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'NO_EXPIRY'
export interface Certification {
  id: number; userId: number; userName: string; name: string; provider: string
  completionDate: string; expiryDate?: string; categoryId?: number; categoryName?: string
  hasFile: boolean; fileName?: string; status: CertStatus; daysToExpiry?: number
}

// ---------- Innovation bank ----------
export type IdeaStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'IMPLEMENTED' | 'REJECTED'
export const IDEA_STATUS_LABEL: Record<IdeaStatus, string> = { SUBMITTED: 'Submitted', UNDER_REVIEW: 'Under review', APPROVED: 'Approved', IMPLEMENTED: 'Implemented', REJECTED: 'Rejected' }
export interface Idea {
  id: number; title: string; problem: string; solution: string; benefits?: string; estimatedSavings: number; technology?: string
  status: IdeaStatus; submittedBy: number; submittedByName: string; createdAt: string; updatedAt: string
  attachments: { id: number; fileName: string }[]
  history?: { fromStatus?: string; toStatus: string; changedByName?: string; comment?: string; changedAt: string }[]
}
export interface IdeaStats { byStatus: { status: IdeaStatus; count: number }[]; savingsApproved: number; savingsImplemented: number; total: number }

// ---------- Events ----------
export type EventCategory = 'FRIDAY_FUN' | 'TECHNICAL_SESSION' | 'LEARNING' | 'SPORTS' | 'CULTURAL' | 'TEAM_OUTING'
export const EVENT_CATEGORY_LABEL: Record<EventCategory, string> = {
  FRIDAY_FUN: 'Friday fun', TECHNICAL_SESSION: 'Technical session', LEARNING: 'Learning', SPORTS: 'Sports', CULTURAL: 'Cultural', TEAM_OUTING: 'Team outing',
}
export type Rsvp = 'GOING' | 'MAYBE' | 'NOT_GOING'
export interface EventItem {
  id: number; title: string; category: EventCategory; description?: string; location?: string
  startAt: string; endAt: string; remindMinutesBefore: number; createdBy?: number; createdByName?: string
  going: number; maybe: number; myResponse?: Rsvp; posterUrl?: string
}
export interface Attendee { userId: number; fullName: string; response: Rsvp }

// ---------- Notifications ----------
export interface AppNotification { id: number; title: string; message?: string; link?: string; read: boolean; createdAt: string }

// ---------- Birthdays and team tree ----------
export interface BirthdayListEntry { id: number; fullName: string; month: number; day: number }
export interface Birthday { userId: number; fullName: string; designation?: string; teamName?: string; photoUrl?: string; month: number; day: number }
export interface OrgNode { id: number; fullName: string; designation?: string; role: Role; managerId?: number; teamName?: string; photoUrl?: string }

// ---------- Projects ----------
export type ProjectStage = 'INTAKE' | 'DESIGN' | 'BUILD' | 'UAT' | 'LIVE'
export type ProjectStatus = 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED'
export type ProjectHealth = 'GREEN' | 'AMBER' | 'RED'
export type ProjectPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'

export const STAGES: ProjectStage[] = ['INTAKE', 'DESIGN', 'BUILD', 'UAT', 'LIVE']
export const STAGE_LABEL: Record<ProjectStage, string> = { INTAKE: 'Intake', DESIGN: 'Design', BUILD: 'Build', UAT: 'UAT', LIVE: 'Live' }
export const STATUS_LABEL: Record<ProjectStatus, string> = { ACTIVE: 'Active', ON_HOLD: 'On hold', COMPLETED: 'Completed', CANCELLED: 'Cancelled' }
export const HEALTH_LABEL: Record<ProjectHealth, string> = { GREEN: 'On track', AMBER: 'At risk', RED: 'Off track' }
export const PRIORITY_LABEL: Record<ProjectPriority, string> = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', CRITICAL: 'Critical' }

export interface ProjectMember {
  allocationId: number
  userId: number
  fullName: string
  photoUrl?: string
  roleOnProject?: string
  allocationPct: number
  startDate: string
  endDate?: string
}

export type DevSubstage = 'PLANNING' | 'CODING' | 'REVIEW' | 'TESTING' | 'READY'
export const DEV_STEPS: DevSubstage[] = ['PLANNING', 'CODING', 'REVIEW', 'TESTING', 'READY']
export const DEV_LABEL: Record<DevSubstage, string> = { PLANNING: 'Planning', CODING: 'Coding', REVIEW: 'Code review', TESTING: 'Testing', READY: 'Ready for UAT' }
export type IssueKind = 'BLOCKER' | 'CHALLENGE'
export type IssueStatus = 'OPEN' | 'MITIGATING' | 'RESOLVED'
export const ISSUE_STATUS_LABEL: Record<IssueStatus, string> = { OPEN: 'Open', MITIGATING: 'Being mitigated', RESOLVED: 'Resolved' }

export interface PersonRef { id: number; fullName: string; role: Role; photoUrl?: string }

export interface Project {
  id: number
  code: string
  name: string
  client?: string
  description?: string
  ownerId?: number
  ownerName?: string
  ownerManagerName?: string
  status: ProjectStatus
  stage: ProjectStage
  health: ProjectHealth
  priority: ProjectPriority
  startDate?: string
  targetDate?: string
  progressPct: number
  primaryDeveloper?: PersonRef
  devSubstage?: DevSubstage
  openBlockers: number
  openChallenges: number
  topCriticality?: ProjectPriority
  lastReportAt?: string
  team: ProjectMember[]
  canEdit: boolean
}

export interface ProjectIssue {
  id: number
  projectId: number
  projectCode: string
  projectName: string
  kind: IssueKind
  title: string
  description?: string
  criticality: ProjectPriority
  status: IssueStatus
  ownerId?: number
  ownerName?: string
  ask?: string
  raisedByName?: string
  raisedAt: string
  resolvedAt?: string
  resolutionNote?: string
}

export interface ProjectReport {
  id: number
  kind: 'STATUS' | 'DEV'
  authorName?: string
  createdAt: string
  stage: ProjectStage
  devSubstage?: DevSubstage
  health: ProjectHealth
  progressPct: number
  summary?: string
  accomplishments?: string
  nextSteps?: string
}

export interface ProjectUpdate {
  id: number
  authorName?: string
  note?: string
  progressPct?: number
  health?: ProjectHealth
  stage?: ProjectStage
  createdAt: string
}

export interface ProjectDetail { project: Project; updates: ProjectUpdate[]; chain: PersonRef[]; reports: ProjectReport[]; issues: ProjectIssue[] }

export interface ResourceAssignment { projectId: number; projectCode: string; projectName: string; allocationPct: number; roleOnProject?: string }
export interface Resource {
  userId: number
  fullName: string
  photoUrl?: string
  designation?: string
  role: Role
  totalPct: number
  assignments: ResourceAssignment[]
}
