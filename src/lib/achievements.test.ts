import { describe, expect, it } from 'vitest'
import { evaluateAchievements } from './achievements'

describe('evaluateAchievements', () => {
  it('unlocks shipped, clean inbox, flow and debt-free together', () => {
    expect(
      evaluateAchievements({
        outcome: 'shipped',
        missed: 0,
        bestStreak: 10,
        flowSeconds: 60,
        debtCount: 0,
      }),
    ).toEqual(['first-ship', 'clean-inbox', 'combo-10', 'flow-minute', 'debt-free'])
  })

  it('does not unlock shipped achievements on burnout', () => {
    expect(
      evaluateAchievements({
        outcome: 'burnout',
        missed: 0,
        bestStreak: 10,
        flowSeconds: 60,
        debtCount: 0,
      }),
    ).toEqual(['combo-10', 'flow-minute'])
  })
})
