// Tiny, safe vibration helper for mobile feedback. Never throws and no-ops on desktop.
export function vibrate(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern)
    }
  } catch {
    // vibration unsupported or blocked — ignore
  }
}
