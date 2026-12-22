import type { GameState } from '../game/state'

export interface CoachHint {
  id: string
  text: string
  tone: 'info' | 'warn'
}

/**
 * Pure, rule-based coaching hints. No AI, no I/O. Returns at most one hint so the
 * UI can rate-limit without juggling queues.
 */
export function coachHint(state: GameState): CoachHint | null {
  if (state.phase !== 'playing') return null

  if (state.focus < 30) {
    return {
      id: 'low-focus',
      text: 'Focus is critical. Stop context-switching and hit DND (Space).',
      tone: 'warn',
    }
  }
  if (state.debt.length >= 3) {
    return {
      id: 'debt-pile',
      text: 'Snooze debt is piling up. Clear cards before they return.',
      tone: 'warn',
    }
  }
  if (state.cards.length >= MAX_HINT_CARDS && !isShieldActiveState(state)) {
    return {
      id: 'crowded',
      text: 'Three or more pings on screen. DND pauses spawns for 5s.',
      tone: 'info',
    }
  }
  if (!state.bossSpawned && state.elapsed >= 68 && state.elapsed < 72) {
    return {
      id: 'boss-soon',
      text: 'Boss burst incoming. Clear debt first, then shield.',
      tone: 'info',
    }
  }
  if (state.combo >= 9 && state.combo < 10) {
    return {
      id: 'combo-close',
      text: 'One more clean triage unlocks a 1.5x flow multiplier.',
      tone: 'info',
    }
  }
  return null
}

// Local constants to avoid importing rules (keeps this module pure and testable).
const MAX_HINT_CARDS = 3

function isShieldActiveState(state: GameState): boolean {
  return state.elapsed < state.shieldUntil
}
