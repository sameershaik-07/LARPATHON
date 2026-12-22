import type { HudSnapshot } from '../game/state'
import { getBestRun } from '../lib/storage'

interface FocusReportProps {
  hud: HudSnapshot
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

function recommendation(hud: HudSnapshot): string {
  if (hud.missed >= 4) return 'You missed several must-handle pings. Try Do Now earlier next run.'
  if (hud.contextSwitches >= 6) return 'Heavy context switching. Batch replies instead of reacting instantly.'
  if (hud.debtReturned > 0) return 'Snoozed pings came back. Defer less, or clear debt before it returns.'
  if (hud.dndUses === 0) return 'You never used DND. It is the strongest recovery tool.'
  return 'Strong run. Protect flow by keeping must-handle pings out of the lane.'
}

export function FocusReport({ hud }: FocusReportProps) {
  const samples = hud.focusSamples.length > 0 ? hud.focusSamples : [Math.round(hud.focus)]
  const ghost = getBestRun()
  const lowest = Math.min(...samples)
  const highest = Math.max(...samples)
  const avg = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length)

  return (
    <div className="mt-4 rounded-2xl border border-cyan-400/20 bg-slate-950/50 p-3 text-left">
      <p className="mb-2 font-hud text-[10px] tracking-[0.25em] text-cyan-300 uppercase">
        Focus report
      </p>
      <div className="mb-2 h-16 w-full overflow-hidden rounded-lg border border-white/5 bg-slate-900/70">
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-full w-full">
          {ghost.length > 1 && (
            <polyline
              fill="none"
              stroke="#FBBF24"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.5"
              points={ghost
                .map((v, i) => `${(i / Math.max(1, ghost.length - 1)) * 100},${40 - (v / 100) * 40}`)
                .join(' ')}
            />
          )}
          <polyline
            fill="none"
            stroke="#22D3EE"
            strokeWidth="1.5"
            points={samples
              .map((v, i) => `${(i / Math.max(1, samples.length - 1)) * 100},${40 - (v / 100) * 40}`)
              .join(' ')}
          />
        </svg>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label="Lowest focus" value={String(lowest)} accent={lowest < 30 ? '#FB7185' : undefined} />
        <Stat label="Avg focus" value={String(avg)} />
        <Stat label="Peak focus" value={String(highest)} accent="#A3E635" />
        <Stat label="Context switches" value={String(hud.contextSwitches)} />
        <Stat label="DND uses" value={String(hud.dndUses)} />
        <Stat label="Debt returned" value={String(hud.debtReturned)} />
      </div>
      <p className="mt-2 text-[11px] leading-snug text-slate-300">{recommendation(hud)}</p>
    </div>
  )
}
