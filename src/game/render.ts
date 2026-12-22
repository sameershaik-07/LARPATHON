// Canvas renderer + transient visual FX (particles, shake, banner, score pops).
// Pure drawing: reads GameState, never mutates it.

import {
  APP_COLORS,
  CARD_HEIGHT,
  actionLineY,
  type Card,
  type GameState,
  type Lane,
} from './state'
import { isShieldActive } from './rules'

const PANEL = '#111827'
const CYAN = '#22D3EE'
const AMBER = '#FBBF24'
const VIOLET = '#A78BFA'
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
  shape: 'square' | 'circle'
}

interface AmbientDot {
  x: number
  y: number
  r: number
  speed: number
  alpha: number
  phase: number
}

interface ScorePop {
  x: number
  y: number
  vy: number
  life: number
  maxLife: number
  text: string
  color: string
}

let lastW = 0
let lastH = 0
let lastNow = 0
let particles: Particle[] = []
let scorePops: ScorePop[] = []
let ambient: AmbientDot[] = []
let shakeUntil = 0
let shakeMag = 0
let bannerText = ''
let bannerStart = 0
let bannerUntil = 0
let hitFlashUntil = 0
let hitFlashColor = CYAN

export function cardRect(card: Pick<Card, 'lane' | 'y'>, canvasWidth: number): {
  x: number
  y: number
  w: number
  h: number
} {
  const laneW = canvasWidth / 3
  const w = Math.max(64, Math.min(laneW - 14, 184))
  const x = card.lane * laneW + (laneW - w) / 2
  return { x, y: card.y, w, h: CARD_HEIGHT }
}

export function laneCenterX(lane: Lane): number {
  return (lane + 0.5) * (lastW / 3)
}

/** DESIGN.md §6: prefers-reduced-motion disables canvas shake and particles. */
function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function fxBurst(lane: Lane, color: string, count = 10): void {
  if (prefersReducedMotion()) return
  const x = laneCenterX(lane)
  const y = Math.max(40, actionLineY(lastH) - 28)
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.7
    const speed = 80 + Math.random() * 160
    const life = 0.35 + Math.random() * 0.25
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 50,
      life, maxLife: life, color,
      size: 2.5 + Math.random() * 3.5,
      shape: Math.random() > 0.5 ? 'square' : 'circle',
    })
  }
  if (particles.length > 260) particles = particles.slice(particles.length - 260)
}

