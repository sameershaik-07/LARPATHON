// Shared types, tunable constants and initial state for TABSTORM.
// `api/ai.ts` imports types from this file (type-only); keep it free of browser APIs.

export const APP_NAMES = [
  'WhatsApp',
  'Discord',
  'Instagram',
  'Gmail',
  'GitHub',
  'Calendar',
  'Slack',
  'LinkedIn',
] as const

export type AppName = (typeof APP_NAMES)[number]
export type Priority = 'must-handle' | 'can-ignore'
export type Tone = 'urgent' | 'work' | 'social' | 'noise'
export type Action = 'dismiss' | 'defer' | 'do-now'
export type Phase = 'start' | 'playing' | 'paused' | 'over'
export type Outcome = 'shipped' | 'burnout' | 'almost'
export type DeckSource = 'ai' | 'fallback'
export type Difficulty = 'student' | 'deadline' | 'crunch'
export type Director = 'calm' | 'normal' | 'intense'

export type Lane = 0 | 1 | 2

export const PRIORITIES: readonly Priority[] = ['must-handle', 'can-ignore']
export const TONES: readonly Tone[] = ['urgent', 'work', 'social', 'noise']

export const APP_COLORS: Record<AppName, string> = {
  WhatsApp: '#25D366',
  Discord: '#818CF8',
  Instagram: '#F472B6',
  Gmail: '#F87171',
  GitHub: '#CBD5E1',
  Calendar: '#FBBF24',
  Slack: '#C084FC',
  LinkedIn: '#60A5FA',
}

/** Wire shape for one notification card (what /api/ai returns). */
export interface CardBase {
  id: string
  app: AppName
  sender: string
  text: string
  priority: Priority
  tone: Tone
}

/** A card falling on the canvas. */
export interface Card extends CardBase {
  lane: Lane
  y: number
  speed: number
  isDebt: boolean
  /** Epoch (state.elapsed seconds) when a deferred card returns; only on `debt` entries. */
  reenterAt?: number
}

export interface DeckResponse {
  cards: CardBase[]
  source: DeckSource
  generatedAt: number
}

export interface GameState {
  phase: Phase
  elapsed: number
  focus: number
  progress: number
  cards: Card[]
  debt: Card[]
  activeCardId: string | null
  combo: number
  bestStreak: number
  score: number
  triagePoints: number
  missed: number
  flowSeconds: number
  handled: number
  shieldCharges: number
  shieldUntil: number
  shieldCooldownUntil: number
  pendingDoNowUntil: number
  wave: number
  deckSource: DeckSource
  outcome?: Outcome
  deck: CardBase[]
  deckIndex: number
  spawnTimer: number
  bossSpawned: boolean
  difficulty: Difficulty
  seed: number
  rngState: number
  director: Director
  contextSwitches: number
  dndUses: number
  debtCreated: number
  debtReturned: number
  focusSamples: number[]
}

export interface HudSnapshot {
  phase: Phase
  outcome?: Outcome
  elapsed: number
  timeLeft: number
  focus: number
  progress: number
  wave: number
  combo: number
  bestStreak: number
  score: number
  missed: number
  flowSeconds: number
  handled: number
  shieldCharges: number
  shieldActive: boolean
  shieldCooldownLeft: number
  deckSource: DeckSource
  debtCount: number
  activeCardId: string | null
  contextSwitches: number
  dndUses: number
  debtCreated: number
  debtReturned: number
  focusSamples: number[]
}

// ---------------------------------------------------------------------------
// Tunable constants — source of truth is docs/SRS.md §4. Change both together.
// ---------------------------------------------------------------------------

