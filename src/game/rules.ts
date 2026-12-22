// Pure game rules. No I/O, no timers, no DOM — everything here is unit-tested.
// Source of truth for the numbers: docs/SRS.md §4–§6 and state.ts.

import {
  ACTION_LINE_MARGIN,
  CARD_GAP,
  CARD_HEIGHT,
  COMBO_CAP,
  DEBT_LIMIT,
  DEFER_DELAY,
  DEFER_PTS,
  DIFFICULTY_CONFIG,
  DISMISS_BASE_PTS,
  DISMISS_GAIN,
  DISMISS_MISS_PENALTY,
  DND_REGEN,
  DO_NOW_BASE_PTS,
  DO_NOW_COST,
  DO_NOW_LOCK,
  DO_NOW_WASTE_EXTRA,
  FLOW_THRESHOLD,
  FOCUS_MAX,
  FOCUS_REGEN,
  LAND_PENALTY_DEBT,
  LAND_PENALTY_MUST,
  LAND_PENALTY_NORMAL,
  MAX_CARDS,
  MULT_CAP,
  PROGRESS_RATE,
  ROUND_SECONDS,
  SHIELD_COOLDOWN_MS,
  SHIELD_MS,
  createDeckCard,
  type Action,
  type Card,
  type GameState,
  type HudSnapshot,
  type Lane,
  type Outcome,
  type Priority,
} from './state'
import { bossDue, bossPicks, spawnInterval, waveAt, waveSpeed } from './waves'

export { ACTION_LINE_MARGIN }

export type StepEvent =
  | { type: 'wave'; wave: number }
  | { type: 'landed'; priority: Priority; isDebt: boolean; lane: Lane }
  | { type: 'debt-return'; lane: Lane }
  | { type: 'boss' }
  | { type: 'debt-overflow' }
  | { type: 'over'; outcome: Outcome }

export type ResolveKind =
  | 'dismiss-ok'
  | 'dismiss-miss'
  | 'do-now'
  | 'do-now-waste'
  | 'defer'
  | 'debt-warn'

export interface ResolveEvent {
  kind: ResolveKind
  lane: Lane
  cardId: string
  points: number
  focusDelta: number
}

export interface ResolveResult {
  state: GameState
  event: ResolveEvent | null
  events: StepEvent[]
}