export function fxShake(mag = 6): void {
  if (prefersReducedMotion()) return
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

export function fxScorePop(lane: Lane, text: string, color: string): void {
  const x = laneCenterX(lane)
  const y = Math.max(40, actionLineY(lastH) - 18)
  scorePops.push({ x, y, vy: -95, life: 0.75, maxLife: 0.75, text, color })
  if (scorePops.length > 32) scorePops = scorePops.slice(scorePops.length - 32)
}

export function fxHitFlash(color: string = CYAN): void {
  const now = typeof performance !== 'undefined' ? performance.now() : 0
  hitFlashUntil = now + 140
  hitFlashColor = color
}

export function fxClear(): void {
  particles = []
  scorePops = []
  ambient = []
  bannerText = ''
  bannerStart = 0
  bannerUntil = 0
  shakeUntil = 0
  shakeMag = 0
  hitFlashUntil = 0
}

function ensureAmbient(w: number, h: number): void {
  const target = Math.min(60, Math.max(20, Math.round(w * h / 22000)))
  if (ambient.length !== target) {
    ambient = Array.from({ length: target }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.6 + Math.random() * 1.8,
      speed: 6 + Math.random() * 14,
      alpha: 0.08 + Math.random() * 0.18,
      phase: Math.random() * Math.PI * 2,
    }))
  }
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number,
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
  const scale = active ? 1.03 : 1
  const cx = rect.x + rect.w / 2
  const cy = rect.y + rect.h / 2

  ctx.save()
  ctx.globalAlpha = entrance
  if (scale !== 1) {
    ctx.translate(cx, cy)
    ctx.scale(scale, scale)
    ctx.translate(-cx, -cy)
  }

  // Drop shadow
  ctx.save()
  ctx.shadowColor = active ? CYAN : appColor
  ctx.shadowBlur = active ? 22 : 8
  ctx.shadowOffsetY = 4
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 10)
  ctx.fillStyle = active ? '#0B1020' : PANEL
  ctx.fill()
  ctx.restore()

  // Border
  ctx.save()
  ctx.strokeStyle = active ? CYAN : `${appColor}88`
  ctx.lineWidth = active ? 2 : 1.25
  if (active) { ctx.shadowColor = CYAN; ctx.shadowBlur = 14 }
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 10)
  ctx.stroke()
  ctx.restore()

  // Clip to card for stripe + fill overlay
  ctx.save()
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 10)
  ctx.clip()
  // Glass sheen gradient
  const sheen = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h)
  sheen.addColorStop(0, 'rgba(255,255,255,0.05)')
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.01)')
  sheen.addColorStop(1, 'rgba(0,0,0,0.12)')
  ctx.fillStyle = sheen
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h)

  if (card.priority === 'must-handle' || card.isDebt) {
    const stripeColor = card.isDebt ? VIOLET : AMBER
    ctx.globalAlpha = entrance * (card.isDebt ? 0.9 : 0.62 + 0.38 * Math.sin(nowMs / 140))
    ctx.fillStyle = stripeColor
    ctx.fillRect(rect.x, rect.y, 4, rect.h)
    ctx.globalAlpha = entrance
  }
  ctx.restore()

  const padX = rect.x + 12

  // App name
  ctx.font = `700 ${appSize}px ${MONO}`
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.fillStyle = card.isDebt ? VIOLET : appColor
  const appLabel = card.isDebt ? `${card.app} · LATER` : card.app
  ctx.fillText(appLabel, padX, rect.y + 18, maxTextWidth)

  // Priority tag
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

  // App icon badge (colored circle with first letter) at bottom-right
  const badgeR = narrow ? 9 : 10
  const badgeX = rect.x + rect.w - badgeR - 6
  const badgeY = rect.y + rect.h - badgeR - 6
  ctx.save()
  ctx.globalAlpha = entrance * 0.85
  ctx.fillStyle = appColor
  ctx.beginPath()
  ctx.arc(badgeX, badgeY, badgeR, 0, Math.PI * 2)
  ctx.fill()
  ctx.font = `700 ${narrow ? 9 : 10}px ${MONO}`
  ctx.fillStyle = '#050816'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(card.app.charAt(0), badgeX, badgeY + 0.5)
  ctx.restore()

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
    ctx.save()
    ctx.globalAlpha = alpha
    if (p.shape === 'circle') {
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2)
      ctx.fillStyle = p.color
      ctx.fill()
    } else {
      ctx.fillStyle = p.color
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
    }
    ctx.restore()
    next.push(p)
  }
  particles = next
}

