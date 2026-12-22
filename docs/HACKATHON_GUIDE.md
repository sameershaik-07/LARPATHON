# LARPATHON 2026 — Hackathon Guide (condensed, verified)

**Event:** LARPATHON · Dec 22, 2026 · **11:45 AM → 6:00 PM IST** (6 h)
**Problem statement:** *"Turn Your Real Problem Into a Playable Game"* — pick a real problem you
face right now; build a playable game that shows what the problem feels like **and how you actually
face, handle, or solve it**. The worked example (morning traffic) uses a Game Element / The Problem /
How You Solve It table; "instead of just dodging cars, the game turns his real-life choices into
mechanics". Other suggested ideas: notification overload while focusing, hostel dishes, tight monthly
budget, fridge cooking, awkward family small talk.
**Source:** `LARPATHON Problem Statement.pdf` (1 page; extract with
`pdftotext -layout "LARPATHON Problem Statement.pdf" -`).

## 1. Selected PS

**Notification overload while trying to finish one focused task** → **TABSTORM**.
Chosen over the traffic example (everyone will copy it) and the slower ideas (budget/fridge/dishes)
because it is authentic to a hackathon day, maps 1:1 to the mandated stack (falling cards, bars,
throttle alarms, oscillator beeps), and every mechanic is a real coping strategy.

## 2. Mandated frontend constraints

| # | Constraint | How TABSTORM satisfies it |
|---|---|---|
| F1 | Vite + React + TypeScript + Tailwind CSS | `npm create vite@latest . -- --template react-ts` + `tailwindcss @tailwindcss/vite` |
| F2 | `requestAnimationFrame` (or React interval + `<canvas>`) for smooth bars / waveforms / falling cards | One canvas, fixed 1/60 s rAF loop, falling cards + HUD bars |
| F3 | Native Web Audio API (tiny oscillator functions) for beeps, throttle alarms, clicks — **zero audio files** | `src/audio/osc.ts`; `AudioContext` on first user gesture |
| F4 | Zero login wall: crisp Start Screen, 3-line How to Play, big Play button | `StartScreen.tsx` — no auth, no loading screen |

## 3. Mandated AI backend constraints

| # | Constraint | How TABSTORM satisfies it |
|---|---|---|
| B1 | **Never** put Gemini/OpenRouter key in frontend React code or push `.env` to a public repo | Key read only in `api/ai.ts` from Vercel env vars |
| B2 | Single serverless function at `/api/ai.ts` (Vercel auto-turns `/api/*` into a live endpoint) | `api/ai.ts` at repo root → `/api/ai` |
| B3 | Browser game calls `fetch('/api/ai')` | `src/lib/deck.ts`, background, 5 s timeout |
| B4 | Serverless function uses the secret key stored in Vercel Environment Variables | `process.env.GEMINI_API_KEY` (or `OPENROUTER_API_KEY`) |
| B5 | **Crash-proof:** always include a local fallback array of events/cards in TypeScript; on slow call or rate limit the game switches seamlessly to local data and never freezes | `src/data/localFallback.ts` (~40 cards); game starts on local deck, AI only refreshes text |

## 4. 5-minute live deployment flow

1. Create a **brand-new public GitHub repository** after kickoff today (after 11:45 AM IST).
2. Push the Vite + React project: `git push -u origin main`.
3. Import the repo into Vercel; add the AI API key in **Project Settings → Environment Variables**;
   click **Deploy**. Every `git push` automatically updates the live game URL.
4. *(Optional, $250 prize & bonus points)* Claim a free **Name.com** promo code from Larpathon
   resources, register a clever domain, connect it in **Vercel → Settings → Domains**.
5. Paste the live URL into **Devpost** as the **Playable Game Link**.

## 5. What to submit by 6:00 PM IST

- [ ] **Playable game link** — browser-playable, judges play immediately.
- [ ] **Public GitHub repo** — created after 11:45 AM IST on Dec 22, 2026.
- [ ] **90-second demo video** — show the real problem and how the game mechanics tackle it.
- [ ] **Two sentences on Devpost** — explain the real problem and how the game solves it.
  Ready-to-paste copy in [`DEMO.md`](DEMO.md#devpost-copy).

## 6. 6-hour execution clock

| Offset | Work | Doc |
|---|---|---|
| 0:00–0:30 | Scaffold, create public repo, push, import to Vercel, deploy hello-world **first** | build plan Task 1 |
| 0:30–1:30 | Canvas rAF engine, 3 lanes, falling cards, target + actions | Tasks 2–3 |
| 1:30–2:30 | Focus Bar, Snooze Debt, DND Shield, Task Progress, waves, boss, score, win/lose | Tasks 4–6 |
| 2:30–3:00 | Web Audio, Start/How-to-Play/End screens, Tailwind neon polish | Tasks 7–8 |
| 3:00–3:40 | `api/ai.ts` + fallback deck + timeouts; test both paths on Vercel | Task 9 |
| 3:40–4:20 | Balance, mobile/touch, mute, incognito-judge test | Task 10 |
| 4:20–5:00 | Record 90-sec demo, Devpost copy, README mechanics table | Task 11 |
| 5:00–6:00 | Buffer: bug fixes, optional domain, final push, verify live URL, submit | Task 12 |

## 7. Judging heuristics (why this concept wins)

- **Personal truth**: a hackathon day *is* a notification storm; the demo video can open on the real screen.
- **Mechanics mirror coping strategies**: the 3-column table in `README.md`/`PRD.md` makes the
  "not just dodging" requirement explicit.
- **AI is garnish, not dependency**: satisfies B1–B5 while B5 guarantees no judging-day freeze.
- **90-second rounds**: judges finish a full run; instant replay with Play Again.
