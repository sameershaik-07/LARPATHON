export type Difficulty = 'student' | 'deadline' | 'crunch'

export interface GameSettings {
  difficulty: Difficulty
  reducedMotion: boolean
  colorblind: boolean
  oneHanded: boolean
  coachHints: boolean
  customInbox: string
  notifications: boolean
  dailyChallenge: boolean
  coop: boolean
  locale: 'en' | 'hi'
  screenReader: boolean
  aiInbox: boolean
}

const KEY = 'tabstorm.settings'

const DEFAULTS: GameSettings = {
  difficulty: 'student',
  reducedMotion: false,
  colorblind: false,
  oneHanded: false,
  coachHints: true,
  customInbox: '',
  notifications: false,
  dailyChallenge: false,
  coop: false,
  locale: 'en',
  screenReader: false,
  aiInbox: false,
}

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return { ...DEFAULTS }
    const parsed = JSON.parse(raw) as Partial<GameSettings>
    return { ...DEFAULTS, ...parsed }
  } catch {
    return { ...DEFAULTS }
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // ignore
  }
}
