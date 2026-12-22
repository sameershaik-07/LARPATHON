import type { ReactNode } from 'react'
import { useState } from 'react'
import type { DeckSource } from '../game/state'
import { DeckBadge } from './DeckBadge'
import { ACHIEVEMENTS, loadUnlocked } from '../lib/achievements'
import { t } from '../lib/i18n'
import { DIFFICULTY_CONFIG, type Difficulty } from '../game/state'
import type { GameSettings } from '../lib/settings'

interface StartScreenProps {
  onPlay: () => void
  muted: boolean
  onToggleMute: () => void
  deckSource: DeckSource
  settings: GameSettings
  onSettingsChange: (next: GameSettings) => void
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-white/20 bg-slate-800 px-1.5 py-0.5 font-hud text-[11px] font-bold text-cyan-200">
      {children}
    </kbd>
  )
}

export function StartScreen({ onPlay, muted, onToggleMute, deckSource, settings, onSettingsChange }: StartScreenProps) {
  const unlocked = loadUnlocked()
  const unlockedCount = ACHIEVEMENTS.filter((a) => unlocked.has(a.id)).length
  const [showSettings, setShowSettings] = useState(false)

  function update(patch: Partial<GameSettings>) {
    onSettingsChange({ ...settings, ...patch })
  }

  return (
    <section
      className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 overflow-y-auto bg-[#050816] px-4 py-6 text-center sm:gap-5"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 0%, rgba(34,211,238,0.14), transparent 55%), radial-gradient(circle at 50% 100%, rgba(52,211,153,0.08), transparent 50%)',
      }}
      aria-label="TABSTORM start screen"
    >
      <div className="flex flex-col items-center gap-1.5">
        <p className="font-hud text-[10px] tracking-[0.35em] text-slate-400 uppercase sm:text-xs">
          LARPATHON 2026 · Notification overload, playable
        </p>
        <h1
          className="bg-gradient-to-br from-cyan-300 via-cyan-400 to-emerald-300 bg-clip-text font-hud text-5xl font-black tracking-tighter text-transparent sm:text-7xl"
          style={{ textShadow: '0 0 46px rgba(34,211,238,0.28)' }}
        >
          TABSTORM
        </h1>
        <p className="max-w-md text-sm text-slate-300 sm:text-base">
          Survive the notification flood. Ship the task.
        </p>
        <p className="font-hud text-[10px] tracking-[0.25em] text-slate-500 uppercase">
          {t('achievements', settings.locale)} {unlockedCount}/{ACHIEVEMENTS.length}
        </p>
      </div>
      <div className="rise-in w-full max-w-md rounded-2xl border border-white/10 bg-slate-900/75 p-4 text-left shadow-2xl shadow-black/40">
        <p className="mb-2 font-hud text-[10px] tracking-[0.25em] text-cyan-300 uppercase">
          {t('howToPlay', settings.locale)}
        </p>
        <ol className="space-y-2.5 text-[13px] leading-snug text-slate-200 sm:text-sm">
          <li>
            <Kbd>1</Kbd> Dismiss · <Kbd>2</Kbd> Defer · <Kbd>3</Kbd> Do Now{' '}
            <span className="text-slate-500">(or J / K / L, tap a card)</span>
          </li>
          <li>
            <Kbd>SPACE</Kbd> Do Not Disturb, 3 charges · <Kbd>M</Kbd> mute · <Kbd>ESC</Kbd>{' '}
            pause
          </li>
          <li>
            Keep <span className="text-cyan-300">Focus</span> above zero and ship the{' '}
            <span className="text-emerald-300">Task</span> bar before 90 seconds run out
          </li>
        </ol>
      </div>

      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          className="inline-flex min-h-9 items-center justify-center rounded-full border border-slate-700 bg-slate-900/70 px-4 font-hud text-[10px] tracking-wider text-slate-300 uppercase transition hover:border-cyan-400/50 active:scale-95"
        >
          {showSettings ? 'hide settings' : 'settings'}
        </button>
        {showSettings && (
          <div className="rise-in w-full max-w-md rounded-2xl border border-white/10 bg-slate-900/75 p-4 text-left shadow-2xl shadow-black/40">
            <p className="mb-2 font-hud text-[10px] tracking-[0.25em] text-cyan-300 uppercase">Settings</p>
            <label className="mb-2 block text-xs text-slate-300">
              Difficulty
              <select
                value={settings.difficulty}
                onChange={(e) => update({ difficulty: e.target.value as Difficulty })}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 font-hud text-xs text-slate-100"
              >
                {(['student', 'deadline', 'crunch'] as Difficulty[]).map((d) => (
                  <option key={d} value={d}>
                    {d} ({DIFFICULTY_CONFIG[d].shieldCharges} DND)
                  </option>
                ))}
              </select>
            </label>
            <div className="mb-2 grid grid-cols-2 gap-2 text-xs text-slate-300">
              {[
                ['reducedMotion', 'Reduced motion'],
                ['colorblind', 'Colorblind palette'],
                ['oneHanded', 'One-handed (flip)'],
                ['coachHints', 'Coach hints'],
                ['dailyChallenge', 'Daily challenge'],
                ['notifications', 'Focus reminder'],
                ['coop', 'Co-op standup'],
                ['screenReader', 'Screen reader'],
                ['aiInbox', 'AI inbox rewrite'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(settings[key as keyof GameSettings])}
                    onChange={(e) => update({ [key]: e.target.checked } as Partial<GameSettings>)}
                  />
                  {label}
                </label>
              ))}
            </div>
            <label className="mb-2 block text-xs text-slate-300">
              Language
              <select
                value={settings.locale}
                onChange={(e) => update({ locale: e.target.value as 'en' | 'hi' })}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 font-hud text-xs text-slate-100"
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
              </select>
            </label>
            <label className="block text-xs text-slate-300">
              Custom inbox (one per line)
              <textarea
                value={settings.customInbox}
                onChange={(e) => update({ customInbox: e.target.value })}
                rows={4}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 font-hud text-xs text-slate-100"
                placeholder="Ship the demo by 5pm&#10;Review teammate PR"
              />
            </label>
          </div>
        )}
        <button
          type="button"
          onClick={onPlay}
          className="flex min-h-16 min-w-56 items-center justify-center gap-3 rounded-2xl bg-cyan-400 px-10 py-4 text-xl font-black tracking-wide text-slate-950 shadow-[0_0_44px_rgba(34,211,238,0.38)] transition hover:bg-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200 active:scale-95 sm:text-2xl"
        >
          <span aria-hidden="true">▶</span> {t('play', settings.locale)}
        </button>
        <span className="font-hud text-[10px] tracking-wider text-slate-500 uppercase">
          press Enter to start
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <DeckBadge source={deckSource} className="inline-flex" />
        <button
          type="button"
          onClick={onToggleMute}
          className="inline-flex min-h-12 items-center justify-center rounded-full border border-slate-700 bg-slate-900/70 px-4 font-hud text-[10px] tracking-wider text-slate-300 uppercase transition hover:border-cyan-400/50 active:scale-95 sm:min-h-9"
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
        >
          {muted ? 'sound: off' : 'sound: on'}
        </button>
      </div>

      <p className="max-w-sm font-hud text-[10px] leading-relaxed text-slate-500">
        Triage, snooze debt and DND are real coping strategies. Ignoring every card will not
        ship the task either.
      </p>
    </section>
  )
}
