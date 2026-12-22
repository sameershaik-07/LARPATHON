import type { Action } from '../game/state'

interface TouchControlsProps {
  onAction: (action: Action) => void
}

const BUTTONS: Array<{
  action: Action
  keyHint: string
  label: string
  ring: string
  text: string
}> = [
  {
    action: 'dismiss',
    keyHint: '1',
    label: 'DISMISS',
    ring: 'border-focus/40 hover:border-focus hover:bg-focus/10',
    text: 'text-focus/90',
  },
  {
    action: 'defer',
    keyHint: '2',
    label: 'DEFER',
    ring: 'border-line/50 hover:border-line hover:bg-muted/10',
    text: 'text-ink/90',
  },
  {
    action: 'do-now',
    keyHint: '3',
    label: 'DO NOW',
    ring: 'border-combo/50 hover:border-combo hover:bg-combo/10',
    text: 'text-combo/90',
  },
]

export function TouchControls({ onAction }: TouchControlsProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-center gap-2 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:gap-3">
      {BUTTONS.map((b) => (
        <button
          key={b.action}
          type="button"
          onClick={() => onAction(b.action)}
          className={`pointer-events-auto flex min-h-12 max-w-44 flex-1 touch-manipulation items-center justify-center gap-1.5 rounded-xl border bg-surface/85 px-2 py-2 text-xs font-extrabold tracking-wider backdrop-blur-sm transition active:scale-95 sm:gap-2 sm:px-3 sm:text-sm ${b.ring} ${b.text}`}
          aria-label={`${b.label} active card (key ${b.keyHint})`}
        >
          <span className="rounded border border-line/40 bg-surface-2 px-1.5 py-0.5 font-hud text-[10px] font-bold text-muted">
            {b.keyHint}
          </span>
          {b.label}
        </button>
      ))}
    </div>
  )
}