function drawScorePops(ctx: CanvasRenderingContext2D, dt: number): void {
  const next: ScorePop[] = []
  for (const p of scorePops) {
    p.life -= dt
    if (p.life <= 0) continue
    p.y += p.vy * dt
    p.vy += 120 * dt
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife))
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.font = `800 14px ${MONO}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.shadowColor = p.color
    ctx.shadowBlur = 10
    ctx.fillStyle = p.color
    ctx.fillText(p.text, p.x, p.y)
    ctx.restore()
    next.push(p)
  }
  scorePops = next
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
  const boxW = Math.min(canvasWidth - 24, textW + 48)
  const boxH = 46
  const x = (canvasWidth - boxW) / 2
  const y = canvasHeight * 0.3 - boxH / 2
  // glow
  ctx.shadowColor = CYAN
  ctx.shadowBlur = 18
  roundRectPath(ctx, x, y, boxW, boxH, 12)
  ctx.fillStyle = 'rgba(5,8,22,0.88)'
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.strokeStyle = 'rgba(34,211,238,0.75)'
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
  if (remain > 0 && shakeMag > 0 && !prefersReducedMotion()) {
    const k = Math.min(1, remain / 180)
    ctx.translate(Math.sin(nowMs * 0.13) * shakeMag * k, Math.cos(nowMs * 0.17) * shakeMag * k)
  }

  // Animated background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h)
  bgGrad.addColorStop(0, '#050816')
  bgGrad.addColorStop(1, '#0B1020')
  ctx.fillStyle = bgGrad
  ctx.fillRect(-20, -20, w + 40, h + 40)

  // Animated grid
  const gridOffset = (nowMs * 0.012) % 44
  ctx.strokeStyle = 'rgba(34,211,238,0.05)'
  ctx.lineWidth = 1
  for (let x = -44 + gridOffset; x < w + 44; x += 44) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, h)
    ctx.stroke()
  }
  for (let y = -44 + gridOffset; y < h + 44; y += 44) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }

  // Ambient floating dots
  ensureAmbient(w, h)
  for (const d of ambient) {
    d.y -= d.speed * dt
    if (d.y < -10) { d.y = h + 10; d.x = Math.random() * w }
    const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.002 + d.phase)
    ctx.globalAlpha = d.alpha * (0.6 + 0.4 * pulse)
    ctx.fillStyle = CYAN
    ctx.beginPath()
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1

  if (state.phase === 'start') {
    ctx.restore()
    return
  }

  const actionY = actionLineY(h)

  // Top glow
  const glow = ctx.createLinearGradient(0, 0, 0, 160)
  glow.addColorStop(0, 'rgba(34,211,238,0.09)')
  glow.addColorStop(1, 'rgba(34,211,238,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, 160)

  // Lane separators (dashed, subtle)
  ctx.setLineDash([6, 10])
  ctx.strokeStyle = 'rgba(148,163,184,0.14)'
  ctx.lineWidth = 1
  for (let i = 1; i <= 2; i += 1) {
    const x = (w * i) / 3
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, h)
    ctx.stroke()
  }
  ctx.setLineDash([])

  // Area below the action line
  ctx.fillStyle = 'rgba(5,8,22,0.55)'
  ctx.fillRect(0, actionY, w, h - actionY)

  // Action line (glowing)
  ctx.save()
  ctx.shadowColor = AMBER
  ctx.shadowBlur = 14
  ctx.strokeStyle = 'rgba(251,191,36,0.75)'
  ctx.lineWidth = 2
  ctx.setLineDash([10, 8])
  ctx.beginPath()
  ctx.moveTo(0, actionY)
  ctx.lineTo(w, actionY)
  ctx.stroke()
  ctx.restore()
  ctx.font = `700 9px ${MONO}`
  ctx.fillStyle = 'rgba(251,191,36,0.8)'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('TRIAGE BEFORE THIS LINE', w - 12, actionY - 8)

  // Hit flash on action line
  const flashRemain = hitFlashUntil - nowMs
  if (flashRemain > 0) {
    const k = Math.min(1, flashRemain / 140)
    ctx.save()
    ctx.globalAlpha = k * 0.35
    ctx.fillStyle = hitFlashColor
    ctx.fillRect(0, actionY - 4, w, 8)
    ctx.restore()
  }

  // DND shield overlay
  if (isShieldActive(state)) {
    const left = Math.max(0, state.shieldUntil - state.elapsed)
    const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.012)
    ctx.fillStyle = `rgba(251,191,36,${0.04 + 0.03 * pulse})`
    ctx.fillRect(0, 0, w, h)
    ctx.save()
    ctx.strokeStyle = `rgba(251,191,36,${0.55 + 0.35 * pulse})`
    ctx.lineWidth = 3
    ctx.shadowColor = AMBER
    ctx.shadowBlur = 16
    roundRectPath(ctx, 5, 5, w - 10, h - 10, 14)
    ctx.stroke()
    ctx.restore()
    ctx.font = `800 12px ${MONO}`
    ctx.fillStyle = AMBER
    ctx.textAlign = 'center'
    ctx.fillText(`DND ACTIVE · ${left.toFixed(1)}s`, w / 2, 64)
  }

  // Determine active card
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

  // Score pops
  drawScorePops(ctx, dt)

  // Wave / boss banner
  drawBanner(ctx, nowMs, w, h)

  // Critical focus vignette
  if (state.focus > 0 && state.focus < 30) {
    const alpha = 0.12 + 0.08 * Math.sin(nowMs * 0.015)
    const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.6)
    vig.addColorStop(0, 'rgba(251,113,133,0)')
    vig.addColorStop(1, `rgba(251,113,133,${alpha})`)
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, w, h)
  }

  ctx.restore()
}

// All public symbols above are declared with `export` inline; nothing to re-export here.
