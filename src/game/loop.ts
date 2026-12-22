// requestAnimationFrame loop: fixed 1/60 s simulation, DPR-aware canvas, 10 Hz HUD snapshots.

import { draw } from './render'
import {
  ACTION_LINE_MARGIN,
  HUD_HZ,
  MAX_FRAME_DELTA,
  STEP,
  type GameState,
  type HudSnapshot,
} from './state'
import { snapshot, step, type StepEvent } from './rules'

export interface LoopOptions {
  stateRef: { current: GameState }
  canvas: HTMLCanvasElement
  onHud: (hud: HudSnapshot) => void
  onEvent: (event: StepEvent) => void
}

export interface LoopHandle {
  stop: () => void
}

export function startLoop({ stateRef, canvas, onHud, onEvent }: LoopOptions): LoopHandle {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { stop: () => undefined }

  let raf = 0
  let running = true
  let last = performance.now()
  let acc = 0
  let hudAcc = 1 // publish the first snapshot right away

  const resize = (): void => {
    const rect = canvas.getBoundingClientRect()
    const cssW = Math.max(1, Math.round(rect.width || window.innerWidth))
    const cssH = Math.max(1, Math.round(rect.height || window.innerHeight))
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const targetW = Math.round(cssW * dpr)
    const targetH = Math.round(cssH * dpr)
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW
      canvas.height = targetH
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  resize()
  window.addEventListener('resize', resize, { passive: true })

  const frame = (now: number): void => {
    if (!running) return
    const delta = Math.min(Math.max(0, (now - last) / 1000), MAX_FRAME_DELTA)
    last = now

    let state = stateRef.current

    if (state.phase === 'playing') {
      acc += delta
      const actionLineY = Math.max(160, (canvas.clientHeight || window.innerHeight) - ACTION_LINE_MARGIN)
      while (acc >= STEP && state.phase === 'playing') {
        const result = step(state, STEP, actionLineY)
        state = result.state
        stateRef.current = state
        acc -= STEP
        for (const ev of result.events) onEvent(ev)
      }
    } else {
      acc = 0
    }

    const cssW = canvas.clientWidth || window.innerWidth
    const cssH = canvas.clientHeight || window.innerHeight
    draw(ctx, state, cssW, cssH, now)

    hudAcc += delta
    if (hudAcc >= 1 / HUD_HZ) {
      hudAcc = 0
      onHud(snapshot(state))
    }

    if (state.phase === 'over') {
      onHud(snapshot(state))
      running = false
      return
    }
    raf = requestAnimationFrame(frame)
  }

  raf = requestAnimationFrame(frame)

  return {
    stop: () => {
      running = false
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    },
  }
}
