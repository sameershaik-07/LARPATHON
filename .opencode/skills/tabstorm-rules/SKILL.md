---
name: tabstorm-rules
description: Enforce LARPATHON TABSTORM game mechanics, scoring formulas, crash-proof AI-fallback rules, and the zero-login-wall / no-assets constraints while building or reviewing the game.
---

# TABSTORM Rules (LARPATHON 2026)

## Non-negotiable constraints

- **Zero login wall:** judges land on a Start Screen with exactly 3 How-to-Play lines and a big
  Play button. No auth, no loading screen, no asset fetches before gameplay.
- **Crash-proof:** the game starts on `src/data/localFallback.ts` (~40 cards). `fetch('/api/ai')` is
  background-only with a 5 s timeout; the game must be fully playable offline and when `/api/ai`
  returns 404/429/500.
- **Safe keys:** `GEMINI_API_KEY` / `OPENROUTER_API_KEY` read only inside `api/ai.ts` from Vercel
  Environment Variables. Never `VITE_*`, never in `src/`, never commit `.env`.
- **`/api/ai` always returns 200** with `{cards, source, generatedAt}`; `source` is `"ai"` or
  `"fallback"`. Server timeout 4 s. Validate AI output: `app` whitelist, `sender` ≤32, `text` ≤90,
  `priority`/`tone` enums, control chars stripped, `count` capped 24.
- **Zero audio files:** all sounds from Web Audio oscillators in `src/audio/osc.ts`; `AudioContext`
  created inside the first user gesture (Play click). Master gain 0.15; `M` mutes.
- **One `<canvas>`, one rAF loop:** fixed 1/60 s timestep, max frame delta 0.25 s; state in a
  mutable ref; React HUD from a 10 Hz snapshot. No per-frame React re-render.
- **Pure rules:** all math in `src/game/rules.ts`; render/audio/input are read-only consumers.

## Mechanics (source of truth: `docs/SRS.md` §4–§6)

- 90-second round; 3 lanes; falling cards; lowest card is active; wave table 5 × 18 s
  (1.6→0.65 s interval, 110→230 px/s); `@everyone` boss burst at t=72 s with 6 cards (≥2 must-handle).
- Actions: `1`/Dismiss, `2`/Defer, `3`/Do Now (also `J/K/L`); `Space` = DND Shield; `M` mute;
  `Esc` pause; `Enter` Play/Retry; `Tab` cycles active card. ≥48 px touch buttons.
- Focus 0–100, starts 100; passive regen 1.5/s, DND regen 6/s; land penalties 8 / 14 (must-handle)
  / 12 (debt); wrong Dismiss −12 and `missed+1`; Do Now −12 (+ extra −4 on can-ignore).
- **Task Progress only advances while `focus ≥ 50` and no Do Now is pending**, at 1.6 %/s with
  combo ≥5 → ×1.25 and ≥10 → ×1.5. Ignoring everything must NOT win — this is the PS requirement.
- Defer: +5 pts, debt +1, re-enters after 8 s as 2 stacked cards; `DEBT_LIMIT=6` overflow alarm.
- DND Shield: 3 charges, 5 s duration, 10 s cooldown, stops spawns.
- Outcomes: progress 100% → "Shipped it!"; focus ≤ 0 → "Burnout"; 90 s → "Almost shipped".
- Score = triagePoints (10×mult dismiss / 25×mult handled / +5 defer, `mult=min(1+combo/10,3)`)
  + `floor(progress)×20` + `bestStreak×15` + `floor(flowSeconds)×10` − `missed×15`.

## Failure modes that must never happen

- Start Screen awaiting any network call, or an error dialog that stops the round.
- A key in the browser bundle (`grep -R "sk-" dist/` must be empty).
- A 5xx from `/api/ai`, or a retry storm on rate limits.
- Audio created before a user gesture; image/font/audio asset files under `public/`.
- Horizontal scroll at 360 px, or touch targets < 48 px.
