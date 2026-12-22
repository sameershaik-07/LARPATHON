// localStorage persistence: only two keys ever exist (tabstorm.muted, tabstorm.best).

const MUTED_KEY = 'tabstorm.muted'
const BEST_KEY = 'tabstorm.best'

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // storage disabled / private mode — ignore
  }
}

export function getStoredMuted(): boolean {
  return safeGet(MUTED_KEY) === '1'
}

export function setStoredMuted(muted: boolean): void {
  safeSet(MUTED_KEY, muted ? '1' : '0')
}

export function getStoredBest(): number {
  const raw = Number(safeGet(BEST_KEY))
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0
}

export function setStoredBest(score: number): void {
  safeSet(BEST_KEY, String(Math.max(0, Math.floor(score))))
}