export interface StepResult {
  state: GameState
  events: StepEvent[]
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Points multiplier from the current combo: 1 + combo/10, capped at 3. */
export function multiplier(combo: number): number {
  return Math.min(1 + Math.min(Math.max(0, combo), COMBO_CAP) / 10, MULT_CAP)
}

/** Task Progress multiplier from the current combo (flow streak). */
export function streakMult(combo: number): number {
  if (combo >= 10) return 1.5
  if (combo >= 5) return 1.25
  return 1
}

export function isShieldActive(state: GameState): boolean {
  return state.elapsed < state.shieldUntil
}

/** Deep Work Score — docs/SRS.md §6. */
export function computeScore(
  s: Pick<GameState, 'triagePoints' | 'progress' | 'bestStreak' | 'flowSeconds' | 'missed'>,
): number {
  const raw =
    s.triagePoints +
    Math.floor(s.progress) * 20 +
    s.bestStreak * 15 +
    Math.floor(s.flowSeconds) * 10 -
    s.missed * 15
  return Math.max(0, Math.round(raw))
}

/** Lowest card on screen (closest to the action line), honoring an explicit pick. */
export function getActiveCard(state: GameState): Card | null {
  if (state.cards.length === 0) return null
  if (state.activeCardId) {
    const chosen = state.cards.find((c) => c.id === state.activeCardId)
    if (chosen) return chosen
  }
  let lowest: Card | null = null
  for (const c of state.cards) {
    if (!lowest || c.y > lowest.y) lowest = c
  }
  return lowest
}

/** Tab order: lowest card first, then the next one above it, wrapping around. */
export function lowestCardInLanes(state: GameState, lanes: readonly number[]): Card | null {
  const allowed = new Set(lanes)
  const candidates = state.cards.filter((c) => allowed.has(c.lane))
  if (candidates.length === 0) return null
  let lowest: Card | null = null
  for (const c of candidates) {
    if (!lowest || c.y > lowest.y) lowest = c
  }
  return lowest
}

/** Tab order: lowest card first, then the next one above it, wrapping around. */
export function cycleActiveCard(state: GameState): string | null {
  if (state.cards.length === 0) return null
  const ordered = [...state.cards].sort((a, b) => b.y - a.y)
  const current = getActiveCard(state)
  const idx = current ? ordered.findIndex((c) => c.id === current.id) : -1
  const next = ordered[(idx + 1) % ordered.length]
  return next ? next.id : null
}

function applyOutcome(state: GameState, events: StepEvent[]): GameState {
  if (state.phase !== 'playing') return state
  let outcome: Outcome | undefined
  if (state.focus <= 0) outcome = 'burnout'
  else if (state.progress >= 100) outcome = 'shipped'
  else if (state.elapsed >= ROUND_SECONDS) outcome = 'almost'
  if (!outcome) return state
  const finished: GameState = { ...state, phase: 'over', outcome }
  finished.score = computeScore(finished)
  events.push({ type: 'over', outcome })
  return finished
}

/**
 * Apply Dismiss / Defer / Do Now to the active card.
 * Mutates nothing: returns a new state, the player-facing event and any step events (e.g. round over).
 */
export function resolve(state: GameState, action: Action): ResolveResult {
  if (state.phase !== 'playing') {
    return { state, event: null, events: [] }
  }
  const target = getActiveCard(state)
  if (!target) {
    return { state, event: null, events: [] }
  }

  const events: StepEvent[] = []
  const cfg = DIFFICULTY_CONFIG[state.difficulty]
  const activeStillExists =
    state.activeCardId !== null &&
    state.activeCardId !== target.id &&
    state.cards.some((c) => c.id === state.activeCardId)
  const next: GameState = {
    ...state,
    cards: state.cards.filter((c) => c.id !== target.id).map((c) => ({ ...c })),
    debt: state.debt.map((c) => ({ ...c })),
    activeCardId: activeStillExists ? state.activeCardId : null,
    contextSwitches: state.contextSwitches,
    dndUses: state.dndUses,
    debtCreated: state.debtCreated,
    debtReturned: state.debtReturned,
    focusSamples: state.focusSamples,
  }

  let kind: ResolveKind
  let points = 0
  let focusDelta = 0
  let combo = state.combo
  let bestStreak = state.bestStreak
  let missed = state.missed
  let handled = state.handled
  let contextSwitches = state.contextSwitches
  let debtCreated = state.debtCreated

  const bumpCombo = () => {
    combo = Math.min(combo + 1, COMBO_CAP)
    bestStreak = Math.max(bestStreak, combo)
  }

  // Re-deferring a debt card is not allowed: it auto-resolves as Do Now.
  const effectiveAction: Action = action === 'defer' && target.isDebt ? 'do-now' : action

  if (effectiveAction === 'dismiss') {
    if (target.priority === 'can-ignore') {
      kind = 'dismiss-ok'
      focusDelta = DISMISS_GAIN
      points = Math.round(DISMISS_BASE_PTS * multiplier(state.combo))
      bumpCombo()
    } else {
      kind = 'dismiss-miss'
      focusDelta = -DISMISS_MISS_PENALTY
      missed += 1
      combo = 0
    }
  } else if (effectiveAction === 'defer') {
    kind = 'defer'
    points = DEFER_PTS
    next.debt.push({ ...target, isDebt: true, reenterAt: state.elapsed + DEFER_DELAY * cfg.debtDelay })
    debtCreated += 1
  } else {
    // do-now (also debt auto Do Now)
    contextSwitches += 1
    next.pendingDoNowUntil = state.elapsed + DO_NOW_LOCK
    if (target.priority === 'must-handle') {
      kind = 'do-now'
      focusDelta = -DO_NOW_COST
      points = Math.round(DO_NOW_BASE_PTS * multiplier(state.combo))
      bumpCombo()
      handled += 1
    } else {
      kind = 'do-now-waste'
      focusDelta = -(DO_NOW_COST + DO_NOW_WASTE_EXTRA)
      combo = 0
    }
  }

  next.focus = clamp(state.focus + focusDelta, 0, FOCUS_MAX)
  next.triagePoints = state.triagePoints + points
  next.combo = combo
  next.bestStreak = bestStreak
  next.missed = missed
  next.handled = handled
  next.contextSwitches = contextSwitches
  next.debtCreated = debtCreated

  const event: ResolveEvent = {
    kind,
    lane: target.lane,
    cardId: target.id,
    points,
    focusDelta,
  }
  if (kind === 'defer' && next.debt.length >= DEBT_LIMIT) {
    events.push({ type: 'debt-overflow' })
  }

  const finished = applyOutcome(next, events)
  finished.score = computeScore(finished)
  return { state: finished, event, events }
}

/** Activate the DND Shield: 3 charges, 5 s uptime, 10 s cooldown from activation. */
export function activateShield(state: GameState): { state: GameState; activated: boolean } {
  if (state.phase !== 'playing') return { state, activated: false }
  if (state.shieldCharges <= 0) return { state, activated: false }
  if (state.elapsed < state.shieldCooldownUntil) return { state, activated: false }
  if (state.elapsed < state.shieldUntil) return { state, activated: false }
  return {
    state: {
      ...state,
      shieldCharges: state.shieldCharges - 1,
      shieldUntil: state.elapsed + SHIELD_MS / 1000,
      shieldCooldownUntil: state.elapsed + SHIELD_COOLDOWN_MS / 1000,
      dndUses: state.dndUses + 1,
    },
    activated: true,
  }
}

/**
 * Advance the simulation by one fixed tick (1/60 s).
 * Order: clock → regen → spawns → boss → debt re-entry → card movement/landing → progress → outcome.
 */
export function step(
  state: GameState,
  dt: number,
  actionLineY: number,
  rng: () => number = Math.random,
): StepResult {
  if (state.phase !== 'playing') return { state, events: [] }

  const events: StepEvent[] = []
  const next: GameState = {
    ...state,
    cards: state.cards.map((c) => ({ ...c })),
    debt: state.debt.map((c) => ({ ...c })),
    contextSwitches: state.contextSwitches,
    dndUses: state.dndUses,
    debtCreated: state.debtCreated,
    debtReturned: state.debtReturned,
    focusSamples: [...state.focusSamples],
    rngState: state.rngState,
    director: state.director,
  }

  const cfg = DIFFICULTY_CONFIG[state.difficulty]

  const director: 'calm' | 'normal' | 'intense' =
    state.focus < 40 || state.missed >= 4
      ? 'calm'
      : state.focus > 75 && state.combo >= 5 && state.missed <= 1
        ? 'intense'
        : 'normal'
  next.director = director
  const dir =
    director === 'calm'
      ? { spawn: 1.15, speed: 0.9, progress: 1.05, focus: 1.1 }
      : director === 'intense'
        ? { spawn: 0.85, speed: 1.1, progress: 0.95, focus: 0.95 }
        : { spawn: 1, speed: 1, progress: 1, focus: 1 }

  // Seeded RNG, unless caller overrides (tests).
  let rngState = state.rngState
  const seeded = (): number => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0
    return rngState / 0x100000000
  }
  const random = rng === Math.random ? seeded : rng

