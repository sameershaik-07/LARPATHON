import { useState } from 'react'
import type { HudSnapshot } from '../game/state'
import { ACHIEVEMENTS } from '../lib/achievements'
import { dailySeed } from '../lib/daily'
import { shareScoreCard } from '../lib/shareCard'
import { FocusReport } from './FocusReport'

interface GameOverProps {
  hud: HudSnapshot
  best: number
  isNewBest: boolean
  newAchievements: string[]
  unlocked: Set<string>
  onRetry: () => void
}

function takeaway(hud: HudSnapshot): string {
  switch (hud.outcome) {
    case 'shipped':
      return hud.missed === 0
        ? 'Zero missed pings and a shipped task. That is what real flow feels like.'
        : `You shipped with ${hud.handled} pings handled and ${hud.missed} missed. DND did the heavy lifting.`
    case 'burnout':
      return hud.handled >= 6
        ? 'You answered everything and shipped nothing. Sound familiar?'
        : 'The flood won this round. Silence the phone earlier next time.'
    default:
      return `You reached ${Math.floor(hud.progress)}%. A few more seconds in flow would have shipped it.`
  }
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-xl border border-line/30 bg-bg/60 px-3 py-2 text-left">
      <div className="font-hud text-[9px] tracking-widest text-muted/80 uppercase">{label}</div>
      <div className="font-hud text-base font-bold tabular-nums sm:text-lg" style={accent ? { color: accent } : undefined}>
        {value}
      </div>
    </div>
  )
}

