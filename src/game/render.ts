// Canvas renderer + transient visual FX (particles, shake, banner).
// Pure drawing: reads GameState, never mutates it.

import {
  ACTION_LINE_MARGIN,
  APP_COLORS,
  CARD_HEIGHT,
  type Card,
  type GameState,
  type Lane,
} from './state'
import { isShieldActive } from './rules'

const BG = '#070B14'
const PANEL = '#111A2B'
const CYAN = '#22D3EE'
const AMBER = '#FBBF24'
const ROSE = '#FB7185'
const TEXT = '#E2E8F0'
const MUTED = '#94A3B8'

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  color: string
  size: number
}

let lastW = 0
let lastH = 0
let lastNow = 0
let particles: Particle[] = []
let scorePops: { x: number; y: number; vy: number; life: number; maxLife: number; text: string; color: string }[] = []
let shakeUntil = 0
let shakeMag = 0
let bannerText = ''
let bannerStart = 0
let bannerUntil = 0

export function cardRect(card: Pick<Card, 'lane' | 'y'>, canvasWidth: number): {
  x: number
  y: number
  w: number
  h: number
} {
  const laneW = canvasWidth / 3
  const w = Math.max(72, Math.min(laneW - 14, 176))
  const x = card.lane * laneW + (laneW - w) / 2
  return { x, y: card.y, w, h: CARD_HEIGHT }
}

export function laneCenterX(lane: Lane): number {
  return (lane + 0.5) * (lastW / 3)
}

/** Burst of particles at a lane's action-line area. */
export function fxBurst(lane: Lane, color: string, count = 8): void {
  const x = laneCenterX(lane)
  const y = Math.max(40, lastH - ACTION_LINE_MARGIN - 28)
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.6
    const speed = 70 + Math.random() * 140
    const life = 0.32 + Math.random() * 0.22
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      life,
      maxLife: life,
      color,
      size: 2.5 + Math.random() * 3,
    })
  }
  if (particles.length > 220) particles = particles.slice(particles.length - 220)
}

export function fxShake(mag = 6): void {
  const now = typeof performance !== 'undefined' ? performance.now() : 0
  shakeMag = Math.max(shakeMag, mag)
  shakeUntil = Math.max(shakeUntil, now + 180)
}

export function fxBanner(text: string, durationMs = 1200): void {
  const now = typeof performance !== 'undefined' ? performance.now() : 0
  bannerText = text
  bannerStart = now
  bannerUntil = now + durationMs
}

export function fxClear(): void {
  particles = []
  scorePops = []
  bannerText = ''
  bannerStart = 0
  bannerUntil = 0
  shakeUntil = 0
  shakeMag = 0
}

