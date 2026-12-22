import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  click,
  combo as comboSound,
  deferTone,
  doNow,
  errorTone,
  fanfare,
  good,
  initAudio,
  setMuted as setAudioMuted,
  shieldHum,
  siren,
} from './audio/osc'
import { GameOver } from './components/GameOver'
import { Hud } from './components/Hud'
import { StartScreen } from './components/StartScreen'
import { TouchControls } from './components/TouchControls'
import { startLoop, type LoopHandle } from './game/loop'
import { cardRect, fxBanner, fxBurst, fxClear, fxScorePop, fxShake } from './game/render'
import {
  activateShield,
  cycleActiveCard,
  resolve,
  snapshot,
  type ResolveEvent,
  type StepEvent,
} from './game/rules'
import {
  idleState,
  initialState,
  type Action,
  type DeckSource,
  type GameState,
  type HudSnapshot,
  type Outcome,
} from './game/state'
import { beginRound, currentDeck, currentSource, loadDeck } from './lib/deck'
import {
  getStoredBest,
  getStoredMuted,
  setStoredBest,
  setStoredMuted,
} from './lib/storage'

const LANDED_PENALTY_ANNOUNCE = 'A notification landed. Focus draining.'

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const stateRef = useRef<GameState>(idleState())
  const loopRef = useRef<LoopHandle | null>(null)

  const [hud, setHud] = useState<HudSnapshot>(() => snapshot(idleState()))
  const [muted, setMuted] = useState<boolean>(() => getStoredMuted())
  const mutedRef = useRef(muted)
  const [best, setBest] = useState<number>(() => getStoredBest())
  const bestRef = useRef(best)
  const [isNewBest, setIsNewBest] = useState(false)
  const [deckSource, setDeckSource] = useState<DeckSource>(() => currentSource())
  const [liveMsg, setLiveMsg] = useState('')

  const announce = useCallback((message: string) => {
    setLiveMsg(message)
  }, [])

  const finalizeRound = useCallback(
    (outcome: Outcome) => {
      const current = stateRef.current
      const score = current.score
      if (score > bestRef.current) {
        bestRef.current = score
        setBest(score)
        setStoredBest(score)
        setIsNewBest(true)
      } else {
        setIsNewBest(false)
      }
      fanfare(outcome === 'shipped')
      setHud(snapshot(current))
      announce(
        outcome === 'shipped'
          ? 'Shipped it!'
          : outcome === 'burnout'
            ? 'Burnout. Focus hit zero.'
            : 'Almost shipped. Time ran out.',
      )
    },
    [announce],
  )

  const handleEvents = useCallback(
    (events: StepEvent[]) => {
      for (const ev of events) {
        switch (ev.type) {
          case 'wave':
            siren()
            fxBanner(`WAVE ${ev.wave} — THROTTLE ALARM`, 1200)
            announce(`Wave ${ev.wave}. Notifications speeding up.`)
            break
          case 'landed':
            errorTone()
            fxShake(ev.priority === 'must-handle' || ev.isDebt ? 6 : 3.5)
            fxBurst(ev.lane, '#FB7185', 6)
            announce(LANDED_PENALTY_ANNOUNCE)
            break
          case 'debt-return':
            deferTone()
            fxBanner('SNOOZE DEBT RETURNED', 1000)
            announce('Snoozed notifications are back.')
            break
          case 'boss':
            siren()
            fxBanner('@everyone — BOSS BURST', 1400)
            announce('Boss burst. Everyone is pinging at once.')
            break
          case 'debt-overflow':
            errorTone()
            fxShake(5)
            announce('Inbox overflow. Too much snoozed debt.')
            break
          case 'over':
            finalizeRound(ev.outcome)
            break
        }
      }
    },
    [announce, finalizeRound],
  )

  const startGame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    initAudio()
    setAudioMuted(mutedRef.current)
    click()

    loopRef.current?.stop()
    loopRef.current = null
    fxClear()
    setIsNewBest(false)
    beginRound()

    const next = initialState(currentDeck(), currentSource())
    stateRef.current = next
    setDeckSource(currentSource())
    setHud(snapshot(next))
    announce('Round started. Dismiss, defer, or do now.')

    loopRef.current = startLoop({
      stateRef,
      canvas,
      onHud: (snapshotNext) => setHud(snapshotNext),
      onEvent: (ev) => handleEvents([ev]),
    })

    // Background-only: the round is already running on the local deck.
    loadDeck((cards) => {
      const current = stateRef.current
      stateRef.current = { ...current, deck: cards, deckIndex: 0, deckSource: 'ai' }
      setDeckSource('ai')
      setHud(snapshot(stateRef.current))
      announce('Fresh AI notifications loaded.')
    })
  }, [announce, handleEvents])

  const playResolveEvent = useCallback(
    (ev: ResolveEvent) => {
      switch (ev.kind) {
        case 'dismiss-ok':
          good()
          fxBurst(ev.lane, '#22D3EE')
          if (ev.points > 0) fxScorePop(ev.lane, `+${ev.points}`, '#22D3EE')
          break
        case 'dismiss-miss':
          errorTone()
          fxShake(6)
          fxBurst(ev.lane, '#FB7185')
          announce('Missed a must-handle ping. Focus drained.')
          break
        case 'do-now':
          doNow()
          fxBurst(ev.lane, '#FBBF24')
          if (ev.points > 0) fxScorePop(ev.lane, `+${ev.points}`, '#FBBF24')
          announce('Handled it now. Focus spent.')
          break
        case 'do-now-waste':
          errorTone()
          fxShake(4)
          fxBurst(ev.lane, '#FB7185', 6)
          announce('You did now on noise. Focus wasted.')
          break
        case 'defer':
          deferTone()
          fxBurst(ev.lane, '#94A3B8', 5)
          fxScorePop(ev.lane, `+${ev.points}`, '#94A3B8')
          break
        case 'debt-warn':
          break
      }
      const comboNow = stateRef.current.combo
      if (
        (ev.kind === 'dismiss-ok' || ev.kind === 'do-now') &&
        comboNow > 0 &&
        comboNow % 5 === 0
      ) {
        comboSound()
      }
    },
    [announce],
  )

  const doAction = useCallback(
    (action: Action) => {
      const current = stateRef.current
      if (current.phase !== 'playing') return
      const result = resolve(current, action)
      if (!result.event) return
      stateRef.current = result.state
      setHud(snapshot(result.state))
      playResolveEvent(result.event)
      handleEvents(result.events)
    },
    [handleEvents, playResolveEvent],
  )

  const doShield = useCallback(() => {
    const result = activateShield(stateRef.current)
    if (!result.activated) return
    stateRef.current = result.state
    setHud(snapshot(result.state))
    shieldHum()
    fxBanner('DND ON — SHIELD UP', 900)
    announce('Do Not Disturb active. Spawns paused, focus regenerating.')
  }, [announce])

  const cycleTarget = useCallback(() => {
    const current = stateRef.current
    if (current.phase !== 'playing') return
    const id = cycleActiveCard(current)
    if (!id) return
    stateRef.current = { ...current, activeCardId: id }
    setHud(snapshot(stateRef.current))
    click()
  }, [])

  const togglePause = useCallback(() => {
    const current = stateRef.current
    if (current.phase === 'playing') {
      const paused: GameState = { ...current, phase: 'paused' }
      stateRef.current = paused
      setHud(snapshot(paused))
      click()
      announce('Paused.')
    } else if (current.phase === 'paused') {
      const resumed: GameState = { ...current, phase: 'playing' }
      stateRef.current = resumed
      setHud(snapshot(resumed))
      click()
      announce('Resumed.')
    }
  }, [announce])

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current
    mutedRef.current = next
    setMuted(next)
    setAudioMuted(next)
    setStoredMuted(next)
    if (!next) click()
  }, [])

  const onCanvasPointerDown = useCallback((event: ReactPointerEvent<HTMLCanvasElement>) => {
    const current = stateRef.current
    if (current.phase !== 'playing') return
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    for (let i = current.cards.length - 1; i >= 0; i -= 1) {
      const card = current.cards[i]
      if (!card) continue
      const r = cardRect(card, rect.width)
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        stateRef.current = { ...current, activeCardId: card.id }
        setHud(snapshot(stateRef.current))
        click()
        break
      }
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const phase = stateRef.current.phase
      const key = e.key
      const target = e.target as HTMLElement | null
      const onButton = Boolean(target && target.closest('button'))

      if (phase === 'start' || phase === 'over') {
        if (key === 'Enter') {
          if (onButton) return
          e.preventDefault()
          startGame()
        } else if (key === 'm' || key === 'M') {
          toggleMute()
        }
        return
      }
      if (phase === 'paused') {
        if (key === 'Escape' || key === 'Enter' || key === ' ') {
          if (key === 'Enter' && onButton) return
          e.preventDefault()
          togglePause()
        } else if (key === 'm' || key === 'M') {
          toggleMute()
        }
        return
      }
      if (key === '1' || key === 'j' || key === 'J' || key === 'ArrowLeft') {
        e.preventDefault()
        doAction('dismiss')
      } else if (key === '2' || key === 'k' || key === 'K' || key === 'ArrowDown') {
        e.preventDefault()
        doAction('defer')
      } else if (key === '3' || key === 'l' || key === 'L' || key === 'ArrowRight') {
        e.preventDefault()
        doAction('do-now')
      } else if (key === ' ' || key === 'Spacebar') {
        e.preventDefault()
        doShield()
      } else if (key === 'Tab') {
        e.preventDefault()
        cycleTarget()
      } else if (key === 'm' || key === 'M') {
        toggleMute()
      } else if (key === 'Escape') {
        e.preventDefault()
        togglePause()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [startGame, doAction, doShield, cycleTarget, toggleMute, togglePause])

  useEffect(
    () => () => {
      loopRef.current?.stop()
    },
    [],
  )

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[#070B14] text-slate-100 select-none">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full touch-none"
        onPointerDown={onCanvasPointerDown}
        aria-label="TABSTORM playfield: falling notification cards"
      />

      <div className="scanlines pointer-events-none absolute inset-0 z-10" aria-hidden="true" />

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <>
          <Hud
            hud={hud}
            muted={muted}
            onToggleMute={toggleMute}
            onPause={togglePause}
            onShield={doShield}
          />
          <TouchControls onAction={doAction} />
        </>
      )}

      {hud.phase === 'start' && (
        <StartScreen
          onPlay={startGame}
          muted={muted}
          onToggleMute={toggleMute}
          deckSource={deckSource}
        />
      )}

      {hud.phase === 'paused' && (
        <section
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#070B14]/75 px-4 backdrop-blur-sm"
          aria-label="Paused"
        >
          <div className="rise-in w-full max-w-xs rounded-2xl border border-white/10 bg-slate-900/90 p-5 text-center">
            <h2 className="font-hud text-3xl font-black tracking-tight text-cyan-300">PAUSED</h2>
            <p className="mt-1 text-xs text-slate-400">The flood is holding its breath.</p>
            <button
              type="button"
              onClick={togglePause}
              className="mt-4 flex min-h-12 w-full items-center justify-center rounded-xl bg-cyan-400 px-5 py-2.5 text-base font-black tracking-wide text-slate-950 transition hover:bg-cyan-300 active:scale-95"
            >
              RESUME
            </button>
            <p className="mt-2 font-hud text-[10px] tracking-wider text-slate-500 uppercase">
              Esc to resume
            </p>
          </div>
        </section>
      )}

      {hud.phase === 'over' && (
        <GameOver hud={hud} best={best} isNewBest={isNewBest} onRetry={startGame} />
      )}

      <div aria-live="polite" className="sr-only">
        {liveMsg}
      </div>
    </main>
  )
}
