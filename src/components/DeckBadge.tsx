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
          ? 'border-focus/50 bg-focus/10 text-focus'
          : 'border-line/70 bg-surface-2/60 text-muted'
      } ${className}`}
      title={
        isAi
          ? 'Fresh AI-generated notification text is active'
          : 'Local fallback deck active — AI text loads in the background'
      }
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${isAi ? 'bg-focus' : 'bg-muted/60'}`}
        aria-hidden="true"
      />
      deck: {isAi ? 'ai' : 'local'}
    </span>
  )
}
