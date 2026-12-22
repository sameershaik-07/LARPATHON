// Web Audio oscillators only — zero audio files.
// AudioContext is created/resumed inside the first user gesture (Play click).

const MASTER_GAIN = 0.15

let ctx: AudioContext | null = null
let master: GainNode | null = null
let muted = false

type AudioContextCtor = typeof AudioContext

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    AudioContext?: AudioContextCtor
    webkitAudioContext?: AudioContextCtor
  }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}

/** Call from the Play click handler (first user gesture). Safe to call repeatedly. */
export function initAudio(): void {
  if (!ctx) {
    const Ctor = getAudioContextCtor()
    if (!Ctor) return
    try {
      ctx = new Ctor()
    } catch {
      ctx = null
      return
    }
    master = ctx.createGain()
    master.gain.value = muted ? 0 : MASTER_GAIN
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined)
  }
}

export function setMuted(nextMuted: boolean): void {
  muted = nextMuted
  if (master && ctx) {
    master.gain.setValueAtTime(muted ? 0 : MASTER_GAIN, ctx.currentTime)
  }
}

export function isMuted(): boolean {
  return muted
}

interface ToneOpts {
  freq: number
  to?: number
  dur: number
  type?: OscillatorType
  delay?: number
  gain?: number
}

function tone({ freq, to, dur, type = 'sine', delay = 0, gain = 0.9 }: ToneOpts): void {
  if (!ctx || !master || muted) return
  try {
    const t0 = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    if (to !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur)
    }
    env.gain.setValueAtTime(0.0001, t0)
    env.gain.exponentialRampToValueAtTime(gain, t0 + 0.012)
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    osc.connect(env)
    env.connect(master)
    osc.start(t0)
    osc.stop(t0 + dur + 0.03)
  } catch {
    // never let audio break gameplay
  }
}

/** Generic beep kettle: beep(freq, dur, type). */
export function beep(freq = 880, dur = 0.07, type: OscillatorType = 'sine'): void {
  tone({ freq, dur, type })
}

export function click(): void {
  tone({ freq: 660, dur: 0.04, type: 'square', gain: 0.55 })
}

/** Correct Dismiss on a can-ignore card. */
export function good(): void {
  tone({ freq: 880, dur: 0.07, type: 'sine' })
}

/** Must-handle Do Now: triangle 520 -> 760 Hz. */
export function doNow(): void {
  tone({ freq: 520, to: 760, dur: 0.12, type: 'triangle' })
}

/** Defer: sine 420 Hz. */
export function deferTone(): void {
  tone({ freq: 420, dur: 0.09, type: 'sine' })
}

/** Wrong play / landed card: sawtooth 180 -> 90 Hz. */
export function errorTone(): void {
  tone({ freq: 180, to: 90, dur: 0.18, type: 'sawtooth', gain: 0.7 })
}

/** Combo milestone arpeggio. */
export function combo(): void {
  tone({ freq: 660, dur: 0.09, type: 'triangle', gain: 0.7 })
  tone({ freq: 990, dur: 0.11, type: 'triangle', delay: 0.085, gain: 0.7 })
}

/** Throttle alarm: 440 <-> 880 Hz, three pulses. */
export function siren(): void {
  for (let i = 0; i < 3; i += 1) {
    const base = i * 0.15
    tone({ freq: 440, to: 880, dur: 0.11, type: 'triangle', delay: base, gain: 0.6 })
    tone({ freq: 880, to: 440, dur: 0.04, type: 'triangle', delay: base + 0.11, gain: 0.45 })
  }
}

/** DND shield hum: sine 220 Hz fading out. */
export function shieldHum(): void {
  tone({ freq: 220, to: 260, dur: 0.3, type: 'sine', gain: 0.8 })
}

/** Win: ascending 3 notes. Lose: descending 3 notes. */
export function fanfare(win: boolean): void {
  const notes = win ? [523.25, 659.25, 783.99] : [392, 311.13, 233.08]
  notes.forEach((freq, i) => {
    tone({
      freq,
      dur: i === notes.length - 1 ? 0.28 : 0.14,
      type: 'triangle',
      delay: i * 0.13,
      gain: 0.7,
    })
  })
}
