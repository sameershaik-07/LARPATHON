import { describe, expect, it } from 'vitest'
import { WAVES, bossPicks, spawnInterval, waveAt, waveSpeed } from './waves'
import type { CardBase } from './state'

describe('waveAt', () => {
  it('maps elapsed seconds to 1-based waves at the 18 s boundaries', () => {
    expect(waveAt(0)).toBe(1)
    expect(waveAt(17.99)).toBe(1)
    expect(waveAt(18)).toBe(2)
    expect(waveAt(35.9)).toBe(2)
    expect(waveAt(36)).toBe(3)
    expect(waveAt(53.99)).toBe(3)
    expect(waveAt(54)).toBe(4)
    expect(waveAt(71.9)).toBe(4)
    expect(waveAt(72)).toBe(5)
    expect(waveAt(89)).toBe(5)
    expect(waveAt(90)).toBe(5)
    expect(waveAt(500)).toBe(5)
    expect(waveAt(-5)).toBe(1)
  })
})

describe('wave table', () => {
  it('matches the SRS §5 spawn interval and speed table', () => {
    expect(WAVES.map((w) => w.interval)).toEqual([1.6, 1.3, 1.05, 0.85, 0.65])
    expect(WAVES.map((w) => w.speed)).toEqual([110, 135, 165, 195, 230])
    for (const w of WAVES) {
      expect(spawnInterval(w.wave)).toBe(w.interval)
      expect(waveSpeed(w.wave)).toBe(w.speed)
    }
  })

  it('clamps out-of-range waves', () => {
    expect(spawnInterval(0)).toBe(1.6)
    expect(waveSpeed(99)).toBe(230)
  })
})

describe('bossPicks', () => {
  const noiseDeck: CardBase[] = Array.from({ length: 10 }, (_, i) => ({
    id: `n-${i}`,
    app: 'Discord',
    sender: 'server',
    text: 'meme',
    priority: 'can-ignore',
    tone: 'noise',
  }))

  it('returns 6 picks and guarantees at least 2 must-handle cards', () => {
    const { cards, nextIndex } = bossPicks(noiseDeck, 8)
    expect(cards).toHaveLength(6)
    expect(nextIndex).toBe(14)
    expect(cards.filter((c) => c.priority === 'must-handle').length).toBeGreaterThanOrEqual(2)
    expect(new Set(cards.map((c) => c.id)).size).toBe(6)
  })

  it('keeps existing must-handle cards without forcing extras', () => {
    const mixedDeck: CardBase[] = Array.from({ length: 6 }, (_, i) => ({
      id: `m-${i}`,
      app: 'GitHub',
      sender: 'team',
      text: 'review',
      priority: i < 3 ? 'must-handle' : 'can-ignore',
      tone: 'work',
    }))
    const { cards } = bossPicks(mixedDeck, 0)
    expect(cards).toHaveLength(6)
    expect(cards.filter((c) => c.priority === 'must-handle')).toHaveLength(3)
  })

  it('handles an empty deck safely', () => {
    expect(bossPicks([], 0)).toEqual({ cards: [], nextIndex: 0 })
  })
})
