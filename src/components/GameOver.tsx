import type { HudSnapshot } from '../game/state'

interface GameOverProps {
  hud: HudSnapshot
  best: number
  isNewBest: boolean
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

export function GameOver({ hud, best, isNewBest, onRetry }: GameOverProps) {
  const outcome = hud.outcome ?? 'almost'
  const headline =
    outcome === 'shipped' ? 'Shipped it!' : outcome === 'burnout' ? 'Burnout' : 'Almost shipped'
  const color = outcome === 'shipped' ? '#A3E635' : outcome === 'burnout' ? '#FB7185' : '#FBBF24'

  return (
    <section
      className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#070B14]/90 px-4 py-6 backdrop-blur-sm"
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
            <span className="pulse-soft mb-2 rounded-full border border-lime-400/60 bg-lime-400/10 px-2 py-1 font-hud text-[10px] font-bold tracking-wider text-lime-300 uppercase">
              new best
            </span>
          )}
        </div>
        <div className="mt-1 font-hud text-[10px] tracking-wider text-slate-500 uppercase">
          best {Math.max(best, hud.score)}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Stat label="Task" value={`${Math.floor(hud.progress)}%`} accent="#A3E635" />
          <Stat label="Best combo" value={`x${hud.bestStreak}`} accent="#FBBF24" />
          <Stat label="Time in flow" value={`${Math.floor(hud.flowSeconds)}s`} accent="#22D3EE" />
          <Stat label="Handled" value={String(hud.handled)} />
          <Stat label="Missed" value={String(hud.missed)} accent={hud.missed > 0 ? '#FB7185' : undefined} />
          <Stat label="Debt left" value={String(hud.debtCount)} />
        </div>

        <button
          type="button"
          onClick={onRetry}
          className="mt-5 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-6 py-3 text-lg font-black tracking-wide text-slate-950 shadow-[0_0_36px_rgba(163,230,53,0.28)] transition hover:bg-lime-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime-200 active:scale-[0.98]"
        >
          <span aria-hidden="true">↻</span> PLAY AGAIN
        </button>
        <p className="mt-2 font-hud text-[10px] tracking-wider text-slate-500 uppercase">
          press Enter to restart
        </p>
      </div>
    </section>
  )
}