/** Floating score pop at a lane's action-line area. */
export function fxScorePop(lane: Lane, text: string, color: string): void {
  const x = laneCenterX(lane)
  const y = Math.max(40, lastH - ACTION_LINE_MARGIN - 18)
  scorePops.push({ x, y, vy: -90, life: 0.72, maxLife: 0.72, text, color })
  if (scorePops.length > 32) scorePops = scorePops.slice(scorePops.length - 32)
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(' ')
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate
    } else {
      lines.push(current)
      current = word
      if (lines.length === maxLines) break
    }
  }
  if (lines.length < maxLines && current) lines.push(current)

  // If we ran out of lines while words remain, ellipsize the last visible line.
  const consumed = lines.join(' ').split(' ').length
  if (consumed < words.length && lines.length > 0) {
    let last = lines[lines.length - 1] ?? ''
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1)
    }
    lines[lines.length - 1] = `${last}…`
  }
  return lines
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  card: Card,
  active: boolean,
  nowMs: number,
  canvasWidth: number,
): void {
  const rect = cardRect(card, canvasWidth)
  if (rect.y > lastH + 40 || rect.y + rect.h < -60) return

  const entrance = Math.min(1, Math.max(0, (rect.y + 40) / 40))
  const narrow = rect.w < 132
  const appSize = narrow ? 10 : 11
  const senderSize = narrow ? 9 : 10
  const textSize = narrow ? 11 : 12
  const textLine = narrow ? 13 : 14
  const maxTextWidth = rect.w - 22
  const appColor = APP_COLORS[card.app]

  ctx.save()
  ctx.globalAlpha = entrance

  // Active neon outline glow
  if (active) {
    ctx.save()
    ctx.shadowColor = CYAN
    ctx.shadowBlur = 16
    roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 10)
    ctx.fillStyle = PANEL
    ctx.fill()
    ctx.restore()

    ctx.save()
    ctx.strokeStyle = CYAN
    ctx.lineWidth = 2
    roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 10)
    ctx.stroke()
    ctx.restore()
  } else {
    roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 10)
    ctx.fillStyle = PANEL
    ctx.fill()
    ctx.strokeStyle = `${appColor}99`
    ctx.lineWidth = 1.25
    ctx.stroke()
  }

  // Must-handle stripe (pulsing amber) / debt stripe (rose)
  ctx.save()
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 10)
  ctx.clip()
  if (card.priority === 'must-handle' || card.isDebt) {
    const stripeColor = card.isDebt ? ROSE : AMBER
    ctx.globalAlpha = card.isDebt ? 0.9 : 0.62 + 0.38 * Math.sin(nowMs / 140)
    ctx.fillStyle = stripeColor
    ctx.fillRect(rect.x, rect.y, 4, rect.h)
    ctx.globalAlpha = 1
  }
  ctx.restore()

  const padX = rect.x + 12

  // App name
  ctx.font = `700 ${appSize}px ${MONO}`
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.fillStyle = card.isDebt ? ROSE : appColor
  const appLabel = card.isDebt ? `${card.app} · LATER` : card.app
  ctx.fillText(appLabel, padX, rect.y + 18, maxTextWidth)

  // Priority tag for must-handle cards (skip on narrow cards — the amber stripe already marks them)
  if (card.priority === 'must-handle' && !card.isDebt && rect.w >= 140) {
    ctx.font = `700 8px ${MONO}`
    ctx.textAlign = 'right'
    ctx.fillStyle = AMBER
    ctx.fillText('DO NOW', rect.x + rect.w - 8, rect.y + 18)
    ctx.textAlign = 'left'
  }

  // Sender
  ctx.font = `${senderSize}px ${SANS}`
  ctx.fillStyle = MUTED
  ctx.fillText(card.sender, padX, rect.y + 31, maxTextWidth)

  // Text (max 2 lines)
  ctx.font = `${textSize}px ${SANS}`
  ctx.fillStyle = TEXT
  const lines = wrapText(ctx, card.text, maxTextWidth, 2)
  lines.forEach((line, i) => {
    ctx.fillText(line, padX, rect.y + 46 + i * textLine)
  })

  ctx.restore()
  ctx.globalAlpha = 1
}

function drawParticles(ctx: CanvasRenderingContext2D, dt: number): void {
  if (particles.length === 0) return
  const next: Particle[] = []
  for (const p of particles) {
    p.life -= dt
    if (p.life <= 0) continue
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vy += 260 * dt
    const alpha = Math.max(0, p.life / p.maxLife)
    ctx.globalAlpha = alpha
    ctx.fillStyle = p.color
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
    next.push(p)
  }
  ctx.globalAlpha = 1
  particles = next
}

