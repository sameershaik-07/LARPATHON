# TABSTORM — Game Design & Feel

**Version:** 1.0 · **Date:** 2026-12-22 · **Companion:** `docs/PRD.md` (requirements), `docs/SRS.md` (implementation numbers)

## 1. Design pillars

1. **It must feel like my actual desk at 5 PM.** Three lanes of falling cards, a rising ping rate,
   a siren when the storm spikes, and one small progress bar for the work that is not getting done.
2. **Every mechanic is a real coping strategy.** Dismiss / Defer / Do Now / DND map to what I
   actually do; Snooze Debt encodes the cost of "I'll reply later".
3. **No dodge-only win.** The Task Progress bar only moves while focus ≥ 50, so ignoring everything
   loses. Balance protecting attention with handling what matters.
4. **Judges must be playing within 2 seconds.** No login, no loading, no asset fetches, no tutorial
   overlay beyond 3 lines.
5. **Arcade first**: 60 fps, short rounds, chunky feedback, oscillator beeps, neon terminal look.

## 2. Mechanics → problem → solution (canonical table)

| Game Element | The Problem | How You Solve It |
|---|---|---|
| Focus Bar | Every ping that lands drains focus; zero ends the run | Protect attention instead of clearing every card |
| Falling notification cards (3 lanes) | Pings arrive faster than you can read them | Triage: Dismiss / Defer / Do Now |
| Snooze Debt | "I'll reply later" piles up | Defer is cheap now, expensive later — batch honestly |
| Do Now | Replying costs a big focus chunk | Spend focus only on must-handle pings |
| DND Shield | Constant interruption | Do Not Disturb — stops spawns, regenerates focus |
| Task Progress bar | Work only moves in flow | Ignoring everything also fails |
| Throttle Alarm + 5 waves | Storms escalate near the deadline | Bank shields, keep a combo streak |
| `@everyone` boss burst | Group-project moment | Clear debt first, then shield |
| End screen | — | Deep Work Score, time in flow, task %, real-day takeaway |

## 3. Screen-by-screen

### S1 — Start Screen (React overlay, no canvas yet)

- Big title `TABSTORM` + one-line subtitle: *"Survive the notification flood. Ship the task."*
- **Exactly 3 lines of How to Play:**
  1. `1/2/3 → Dismiss · Defer · Do Now` (or `J/K/L`)
  2. `SPACE → Do Not Disturb (3 charges) · M → mute`
  3. `Keep Focus above zero and ship the Task bar before 90s`
- Big **PLAY** button (≥64 px tall), plus a tiny `local deck · AI text loading in background` badge.
- No account, no name entry, no difficulty picker, no "continue" gating.

### S2 — Playing (canvas + Tailwind HUD)

```
┌──────────────────────────────────────────────────────────┐
│  FOCUS ████████████░░░░   TASK █████░░░░░░░  01:12  W3 │  ← HUD (DOM, 10 Hz)
│  combo ×7            shields ●●○        deck: ai          │
├──────────────┬──────────────┬──────────────┤
│   lane 0     │   lane 1     │   lane 2     │
│  ┌────────┐  │              │  ┌────────┐  │
│  │WhatsApp│  │              │  │Instagram│  │  ← cards fall
│  │"final  │  │              │  │"3 people│  │
│  │ deck?" │  │              │  │ you know│  │
│  └────────┘  │              │  └────────┘  │  ← active card outlined
│              │  ┌────────┐  │              │
│              │  │ GitHub │  │              │
│              │  │"PR #42 │  │              │
│              │  │ review"│  │              │
│══════════════╪══╧════════╧══╪══════════════╡  ← action line (y = H-90)
│ [1 DISMISS]  │  [2 DEFER]   │  [3 DO NOW]  │  ← ≥48 px touch buttons
└──────────────────────────────────────────────────────────┘
```

- Active card = lowest card (closest to the action line), marked with a neon outline; clicking/tapping
  any card makes it active; after a resolution the next lowest becomes active automatically.
