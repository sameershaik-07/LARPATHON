// Local achievement tracking. Stored in localStorage under `tabstorm.achievements`.
// Pure-ish helpers; all storage access is guarded.

export interface Achievement {
  id: string
  title: string
  description: string
}

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'first-ship', title: 'First Ship', description: 'Ship a task before the timer runs out.' },
  { id: 'clean-inbox', title: 'Clean Inbox', description: 'Ship with zero missed pings.' },
  { id: 'combo-10', title: 'Flow State', description: 'Reach a combo streak of 10.' },
  { id: 'flow-minute', title: 'Deep Work', description: 'Spend 60 seconds in flow.' },
  { id: 'debt-free', title: 'No Snooze Debt', description: 'Ship with no snooze debt left.' },
]

const STORAGE_KEY = 'tabstorm.achievements'

function safeGet(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function safeSet(value: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // storage disabled / private mode — ignore
  }
}

export function loadUnlocked(): Set<string> {
  const raw = safeGet()
  if (!raw) return new Set()
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((x): x is string => typeof x === 'string'))
  } catch {
    return new Set()
  }
}

export function saveUnlocked(ids: readonly string[]): void {
  safeSet(JSON.stringify([...new Set(ids)]))
}

export function evaluateAchievements(hud: {
  outcome: string | null
  missed: number
  bestStreak: number
  flowSeconds: number
  debtCount: number
}): string[] {
  const out: string[] = []
  if (hud.outcome === 'shipped') out.push('first-ship')
  if (hud.outcome === 'shipped' && hud.missed === 0) out.push('clean-inbox')
  if (hud.bestStreak >= 10) out.push('combo-10')
  if (hud.flowSeconds >= 60) out.push('flow-minute')
  if (hud.outcome === 'shipped' && hud.debtCount === 0) out.push('debt-free')
  return out
}

export function mergeUnlocked(current: Set<string>, earned: readonly string[]): {
  unlocked: Set<string>
  newly: string[]
} {
  const newly: string[] = []
  const next = new Set(current)
  for (const id of earned) {
    if (!next.has(id)) {
      next.add(id)
      newly.push(id)
    }
  }
  if (newly.length > 0) saveUnlocked([...next])
  return { unlocked: next, newly }
}