export function GameOver({ hud, best, isNewBest, newAchievements, unlocked, onRetry }: GameOverProps) {
  const [sharing, setSharing] = useState(false)
  const [sharedLabel, setSharedLabel] = useState('SHARE CARD')
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null)

  function copyText(label: string, text: string) {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return
    void navigator.clipboard.writeText(text).then(() => {
      setCopiedLabel(label)
      window.setTimeout(() => setCopiedLabel(null), 1800)
    })
  }

  const focusPlan = `TABSTORM focus plan\\nScore: ${hud.score}\\nLowest focus: ${Math.min(...(hud.focusSamples.length ? hud.focusSamples : [Math.round(hud.focus)]))}\\nContext switches: ${hud.contextSwitches}\\nDND uses: ${hud.dndUses}\\nTip: ${hud.missed >= 4 ? 'Do Now earlier' : hud.contextSwitches >= 6 ? 'Batch replies' : 'Protect flow'}`

  async function handleShareCard(): Promise<void> {
    setSharing(true)
    try {
      const result = await shareScoreCard({
        score: hud.score,
        outcome: hud.outcome ?? null,
        bestStreak: hud.bestStreak,
        flowSeconds: hud.flowSeconds,
        missed: hud.missed,
        achievements: [...unlocked],
        url: 'tabstorm.vercel.app',
      })
      setSharedLabel(result === 'shared' ? 'SHARED' : result === 'downloaded' ? 'SAVED' : 'SHARE CARD')
      window.setTimeout(() => setSharedLabel('SHARE CARD'), 1800)
    } finally {
      setSharing(false)
    }
  }
  const outcome = hud.outcome ?? 'almost'
  const headline =
    outcome === 'shipped' ? 'Shipped it!' : outcome === 'burnout' ? 'Burnout' : 'Almost shipped'
  const color = outcome === 'shipped' ? '#34D399' : outcome === 'burnout' ? '#FF5C7A' : '#FBBF24'

  return (
    <section
      className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-bg/90 px-4 py-6 backdrop-blur-sm"
      aria-label="Game over"
    >
      <div className="rise-in w-full max-w-lg rounded-2xl border border-line/30 bg-surface/85 p-5 text-center shadow-2xl shadow-black/50 sm:p-6">
        <p className="font-hud text-[10px] tracking-[0.3em] text-muted/80 uppercase">
          {outcome === 'shipped'
            ? 'Task complete'
            : outcome === 'burnout'
              ? 'Focus hit zero'
              : 'Time ran out'}
        </p>
        <h2 className="mt-1 font-hud text-4xl font-black tracking-tight sm:text-5xl" style={{ color }}>
          {headline}
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-snug text-muted">
          {takeaway(hud)}
        </p>

        <div className="mt-4 flex items-end justify-center gap-3">
          <div>
            <div className="font-hud text-[10px] tracking-widest text-muted/80 uppercase">
              Deep Work Score
            </div>
            <div className="font-hud text-4xl font-black tabular-nums text-ink sm:text-5xl">
              {hud.score}
            </div>
          </div>
          {isNewBest && (
            <span className="pulse-soft mb-2 rounded-full border border-progress/60 bg-progress/10 px-2 py-1 font-hud text-[10px] font-bold tracking-wider text-progress uppercase">
              new best
            </span>
          )}
        </div>
        <div className="mt-1 font-hud text-[10px] tracking-wider text-muted/80 uppercase">
          best {Math.max(best, hud.score)}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Stat label="Task" value={`${Math.floor(hud.progress)}%`} accent="#34D399" />
          <Stat label="Best combo" value={`x${hud.bestStreak}`} accent="#FBBF24" />
          <Stat label="Time in flow" value={`${Math.floor(hud.flowSeconds)}s`} accent="#22D3EE" />
          <Stat label="Handled" value={String(hud.handled)} />
          <Stat label="Missed" value={String(hud.missed)} accent={hud.missed > 0 ? '#FF5C7A' : undefined} />
          <Stat label="Debt left" value={String(hud.debtCount)} />
        </div>

        <FocusReport hud={hud} />

        {newAchievements.length > 0 && (
          <p className="mt-3 font-hud text-[11px] tracking-wider text-progress uppercase">
            Unlocked: {newAchievements
              .map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.title ?? id)
              .join(' · ')}
          </p>
        )}

        <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {ACHIEVEMENTS.map((a) => {
            const done = unlocked.has(a.id)
            return (
              <div
                key={a.id}
                className={`rounded-lg border px-2 py-1.5 text-left transition ${
                  done
                    ? 'border-progress/40 bg-progress/10'
                    : 'border-line/20 bg-bg/40 opacity-45'
                }`}
                title={a.description}
              >
                <div className={`font-hud text-[9px] font-bold tracking-wider uppercase ${done ? 'text-progress' : 'text-muted/80'}`}>
                  {a.title}
                </div>
                <div className="text-[10px] leading-tight text-muted">{a.description}</div>
              </div>
            )
          })}
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onRetry}
            className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl bg-progress px-6 py-3 text-lg font-black tracking-wide text-bg shadow-[0_0_36px_rgba(52,211,153,0.28)] transition hover:bg-progress/80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-progress/70 active:scale-[0.98]"
          >
            <span aria-hidden="true">↻</span> PLAY AGAIN
          </button>
          <button
            type="button"
            onClick={() => void handleShareCard()}
            disabled={sharing}
            className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-focus/50 bg-surface/80 px-4 py-3 text-xs font-black tracking-wide text-focus/90 transition hover:border-focus hover:bg-focus/10 active:scale-[0.98] disabled:opacity-60"
            aria-label="Share score card"
          >
            {sharedLabel}
          </button>
          <button
            type="button"
            onClick={() => copyText('plan', focusPlan)}
            className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-line bg-surface/80 px-4 py-3 text-xs font-black tracking-wide text-muted transition hover:border-focus/50 active:scale-[0.98]"
            aria-label="Copy focus plan"
          >
            {copiedLabel === 'plan' ? 'COPIED' : 'FOCUS PLAN'}
          </button>
          <button
            type="button"
            onClick={() => copyText('challenge', `${window.location.origin}?seed=${dailySeed()}&score=${hud.score}`)}
            className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-line bg-surface/80 px-4 py-3 text-xs font-black tracking-wide text-muted transition hover:border-focus/50 active:scale-[0.98]"
            aria-label="Copy challenge link"
          >
            {copiedLabel === 'challenge' ? 'COPIED' : 'CHALLENGE'}
          </button>
        </div>
        <p className="mt-2 font-hud text-[10px] tracking-wider text-muted/80 uppercase">
          press Enter to restart
        </p>
      </div>
    </section>
  )
}
