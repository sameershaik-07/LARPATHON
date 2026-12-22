import { describe, expect, it } from 'vitest'
import { coachHint } from './coach'
import { initialState } from '../game/state'

describe('coachHint', () => {
  it('warns when focus is critical', () => {
    const state = { ...initialState([], 'fallback'), focus: 20, phase: 'playing' as const }
    expect(coachHint(state)?.id).toBe('low-focus')
  })

  it('returns null outside playing', () => {
    const state = { ...initialState([], 'fallback'), phase: 'over' as const }
    expect(coachHint(state)).toBeNull()
  })
})
