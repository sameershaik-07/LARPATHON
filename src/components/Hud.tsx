import type { HudSnapshot } from '../game/state'
import { multiplier } from '../game/rules'
import { DeckBadge } from './DeckBadge'

interface HudProps {
  hud: HudSnapshot
  muted: boolean
  onToggleMute: () => void
  onPause: () => void
  onShield: () => void
  coop?: boolean
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

function Bar({
  label,
  value,
  display,
  color,
}: {
  label: string
  value: number
  display: string
  color: string
}) {
  const pct = Math.min(100, Math.max(0, value))
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-baseline justify-between gap-2 font-hud text-[10px] tracking-wider text-slate-400">
        <span>{label}</span>
        <span style={{ color }}>{display}</span>
      </div>
      <div
        className="h-2.5 w-28 overflow-hidden rounded-full bg-slate-800/90 ring-1 ring-white/10 sm:h-3 sm:w-44"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <div
          className="bar-fill h-full rounded-full transition-colors duration-300"
          style={{ width: `${pct}%`, backgroundColor: color, boxShadow: `0 0 12px ${color}55` }}
        />
      </div>
    </div>
  )
}

export function Hud({ hud, muted, onToggleMute, onPause, onShield, coop }: HudProps) {
  const focusColor = hud.focus < 30 ? '#FF5C7A' : '#22D3EE'
  const shieldReady = hud.shieldCharges > 0 && hud.shieldCooldownLeft <= 0 && !hud.shieldActive
  const comboHot = hud.combo >= 5

  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-0 z-20 border-b border-white/5 bg-[#050816]/95 backdrop-blur-sm"
      style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}
    >
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-2 py-2 sm:gap-x-5 sm:px-4 sm:py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:gap-x-5">
        <Bar
          label="FOCUS"
          value={hud.focus}
          display={String(Math.round(hud.focus))}
          color={focusColor}
        />
        <Bar
          label="TASK"
          value={hud.progress}
          display={`${Math.floor(hud.progress)}%`}
          color="#34D399"
        />
      </div>

      <div className="flex w-full flex-wrap items-center justify-between gap-1.5 font-hud text-[11px] sm:w-auto sm:justify-end sm:gap-2.5 sm:text-xs">
        <span className="rounded bg-slate-900/70 px-1.5 py-0.5 text-slate-200 tabular-nums">
          {formatTime(hud.timeLeft)}
        </span>
        <span className="rounded border border-cyan-400/40 bg-slate-900/70 px-1.5 py-0.5 text-cyan-300">
          W{hud.wave}
        </span>
        {coop && (
          <span className="rounded border border-emerald-400/40 bg-emerald-400/10 px-1.5 py-0.5 font-hud text-[10px] text-emerald-300">
            CO-OP
          </span>
        )}
        <span
          key={hud.combo}
          className={`rise-in rounded bg-slate-900/70 px-1.5 py-0.5 tabular-nums ${
            comboHot ? 'pulse-soft text-amber-300' : 'text-slate-400'
          }`}
          title="Combo streak"
        >
          x{hud.combo}
          {hud.combo > 0 && (
            <span className="ml-1 text-[9px] opacity-80">×{multiplier(hud.combo).toFixed(1)}</span>
          )}
        </span>

        <button
          type="button"
          onClick={onShield}
          className={`pointer-events-auto inline-flex min-h-12 items-center gap-1.5 rounded-lg border px-2.5 py-1 font-hud text-[11px] tracking-wide uppercase transition active:scale-95 sm:min-h-8 ${
            hud.shieldActive
              ? 'pulse-soft border-amber-300 bg-amber-300/20 text-amber-200'
              : shieldReady
                ? 'border-amber-400/60 bg-slate-900/80 text-amber-300 hover:bg-amber-400/15'
                : 'border-slate-700 bg-slate-900/70 text-slate-500'
          }`}
          aria-label="Activate Do Not Disturb shield (Space)"
          title={
            hud.shieldActive
              ? 'DND active — spawns paused, focus regenerating'
              : hud.shieldCharges <= 0
                ? 'No DND charges left'
                : hud.shieldCooldownLeft > 0
                  ? `DND recharging: ${hud.shieldCooldownLeft.toFixed(1)}s`
                  : 'Activate DND (Space): 5s shield, stops spawns'
          }
        >
          <span>DND</span>
          <span aria-hidden="true" className="tracking-tight">
            {[0, 1, 2].map((i) => (
              <span key={i} className={i < hud.shieldCharges ? 'text-amber-300' : 'text-slate-600'}>
                {'\u25CF'}
              </span>
            ))}
          </span>
        </button>

        <DeckBadge source={hud.deckSource} className="hidden sm:inline-flex" />

        <button
          type="button"
          onClick={onToggleMute}
          className="pointer-events-auto inline-flex min-h-12 min-w-12 items-center justify-center rounded-lg border border-slate-700 bg-slate-900/80 px-2 font-hud text-[11px] text-slate-300 transition hover:border-cyan-400/50 active:scale-95 sm:min-h-8 sm:min-w-9"
          aria-label={muted ? 'Unmute sound (M)' : 'Mute sound (M)'}
          title={muted ? 'Unmute (M)' : 'Mute (M)'}
        >
          {muted ? 'MUTE' : 'SND'}
        </button>
        <button
          type="button"
          onClick={onPause}
          className="pointer-events-auto inline-flex min-h-12 min-w-12 items-center justify-center rounded-lg border border-slate-700 bg-slate-900/80 px-2 font-hud text-[11px] text-slate-300 transition hover:border-cyan-400/50 active:scale-95 sm:min-h-8 sm:min-w-9"
          aria-label="Pause game (Esc)"
          title="Pause (Esc)"
        >
          II
        </button>
      </div>
      </header>
    </div>
  )
}