export const ROUND_SECONDS = 90
export const FOCUS_MAX = 100
export const FOCUS_START = 100
export const FOCUS_REGEN = 1.5
export const DND_REGEN = 6
export const PROGRESS_RATE = 1.6
export const FLOW_THRESHOLD = 50
export const LAND_PENALTY_NORMAL = 8
export const LAND_PENALTY_MUST = 14
export const LAND_PENALTY_DEBT = 12
export const DISMISS_GAIN = 2
export const DISMISS_BASE_PTS = 10
export const DISMISS_MISS_PENALTY = 12
export const DO_NOW_COST = 12
export const DO_NOW_WASTE_EXTRA = 4
export const DO_NOW_BASE_PTS = 25
export const DO_NOW_LOCK = 1.2
export const DEFER_PTS = 5
export const DEFER_DELAY = 8
export const DEBT_LIMIT = 6
export const SHIELD_CHARGES = 3
export const SHIELD_MS = 5000
export const SHIELD_COOLDOWN_MS = 10000
export const COMBO_CAP = 20
export const MULT_CAP = 3
export const ACTION_LINE_MARGIN = 90
export const STEP = 1 / 60
export const MAX_FRAME_DELTA = 0.25
export const HUD_HZ = 10
export const MAX_CARDS = 12
export const SPAWN_FIRST_DELAY = 0.6

export interface DifficultyConfig {
  spawnInterval: number
  speed: number
  focusRegen: number
  progress: number
  debtDelay: number
  shieldCharges: number
}

export const DIFFICULTY_CONFIG: Record<Difficulty, DifficultyConfig> = {
  student: { spawnInterval: 1, speed: 1, focusRegen: 1, progress: 1, debtDelay: 1, shieldCharges: 3 },
  deadline: { spawnInterval: 0.85, speed: 1.15, focusRegen: 0.9, progress: 0.95, debtDelay: 0.9, shieldCharges: 2 },
  crunch: { spawnInterval: 0.7, speed: 1.3, focusRegen: 0.8, progress: 0.9, debtDelay: 0.8, shieldCharges: 2 },
}
export const WAVE_COUNT = 5
export const WAVE_DURATION = 18
export const BOSS_AT = 72
export const CARD_HEIGHT = 76
export const CARD_GAP = 86

/** Y coordinate (CSS px) of the action line for a given canvas height. */
export function actionLineY(canvasHeight: number): number {
  return Math.max(160, canvasHeight - ACTION_LINE_MARGIN)
}

export function isAppName(value: unknown): value is AppName {
  return typeof value === 'string' && (APP_NAMES as readonly string[]).includes(value)
}

export function isPriority(value: unknown): value is Priority {
  return value === 'must-handle' || value === 'can-ignore'
}

export function isTone(value: unknown): value is Tone {
  return value === 'urgent' || value === 'work' || value === 'social' || value === 'noise'
}

export function createDeckCard(
  base: CardBase,
  lane: Lane,
  speed: number,
  opts: { isDebt?: boolean; y?: number; idSuffix?: string } = {},
): Card {
  return {
    ...base,
    id: opts.idSuffix ? `${base.id}${opts.idSuffix}` : base.id,
    lane,
    y: opts.y ?? -CARD_HEIGHT,
    speed,
    isDebt: opts.isDebt ?? false,
  }
}

export function initialState(
  deck: CardBase[],
  deckSource: DeckSource,
  difficulty: Difficulty = 'student',
  seed: number = 0,
): GameState {
  const cfg = DIFFICULTY_CONFIG[difficulty]
  return {
    phase: 'playing',
    elapsed: 0,
    focus: FOCUS_START,
    progress: 0,
    cards: [],
    debt: [],
    activeCardId: null,
    combo: 0,
    bestStreak: 0,
    score: 0,
    triagePoints: 0,
    missed: 0,
    flowSeconds: 0,
    handled: 0,
    shieldCharges: cfg.shieldCharges,
    shieldUntil: 0,
    shieldCooldownUntil: 0,
    pendingDoNowUntil: 0,
    wave: 1,
    deckSource,
    deck: [...deck],
    deckIndex: 0,
    spawnTimer: SPAWN_FIRST_DELAY,
    bossSpawned: false,
    difficulty,
    seed,
    rngState: seed || 1,
    director: 'normal',
    contextSwitches: 0,
    dndUses: 0,
    debtCreated: 0,
    debtReturned: 0,
    focusSamples: [],
  }
}

/** A not-yet-started shell for the idle canvas behind the Start / Game Over overlays. */
export function idleState(deck: CardBase[] = [], deckSource: DeckSource = 'fallback'): GameState {
  return {
    ...initialState(deck, deckSource),
    phase: 'start',
    deck: [...deck],
  }
}
