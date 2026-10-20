/** Words shown on the login page, sidebar and dashboard. Change them here, nowhere else. */
export const BRAND = {
  name: 'POCRPA',
  tagline: 'Productive today. Better tomorrow.',
  subline: 'Everything about the team, in one place.',
}

/** Questions the portal can answer - shown cycling on the login page and in the search box (Ctrl+K). */
export const ASK_EXAMPLES = [
  { q: "Who's on leave this week?", to: '/leave' },
  { q: 'Who knows Python?', to: '/skills' },
  { q: "What's happening on Friday?", to: '/events' },
  { q: 'Which certifications expire soon?', to: '/certifications' },
  { q: 'How many hours did we log?', to: '/attendance' },
  { q: 'Which ideas are being reviewed?', to: '/innovation' },
]
