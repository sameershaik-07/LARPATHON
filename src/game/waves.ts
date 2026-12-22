import {
  BOSS_AT,
  WAVE_COUNT,
  WAVE_DURATION,
  type CardBase,
} from './state'

export interface WaveSpec {
  wave: number
  interval: number
  speed: number
}

export const WAVES: readonly WaveSpec[] = [
  { wave: 1, interval: 1.6, speed: 110 },
  { wave: 2, interval: 1.3, speed: 135 },
  { wave: 3, interval: 1.05, speed: 165 },
  { wave: 4, interval: 0.85, speed: 195 },
  { wave: 5, interval: 0.65, speed: 230 },
]

/** 1-based wave for a given elapsed time (clamped 1..5). */
export function waveAt(t: number): number {
  const raw = Math.floor(Math.max(0, t) / WAVE_DURATION) + 1
  return Math.min(WAVE_COUNT, Math.max(1, raw))
}

export function waveSpec(wave: number): WaveSpec {
  const idx = Math.min(WAVES.length - 1, Math.max(0, Math.floor(wave) - 1))
  const spec = WAVES[idx]
  if (!spec) throw new Error('WAVES table is empty')
  return spec
}

export function spawnInterval(wave: number): number {
  return waveSpec(wave).interval
}

export function waveSpeed(wave: number): number {
  return waveSpec(wave).speed
}

export function bossDue(elapsed: number, bossSpawned: boolean): boolean {
  return !bossSpawned && elapsed >= BOSS_AT
}

export const BOSS_BURST_SIZE = 6
export const BOSS_MIN_MUST = 2

/**
 * Pick BOSS_BURST_SIZE cards from the deck (wrapping) and guarantee at least
 * BOSS_MIN_MUST must-handle cards so the "@everyone" moment always demands Do Now / DND.
 */
export function bossPicks(
  deck: CardBase[],
  startIndex: number,
): { cards: CardBase[]; nextIndex: number } {
  if (deck.length === 0) return { cards: [], nextIndex: startIndex }
  const picks: CardBase[] = []
  let idx = startIndex
  for (let i = 0; i < BOSS_BURST_SIZE; i += 1) {
    const base = deck[idx % deck.length]
    if (base) picks.push({ ...base, id: `${base.id}-boss${i}` })
    idx += 1
  }
  let mustCount = picks.filter((c) => c.priority === 'must-handle').length
  for (let i = 0; i < picks.length && mustCount < BOSS_MIN_MUST; i += 1) {
    const p = picks[i]
    if (p && p.priority === 'can-ignore') {
      picks[i] = { ...p, priority: 'must-handle', tone: 'urgent' }
      mustCount += 1
    }
  }
  return { cards: picks, nextIndex: idx }
}
