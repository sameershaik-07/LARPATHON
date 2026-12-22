# TABSTORM — Product Requirements Document (PRD)

**Version:** 1.0 · **Event:** LARPATHON, Dec 22 2026 (11:45 AM–6:00 PM IST) · **PS:** "Turn Your Real Problem Into a Playable Game"
**Source of truth for behavior.** For how it is built, see `docs/SRS.md`. For how to work in the repo, see `AGENTS.md`. For look/feel, see `DESIGN.md`.

---

## 1. Purpose & strategic objective

A 90-second browser arcade game about a **real daily problem**: trying to finish one focused task
before a deadline while ~20 notifications per hour (WhatsApp, Discord, GitHub, Instagram, Gmail,
calendar, "quick call?") hit the screen. Reacting to everything kills the task; ignoring everything
makes me miss the one that matters.

The game exists to **show what the problem feels like** (escalating falling cards, a draining Focus
Bar, a throttle alarm, snoozed pings coming back) and **how I actually handle it** (triage, honest
snoozing, Do Not Disturb, protecting flow long enough to ship the task).

Product priorities, in order:

1. **Zero-friction judging** — land on a Start Screen, click Play, be in the game in < 2 s.
2. **Mechanics = real coping strategies**, not a reskinned dodge game (the PS's explicit ask).
3. **Never freeze** — local fallback deck + bounded AI fetch + no asset loading.
4. **Arcade-snappy** — 60 fps canvas, oscillator audio, chunky feedback, 90-second rounds.

## 2. Problem → mechanics mapping (core deliverable)

| Game Element | The Problem | How You Solve It |
|---|---|---|
| Focus Bar | Every ping that lands drains focus; zero ends the run | Protect attention instead of clearing every card |
| Falling notification cards (3 lanes) | Pings arrive faster than you can read them | Triage: Dismiss / Defer / Do Now |
| Snooze Debt | "I'll reply later" piles up and comes back | Defer is cheap now, expensive later — batch honestly |
| Do Now | Answering someone costs a big focus chunk | Spend focus only on must-handle pings |
| DND Shield (3 charges, cooldown) | Constant interruption | Do Not Disturb — stops spawns, regenerates focus |
| Task Progress bar | Work only moves in flow | Ignoring everything also fails — balance, not avoidance |
| Throttle Alarm + 5 waves | Storms escalate near the deadline | Bank shield charges, keep a combo streak |
| `@everyone` boss burst | Group-project moment where everyone pings at once | Clear debt first, then shield |
| End screen | — | Deep Work Score, time in flow, task %, real-day takeaway |

## 3. Non-goals (explicitly out of scope for v1)

- No accounts, login, nicknames, onboarding, or personal data collection.
- No database, no server-side game state, no persistence beyond `localStorage` best score + mute.
- No real notification integrations, no multiplayer, no global leaderboard.
- No image/audio/font assets, no external CDN, no analytics, no ads.
- No "correct answer" quiz layer; the skill is *when to spend focus*.
- No AI dependency for gameplay: a slow/rate-limited/missing AI endpoint changes card text only.

## 4. Personas & access control

| Persona | Device | Auth | Can do |
|---|---|---|---|
| **Judge / player** | Laptop browser or phone browser, arrives from Devpost playable link | None | Read 3-line How to Play, click Play, triage cards, shield, mute, pause, retry |
| **Builder (agent/dev)** | Local terminal + Vercel dashboard | GitHub + Vercel account | Push code, set the AI key env var, verify `/api/ai`, connect optional domain |

There is **no admin console** and no host screen. One URL, one screen, one button.

## 5. Core user journeys

### J1 — Judge lands and plays (the only critical journey)
1. Open live URL → crisp Start Screen: title, 3-line How to Play, big **PLAY** button.
2. Click Play (first user gesture) → `AudioContext` starts → first canvas frame < 16 ms, no fetch wait.
3. Cards fall in 3 lanes; the lowest one is outlined (active). Player presses `1/2/3`/`J/K/L`
   or taps a card then a ≥48 px action button.
4. Focus Bar drains on landed/mishandled cards; Task Progress moves only with `focus ≥ 50` and no
   pending Do Now; a combo streak multiplies progress.
5. `Space` activates DND Shield (3 charges, 5 s, 10 s cooldown) → spawns stop, focus regenerates.
6. Wave sirens at 18 s intervals; `@everyone` burst at t=72 s.
7. End screen at Task 100% ("Shipped it!"), Focus 0 ("Burnout"), or 90 s ("Almost shipped"), with
   Deep Work Score, stats, real-day takeaway and **PLAY AGAIN**.

### J2 — AI deck refresh (background, invisible to the player)
1. On Play, `src/lib/deck.ts` starts with `LOCAL_DECK` and fires `fetch('/api/ai?count=24')` with a
   5 s timeout, once.
2. `api/ai.ts` calls Gemini/OpenRouter with a 4 s timeout and a strict JSON prompt, validates and
   sanitizes up to 24 cards, returns `{cards, source:"ai", generatedAt}`.
3. On success, new card text is used from the next wave onward; HUD badge changes to `deck: ai`.
4. On any failure (no key, 429, timeout, malformed JSON), returns `200` with the local deck and
   `source:"fallback"`; HUD badge shows `deck: local`. **J1 is unchanged.**

### J3 — Builder deploys in 5 minutes
1. New public GitHub repo (after 11:45 AM IST today) → `git push -u origin main`.
2. Vercel import → add `GEMINI_API_KEY` in Project Settings → Environment Variables → Deploy.
3. `curl "$URL/api/ai?count=4"` → 200. Paste live URL into Devpost. Every push redeploys.

## 6. Functional requirements

### 6.1 Shell / judging
| ID | Requirement | Acceptance criteria |
|---|---|---|
| FR-01 | Zero login wall; Start Screen with exactly 3 How-to-Play lines + big Play button | Fresh incognito tab shows Play in < 2 s; no auth/no redirect/no loading spinner |
| FR-02 | Clicking Play starts a round synchronously on the local deck | First frame < 16 ms after click; `/api/ai` is never awaited before gameplay |
| FR-03 | Keyboard, mouse and touch all work | `1/2/3`,`J/K/L`,`Space`,`M`,`Enter`,`Esc`,`Tab`; ≥48 px touch buttons; no horizontal scroll at 360 px |
| FR-04 | Mute + pause + retry | `M` mutes, `Esc` pauses (no spawns/audio), `Enter`/Play Again restarts with fresh state |
| FR-05 | 90-second round with a clear end state | End screen shows outcome, Deep Work Score, 4+ stats, a real-day takeaway, Play Again |

### 6.2 Gameplay / mechanics
| ID | Requirement | Acceptance criteria |
|---|---|---|
| FR-101 | Cards spawn in 3 lanes and fall to an action line; lowest card is active | Spawn interval/speed follow the wave table in SRS §5; active outline follows the lowest card; tap selects |
| FR-102 | Three actions: Dismiss / Defer / Do Now, resolved by pure `rules.ts` | Unit-tested focusΔ/scoreΔ/comboΔ/debtΔ/missedΔ match SRS §4 for every priority × action pair |
| FR-103 | Focus Bar 0–100; ≤ 0 → "Burnout" | Landed card, wrong Dismiss, and Do Now costs match SRS §4; DND regen 6/s, passive 1.5/s |
| FR-104 | Task Progress moves **only** while `focus ≥ 50` and `elapsed ≥ pendingDoNowUntil` (1.2 s after any Do Now) | Unit test: holding zero cards but focus 49 gives 0 progress; combo≥5 → ×1.25, ≥10 → ×1.5 |
| FR-105 | Snooze Debt: deferred cards re-enter after 8 s as stacked debt cards | Defer adds to debt queue; re-entry spawns 2 cards; debt cards have a higher land penalty; `DEBT_LIMIT=6` triggers the overflow alarm |
| FR-106 | DND Shield: 3 charges, 5 s, 10 s cooldown | `Space` stops spawns, regen 6/s, `shieldHum()`; fourth activation before cooldown does nothing; HUD shows ●●○ |
| FR-107 | 5 waves of 18 s + `@everyone` boss burst at t=72 s | `waveAt(t)` unit-tested; siren + wave banner each transition; boss spawns 6 cards with ≥2 must-handle |
| FR-108 | Score = triage + progress + streak + flow − missed | `score` formula in SRS §6 reproduced exactly in tests; best score in `localStorage` |
| FR-109 | Win/lose: Task 100% → "Shipped it!"; Focus ≤ 0 → "Burnout"; 90 s → "Almost shipped" | All three paths reachable in a 90 s round; no soft-lock |

### 6.3 AI backend / crash-proofing
| ID | Requirement | Acceptance criteria |
|---|---|---|
| FR-201 | One serverless function `api/ai.ts` → `GET /api/ai` | Vercel deploy exposes it; `/api/*` not swallowed by SPA rewrite |
| FR-202 | Secret key only server-side in Vercel env vars | `grep -R "sk-" dist/` empty; no `VITE_` secret; no `.env` in `git status` |
| FR-203 | `/api/ai` returns `{cards, source, generatedAt}` with HTTP 200 on **every** path | No key / 429 / timeout / malformed JSON → `200` with `source:"fallback"` |
| FR-204 | Strict validation of AI output | `app` whitelist, `sender` ≤32, `text` ≤90, `priority`/`tone` enums, control chars stripped, `count` capped 24 |
| FR-205 | Local fallback array in TypeScript | `src/data/localFallback.ts` has ≥40 cards; game fully playable in DevTools offline mode and with `/api/ai` 404 |
| FR-206 | Client fetch bounded and non-blocking | `AbortSignal.timeout(5000)`, one in-flight fetch, no retry storm, badge shows deck source |
| FR-207 | No audio files | Zero assets under `public/`; all sounds from `src/audio/osc.ts`; `AudioContext` created on first gesture |

## 7. Evaluation / rubric traceability

| Criterion | How TABSTORM guarantees it |
|---|---|
| Real problem, made playable | Notification overload while trying to focus; 3-column mechanics table above mirrors the PS example |
| Shows *how you solve it*, not just dodge | DND Shield, Snooze Debt, triage costs, Task Progress gating = real coping strategies |
| Playable link / zero friction | One Vercel URL, no login, < 2 s to gameplay, 90 s rounds |
| Frontend stack (Vite/React/TS/Tailwind) | Pinned in SRS §2 |
| rAF/canvas snappiness | Fixed 1/60 s loop, DPR-aware canvas, 10 Hz HUD snapshot |
| Web Audio, zero audio files | Oscillator helper table in DESIGN.md §5 |
| AI backend with safe keys | `api/ai.ts` + Vercel env vars; no key in frontend, nothing committed |
| Crash-proof fallback | FR-203…FR-206; offline deck test |
| 5-minute deploy + public repo | J3 + `docs/HACKATHON_GUIDE.md` §4 |
| Demo video / Devpost copy | `docs/DEMO.md` script + ready-to-paste two sentences |
| Bonus: domain | Optional Name.com promo → Vercel Settings → Domains |

## 8. Success metrics (demo day)

- Judge can complete a full round in ≤ 90 s with zero instructions beyond the 3 lines.
- 0 console errors, 0 network-dependent stalls; offline mode still playable.
- 60 fps on a mid-range laptop (frame budget in SRS §10).
- `/api/ai` 200 with `source` on the live URL; no key material in `dist/`.
- Devpost: playable link, public repo created after 11:45 AM today, 90-sec video, two sentences.

## 9. Open questions / owner decisions (pre-build)

1. AI provider: Gemini (`GEMINI_API_KEY`) or OpenRouter (`OPENROUTER_API_KEY`) — pick whichever key
   is available; `api/ai.ts` supports both with one env check.
2. Round length 90 s (default) — shorten to 75 s only if judges look rushed.
3. Domain name for the optional Name.com prize (e.g. `tabstorm` / `focusflood`).
4. Whether to show the `deck: ai` badge at all (keep — it demonstrates the AI integration).