  const elapsed = state.elapsed + dt
  next.elapsed = elapsed

  const wave = waveAt(elapsed)
  if (wave > state.wave) {
    next.wave = wave
    events.push({ type: 'wave', wave })
  }

  const shielded = elapsed < state.shieldUntil

  // Focus regeneration
  let focus = clamp(
    state.focus + (shielded ? DND_REGEN * cfg.focusRegen : FOCUS_REGEN * cfg.focusRegen) * dt,
    0,
    FOCUS_MAX,
  )

  // Task Progress only moves in flow (focus at the start of the tick >= 50) and when not
  // context-switching after a Do Now.
  let progress = state.progress
  let flowSeconds = state.flowSeconds
  if (state.focus >= FLOW_THRESHOLD && elapsed >= state.pendingDoNowUntil) {
    progress = clamp(progress + PROGRESS_RATE * cfg.progress * streakMult(state.combo) * dt, 0, 100)
    flowSeconds += dt
  }
  next.progress = progress
  next.flowSeconds = flowSeconds

  // Regular spawns (stopped while DND is active)
  if (!shielded) {
    let spawnTimer = state.spawnTimer - dt
    const interval = spawnInterval(wave) * cfg.spawnInterval * dir.spawn
    while (spawnTimer <= 0) {
      if (next.cards.length < MAX_CARDS && next.deck.length > 0) {
        const base = next.deck[next.deckIndex % next.deck.length]
        if (base) {
          const lane = Math.min(2, Math.floor(random() * 3)) as Lane
          const cycle = Math.floor(next.deckIndex / next.deck.length)
          next.cards.push(
            createDeckCard(base, lane, waveSpeed(wave) * cfg.speed * dir.speed, {
              idSuffix: cycle > 0 ? `-c${cycle + 1}` : undefined,
            }),
          )
          next.deckIndex += 1
        }
      }
      spawnTimer += interval
      if (next.cards.length >= MAX_CARDS) break
    }
    next.spawnTimer = spawnTimer

    // "@everyone" boss burst once at t = BOSS_AT
    if (bossDue(elapsed, state.bossSpawned)) {
      const burst = bossPicks(next.deck, next.deckIndex)
      burst.cards.forEach((pick, i) => {
        if (next.cards.length >= MAX_CARDS) return
        const lane = (i % 3) as Lane
        const row = Math.floor(i / 3)
        next.cards.push(
          createDeckCard(pick, lane, waveSpeed(wave) * cfg.speed * dir.speed, {
            y: -CARD_HEIGHT - row * CARD_GAP,
          }),
        )
      })
      next.deckIndex = burst.nextIndex
      next.bossSpawned = true
      events.push({ type: 'boss' })
    }

    // Snooze Debt returns as two stacked debt cards
    if (next.debt.length > 0) {
      const remaining: Card[] = []
      for (const debtCard of next.debt) {
        if (debtCard.reenterAt !== undefined && debtCard.reenterAt <= elapsed) {
          // Debt returns as a stacked pair; hold it in the queue if the screen is full.
          if (next.cards.length + 2 > MAX_CARDS) {
            remaining.push(debtCard)
            continue
          }
          const speed = waveSpeed(wave) * cfg.speed * dir.speed
          next.cards.push(
            createDeckCard(debtCard, debtCard.lane, speed, {
              isDebt: true,
              y: -CARD_HEIGHT,
              idSuffix: '-r1',
            }),
            createDeckCard(debtCard, debtCard.lane, speed, {
              isDebt: true,
              y: -CARD_HEIGHT - CARD_GAP,
              idSuffix: '-r2',
            }),
          )
          events.push({ type: 'debt-return', lane: debtCard.lane })
          next.debtReturned += 1
        } else {
          remaining.push(debtCard)
        }
      }
      next.debt = remaining
    }
  }

