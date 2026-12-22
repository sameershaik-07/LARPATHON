# TABSTORM — Short Design Spec (2026-12-22)

## Intent & why

LARPATHON PS: "Turn Your Real Problem Into a Playable Game" — pick a real problem, show what it feels
like **and how you actually solve it**. Selected problem: notification overload while trying to
finish one focused task before a deadline. The PS's own example warns against "just dodging cars", so
every mechanic must be a real coping strategy (triage, honest snoozing, Do Not Disturb), not an
obstacle reskin.

## Goals

- Zero login wall: Start Screen + 3-line How to Play + big Play button → game in < 2 s.
- Vite + React + TS + Tailwind; `<canvas>` + rAF for falling cards/bars; Web Audio oscillators for
  beeps/throttle alarm/clicks; zero audio files.
- One serverless `api/ai.ts` → `/api/ai`, secret key only in Vercel env vars; `fetch('/api/ai')`
  from the client.
- Crash-proof local fallback array of cards in TypeScript; slow/rate-limited AI never freezes play.
- 90-second round, replayable, mobile-friendly, judges play a full run in one slot.
- 5-minute deploy: new public GitHub repo → Vercel import → env var → live URL → Devpost.

## Non-goals / anti-goals

- No auth, DB, leaderboards, multiplayer, real notification integration, or persistence beyond
  best score + mute.
- No image/audio/font assets, no external CDN, no analytics.
- No "correct answer" quiz layer; skill = *when to spend focus*.
- Failure = the game ever waiting on `/api/ai`, or a key reaching the browser bundle.

## Constraints

- Hackathon guide F1–F4, B1–B5 (see `docs/HACKATHON_GUIDE.md`); PS submission by 6:00 PM IST:
  playable link, public repo created after 11:45 AM today, 90-sec video, two Devpost sentences.
- 6-hour build window → wire first, polish last. Pure `rules.ts` is the only unit-tested module.
- Mobile: 360 px, ≥48 px targets, no horizontal scroll. AudioContext on first user gesture.

## Approaches considered

- **A Morning-traffic dodge (the PS example):** rejected — undifferentiated, half the room will copy.
- **B Budget / fridge / dishes / small-talk simulators:** rejected — slower, weaker fit for falling
  cards, bars, throttle alarms and oscillator beeps.
- **C TABSTORM falling-card triage (picked):** authentic to a hackathon day, 1:1 with the mandated
  stack, mechanics = coping strategies, AI is cosmetic garnish with a guaranteed local fallback.

## What the builder does

- Scaffold Vite + Tailwind; `src/game/` (state, rules, loop, render, waves), `src/audio/osc.ts`,
  `src/lib/deck.ts` + `src/data/localFallback.ts`, `src/components/` overlays, `api/ai.ts`.
- Exact interfaces, constants, rules matrix, wave table, scoring formula, API contract and
  verification gates: `docs/SRS.md`.
- Exact task order with checkboxes: `docs/superpowers/plans/2026-12-22-tabstorm-build.md`.
- Look/feel: `DESIGN.md`. Judge script + Devpost copy: `docs/DEMO.md`.

## What's left to the builder

Implementation Tasks 1–12, Vercel deploy, 90-second video, Devpost submission. Update `Status.md`
on every change; sync PRD/SRS if behavior changes.
