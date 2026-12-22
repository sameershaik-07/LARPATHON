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
    <div className="rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-left">
      <div className="font-hud text-[9px] tracking-widest text-slate-500 uppercase">{label}</div>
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
      className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#050816]/90 px-4 py-6 backdrop-blur-sm"
      aria-label="Game over"
    >
      <div className="rise-in w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900/85 p-5 text-center shadow-2xl shadow-black/50 sm:p-6">
        <p className="font-hud text-[10px] tracking-[0.3em] text-slate-500 uppercase">
          {outcome === 'shipped'
            ? 'Task complete'
            : outcome === 'burnout'
              ? 'Focus hit zero'
              : 'Time ran out'}
        </p>
        <h2 className="mt-1 font-hud text-4xl font-black tracking-tight sm:text-5xl" style={{ color }}>
          {headline}
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-snug text-slate-300">
          {takeaway(hud)}
        </p>

        <div className="mt-4 flex items-end justify-center gap-3">
          <div>
            <div className="font-hud text-[10px] tracking-widest text-slate-500 uppercase">
              Deep Work Score
            </div>
            <div className="font-hud text-4xl font-black tabular-nums text-slate-100 sm:text-5xl">
              {hud.score}
            </div>
          </div>
          {isNewBest && (
            <span className="pulse-soft mb-2 rounded-full border border-emerald-400/60 bg-emerald-400/10 px-2 py-1 font-hud text-[10px] font-bold tracking-wider text-emerald-300 uppercase">
              new best
            </span>
          )}
        </div>
        <div className="mt-1 font-hud text-[10px] tracking-wider text-slate-500 uppercase">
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
          <p className="mt-3 font-hud text-[11px] tracking-wider text-emerald-300 uppercase">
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
                    ? 'border-emerald-400/40 bg-emerald-400/10'
                    : 'border-white/5 bg-slate-950/40 opacity-45'
                }`}
                title={a.description}
              >
                <div className={`font-hud text-[9px] font-bold tracking-wider uppercase ${done ? 'text-emerald-300' : 'text-slate-500'}`}>
                  {a.title}
                </div>
                <div className="text-[10px] leading-tight text-slate-400">{a.description}</div>
              </div>
            )
          })}
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onRetry}
            className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-6 py-3 text-lg font-black tracking-wide text-slate-950 shadow-[0_0_36px_rgba(52,211,153,0.28)] transition hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-200 active:scale-[0.98]"
          >
            <span aria-hidden="true">↻</span> PLAY AGAIN
          </button>
          <button
            type="button"
            onClick={() => void handleShareCard()}
            disabled={sharing}
            className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-cyan-400/50 bg-slate-900/80 px-4 py-3 text-xs font-black tracking-wide text-cyan-200 transition hover:border-cyan-300 hover:bg-cyan-400/10 active:scale-[0.98] disabled:opacity-60"
            aria-label="Share score card"
          >
            {sharedLabel}
          </button>
          <button
            type="button"
            onClick={() => copyText('plan', focusPlan)}
            className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-900/80 px-4 py-3 text-xs font-black tracking-wide text-slate-300 transition hover:border-cyan-400/50 active:scale-[0.98]"
            aria-label="Copy focus plan"
          >
            {copiedLabel === 'plan' ? 'COPIED' : 'FOCUS PLAN'}
          </button>
          <button
            type="button"
            onClick={() => copyText('challenge', `${window.location.origin}?seed=${dailySeed()}&score=${hud.score}`)}
            className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-900/80 px-4 py-3 text-xs font-black tracking-wide text-slate-300 transition hover:border-cyan-400/50 active:scale-[0.98]"
            aria-label="Copy challenge link"
          >
            {copiedLabel === 'challenge' ? 'COPIED' : 'CHALLENGE'}
          </button>
        </div>
        <p className="mt-2 font-hud text-[10px] tracking-wider text-slate-500 uppercase">
          press Enter to restart
        </p>
      </div>
    </section>
  )
}