  // Move cards and handle landing
  let combo = state.combo
  const survivors: Card[] = []
  for (const card of next.cards) {
    card.y += card.speed * dt
    if (card.y >= actionLineY) {
      const penalty = card.isDebt
        ? LAND_PENALTY_DEBT
        : card.priority === 'must-handle'
          ? LAND_PENALTY_MUST
          : LAND_PENALTY_NORMAL
      focus = clamp(focus - penalty, 0, FOCUS_MAX)
      combo = 0
      events.push({
        type: 'landed',
        priority: card.priority,
        isDebt: card.isDebt,
        lane: card.lane,
      })
    } else {
      survivors.push(card)
    }
  }
  next.cards = survivors
  next.focus = focus
  next.combo = combo
  next.rngState = rngState
  if (Math.floor(elapsed) > Math.floor(state.elapsed) && next.focusSamples.length < 95) {
    next.focusSamples.push(Math.round(focus))
  }

  if (next.activeCardId && !next.cards.some((c) => c.id === next.activeCardId)) {
    next.activeCardId = null
  }

  next.score = computeScore(next)
  const finished = applyOutcome(next, events)
  finished.score = computeScore(finished)
  return { state: finished, events }
}

/** Snapshot consumed by the React HUD at 10 Hz. */
export function snapshot(state: GameState): HudSnapshot {
  return {
    phase: state.phase,
    outcome: state.outcome,
    elapsed: state.elapsed,
    timeLeft: Math.max(0, ROUND_SECONDS - state.elapsed),
    focus: state.focus,
    progress: state.progress,
    wave: state.wave,
    combo: state.combo,
    bestStreak: state.bestStreak,
    score: computeScore(state),
    missed: state.missed,
    flowSeconds: state.flowSeconds,
    handled: state.handled,
    shieldCharges: state.shieldCharges,
    shieldActive: isShieldActive(state),
    shieldCooldownLeft: Math.max(0, state.shieldCooldownUntil - state.elapsed),
    deckSource: state.deckSource,
    debtCount: state.debt.length,
    activeCardId: state.activeCardId,
    contextSwitches: state.contextSwitches,
    dndUses: state.dndUses,
    debtCreated: state.debtCreated,
    debtReturned: state.debtReturned,
    focusSamples: state.focusSamples,
  }
}
