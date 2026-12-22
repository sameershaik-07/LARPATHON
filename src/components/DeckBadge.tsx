import type { DeckSource } from '../game/state'

export function DeckBadge({
  source,
  className = '',
}: {
  source: DeckSource
  className?: string
}) {
  const isAi = source === 'ai'
  return (
    <span
      className={`items-center gap-1.5 rounded-full border px-2.5 py-1 font-hud text-[10px] tracking-wider uppercase ${
        isAi
          ? 'border-cyan-400/50 bg-cyan-400/10 text-cyan-300'
          : 'border-slate-600/70 bg-slate-800/60 text-slate-400'
      } ${className}`}
      title={
        isAi
          ? 'Fresh AI-generated notification text is active'
          : 'Local fallback deck active — AI text loads in the background'
      }
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${isAi ? 'bg-cyan-300' : 'bg-slate-500'}`}
        aria-hidden="true"
      />
      deck: {isAi ? 'ai' : 'local'}
    </span>
  )
}
