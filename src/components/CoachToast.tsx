import type { CoachHint } from '../lib/coach'

interface CoachToastProps {
  hint: CoachHint | null
  onDismiss: () => void
}

export function CoachToast({ hint, onDismiss }: CoachToastProps) {
  if (!hint) return null
  const color = hint.tone === 'warn' ? 'border-rose-500/40 bg-rose-500/10 text-rose-200' : 'border-cyan-400/40 bg-cyan-400/10 text-cyan-200'
  return (
    <div className={`pointer-events-auto absolute bottom-24 left-1/2 z-20 -translate-x-1/2 rounded-xl border px-3 py-2 text-xs font-medium shadow-lg backdrop-blur-sm ${color}`}>
      <div className="flex items-center gap-2">
        <span>{hint.text}</span>
        <button type="button" onClick={onDismiss} className="rounded px-1 text-[10px] opacity-70 hover:opacity-100" aria-label="Dismiss hint">
          ✕
        </button>
      </div>
    </div>
  )
}