function drawBanner(ctx: CanvasRenderingContext2D, nowMs: number, canvasWidth: number, canvasHeight: number): void {
  if (!bannerText || nowMs >= bannerUntil) return
  const elapsed = nowMs - bannerStart
  const remaining = bannerUntil - nowMs
  const alpha = Math.max(0, Math.min(1, elapsed / 120, remaining / 200))
  if (alpha <= 0) return

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.font = `800 16px ${MONO}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const label = bannerText.toUpperCase()
  const textW = ctx.measureText(label).width
  const boxW = Math.min(canvasWidth - 24, textW + 44)
  const boxH = 44
  const x = (canvasWidth - boxW) / 2
  const y = canvasHeight * 0.3 - boxH / 2
  roundRectPath(ctx, x, y, boxW, boxH, 10)
  ctx.fillStyle = 'rgba(7,11,20,0.86)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(34,211,238,0.7)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = CYAN
  ctx.fillText(label, canvasWidth / 2, canvasHeight * 0.3, boxW - 20)
  ctx.restore()
}

export function draw(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  w: number,
  h: number,
  nowMs: number,
): void {
  lastW = w
  lastH = h
  const dt = lastNow === 0 ? 0 : Math.max(0, Math.min((nowMs - lastNow) / 1000, 0.05))
  lastNow = nowMs

  ctx.save()
  ctx.clearRect(0, 0, w, h)

  // Screen shake
  const remain = shakeUntil - nowMs
  if (remain > 0 && shakeMag > 0) {
    const k = Math.min(1, remain / 180)
    ctx.translate(Math.sin(nowMs * 0.13) * shakeMag * k, Math.cos(nowMs * 0.17) * shakeMag * k)
  }

  // Background
  ctx.fillStyle = BG
  ctx.fillRect(-20, -20, w + 40, h + 40)

  if (state.phase === 'start') {
    ctx.restore()
    return
  }

  const actionY = h - ACTION_LINE_MARGIN

  // Subtle top glow
  const glow = ctx.createLinearGradient(0, 0, 0, 140)
  glow.addColorStop(0, 'rgba(34,211,238,0.07)')
  glow.addColorStop(1, 'rgba(34,211,238,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, 140)

  // Lane separators
  ctx.strokeStyle = 'rgba(148,163,184,0.16)'
  ctx.lineWidth = 1
  for (let i = 1; i <= 2; i += 1) {
    const x = (w * i) / 3
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, h)
    ctx.stroke()
  }

  // Area below the action line
  ctx.fillStyle = 'rgba(7,11,20,0.55)'
  ctx.fillRect(0, actionY, w, h - actionY)

  // Action line
  ctx.save()
  ctx.strokeStyle = 'rgba(251,191,36,0.55)'
  ctx.lineWidth = 1.5
  ctx.setLineDash([10, 8])
  ctx.beginPath()
  ctx.moveTo(0, actionY)
  ctx.lineTo(w, actionY)
  ctx.stroke()
  ctx.restore()
  ctx.font = `700 9px ${MONO}`
  ctx.fillStyle = 'rgba(251,191,36,0.7)'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('TRIAGE BEFORE THIS LINE', w - 12, actionY - 8)

  // DND shield overlay
  if (isShieldActive(state)) {
    const left = Math.max(0, state.shieldUntil - state.elapsed)
    ctx.fillStyle = 'rgba(251,191,36,0.055)'
    ctx.fillRect(0, 0, w, h)
    ctx.save()
    ctx.strokeStyle = 'rgba(251,191,36,0.7)'
    ctx.lineWidth = 3
    roundRectPath(ctx, 5, 5, w - 10, h - 10, 14)
    ctx.stroke()
    ctx.restore()
    ctx.font = `800 12px ${MONO}`
    ctx.fillStyle = AMBER
    ctx.textAlign = 'center'
    ctx.fillText(`DND ACTIVE · ${left.toFixed(1)}s`, w / 2, 64)
  }

  // Determine active card the same way the rules do
  let activeId = state.activeCardId
  if (!activeId || !state.cards.some((c) => c.id === activeId)) {
    let lowest: Card | null = null
    for (const c of state.cards) {
      if (!lowest || c.y > lowest.y) lowest = c
    }
    activeId = lowest ? lowest.id : null
  }

  // Cards
  for (const card of state.cards) {
    drawCard(ctx, card, card.id === activeId, nowMs, w)
  }

  // Particles
  drawParticles(ctx, dt)

  // Floating score pops
  const popNext: typeof scorePops = []
  for (const p of scorePops) {
    p.life -= dt
    if (p.life <= 0) continue
    p.y += p.vy * dt
    p.vy += 120 * dt
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife))
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.font = `800 13px ${MONO}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.shadowColor = p.color
    ctx.shadowBlur = 8
    ctx.fillStyle = p.color
    ctx.fillText(p.text, p.x, p.y)
    ctx.restore()
  }
  for (const p of scorePops) if (p.life > 0) popNext.push(p)
  scorePops = popNext

  // Wave / boss banner
  drawBanner(ctx, nowMs, w, h)

  // Bottom hint for color legend (very subtle)
  if (state.focus > 0 && state.focus < 30) {
    ctx.fillStyle = 'rgba(251,113,133,0.08)'
    ctx.fillRect(0, 0, w, h)
  }

  ctx.restore()
}