- Card color by app (WhatsApp green, Discord indigo, Instagram pink, Gmail red, GitHub slate,
  Calendar amber, Slack purple, LinkedIn blue). `must-handle` cards get a pulsing left stripe.
- Wave banners (`WAVE 3 — throttle alarm`) fade in/out over the canvas for 1.2 s.

### S3 — Paused (`Esc`)

Dim overlay, "PAUSED", resume button. Simulation and audio suspend; no cards spawn while paused.

### S4 — Game Over (React overlay)

- Outcome headline: **"Shipped it!"** / **"Burnout"** / **"Almost shipped"**.
- Stats: Deep Work Score, Task %, best combo, time in flow, missed must-handles, debt left.
- One real-day takeaway line, e.g. *"You cleared 18 pings and still shipped — DND did the heavy
  lifting."* or *"You answered everything and shipped nothing. Sound familiar?"*
- Big **PLAY AGAIN** button; `Enter` also restarts. Best score shown from `localStorage`.

## 4. Visual language

| Token | Value | Use |
|---|---|---|
| `bg` | `#070B14` | page / canvas background |
| `panel` | `#111A2B` | card background, panels |
| `line` | `rgba(148,163,184,.18)` | lane separators, action line |
| `cyan` | `#22D3EE` | focus bar, active outline, primary buttons |
| `lime` | `#A3E635` | task progress, win text |
| `amber` | `#FBBF24` | must-handle stripe, DND shield, warnings |
| `rose` | `#FB7185` | focus loss, burnout, siren flashes |
| `text` | `#E2E8F0` / `#94A3B8` | primary / secondary |

- Font: system UI stack + `ui-monospace, SFMono-Regular, Menlo` for HUD numbers. No web fonts.
- Cards: rounded rect (radius 10), 1 px colored border, app name in bold mono, sender in 11 px,
  text in 13 px wrapping to 2 lines. Cards are ~150×76 px at desktop, scale with lane width.
- Bars: animated width with a 120 ms CSS transition; focus bar flips to rose below 30.
- Juice: ±6 px screen shake on focus loss, 8-particle burst on resolution, 200 ms card flash,
  combo counter scale-pulse, wave banner slide, subtle scanline overlay (CSS gradient, no image).

## 5. Audio design (`src/audio/osc.ts`)

`AudioContext` created on the first Play click; master gain 0.15; `M` toggles mute (persisted).
Each helper creates a short oscillator + gain envelope and stops itself.

| Event | Sound | Spec |
|---|---|---|
| Button click | `click()` | square 660 Hz, 40 ms |
| Correct Dismiss | `beep()` | sine 880 Hz, 70 ms |
| Must-handle Do Now | `beep()` | triangle 520→760 Hz, 120 ms |
| Defer | `beep()` | sine 420 Hz, 90 ms |
| Wrong play / landed card | `error()` | sawtooth 180→90 Hz, 180 ms |
| Combo ≥5 / ≥10 | `combo()` | 2-note arpeggio (660/990 Hz) |
| Wave change / spike | `siren()` ("throttle alarm") | triangle 440↔880 Hz, 3 × 140 ms |
| DND active | `shieldHum()` | sine 220 Hz, 300 ms fade |
| Win / lose | `fanfare()` | 3 ascending / descending notes |

## 6. Accessibility & responsive

- Keyboard-first: `1/2/3` or `J/K/L`, `Space`, `M`, `Enter`, `Esc`, `Tab` to cycle active card.
- Touch: three ≥48 px action buttons + tap-to-target cards; no hover-only affordances.
- 360 px wide: single-column HUD wrap, canvas fits container width, no horizontal scroll.
- `prefers-reduced-motion`: disable shake/particles/scanlines; bars still animate briefly.
- All canvas text has DOM equivalents in the HUD for screen readers; `aria-live="polite"` on wave
  and outcome announcements.
- Mute available on the Start Screen and during play; audio never auto-plays.

## 7. Non-goals

No accounts, leaderboards, persistence beyond best score/mute, backend database, multiplayer,
real notification integrations, image/audio assets, external fonts, analytics, or ads. No "correct
answer" quiz layer — the tension is *when to spend focus*, not memorization.
