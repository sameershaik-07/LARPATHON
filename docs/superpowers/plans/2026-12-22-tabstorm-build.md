# TABSTORM — Implementation Plan (build in this order)

> **For agentic workers:** steps use checkbox (`- [ ]`) syntax for tracking. Work Task 1 → 12 in
> order. Each task ends with a verification command. Do not add dependencies or assets.

**Goal:** a playable 90-second browser arcade game at a Vercel live URL by 6:00 PM IST, Dec 22 2026,
built on Vite + React + TS + Tailwind, canvas rAF, Web Audio oscillators, and one crash-proof
`api/ai.ts` serverless function.

**Architecture:** React overlays (Start / HUD / Game Over) + one canvas simulation in a mutable ref;
pure `rules.ts` math; local deck starts the game; AI deck refresh is a background fetch.
**Tech stack:** Vite 8.4, React 19.3, TS ~7.1 strict, Tailwind 4.3 (`@tailwindcss/vite`), vitest 5, Vercel serverless.
**Specs:** `docs/PRD.md` (FR-01…FR-207), `docs/SRS.md` (§3–§10), `DESIGN.md` (screens/feel/audio),
`docs/HACKATHON_GUIDE.md` (F1–F4, B1–B5).

## Global Constraints

- Zero login wall: Start Screen → Play → first frame < 16 ms, no network await.
- Game starts on `src/data/localFallback.ts`; `fetch('/api/ai')` is background-only, 5 s timeout,
  once per round. Any failure → `deck: local`, gameplay unchanged.
- Secret key only in `api/ai.ts` via Vercel env vars. No `VITE_` secret, no committed `.env`.
- `api/ai.ts` returns HTTP 200 on **every** path with `{cards, source, generatedAt}`.
- One canvas, fixed 1/60 s timestep, max frame delta 0.25 s, HUD at 10 Hz.
- Zero audio files; `AudioContext` created inside the Play click.
- 360 px viewport: no h-scroll, ≥48 px touch targets. Mute (`M`) and pause (`Esc`) always work.
- `npm run typecheck && npm test && npm run build` clean before every push.

## Review Focus

- Task 2: no per-frame React re-render, DPR-aware canvas, resize-safe.
- Task 4: Progress gated by `focus ≥ 50` — ignoring everything must not win.
- Task 9: no 5xx, no hangs, no key in `dist/`, offline round still playable.
- Task 12: live URL in incognito, Devpost fields by 6:00 PM IST.

---

### Task 1: Repo, scaffold, and deploy hello-world first

**Files:** `package.json`, `vite.config.ts`, `tsconfig*.json`, `src/index.css`, `vercel.json`,
`.gitignore`, `.env.example`. (Public repo `sameershaik-07/LARPATHON` already exists — created
12:15 PM IST, docs pushed on `main`.)

- [ ] **Step 1: Repo.** Already created: `https://github.com/sameershaik-07/LARPATHON` (public,
  `main`). No new repo needed.
- [ ] **Step 2: Scaffold into the existing repo.** The repo already holds docs, `.git`, `.opencode`,
  `.agents` — `npm create vite@latest .` in place would prompt to overwrite. Scaffold in a temp dir
  and copy the template files in:
  ```bash
  npm create vite@latest /tmp/tabstorm-scaffold -- --template react-ts
  cp -r /tmp/tabstorm-scaffold/. .        # template: Vite 8.4, React 19.3, TS ~7.1, oxlint
  rm -rf /tmp/tabstorm-scaffold
  npm i
  npm i tailwindcss @tailwindcss/vite     # Tailwind 4.3
  npm i -D vitest                         # 5.1
  ```
  Keep our `README.md`, `AGENTS.md`, `docs/`, `.gitignore`, `.env.example` (skip any template
  `README.md` / `.gitignore` copies; merge `.gitignore` entries instead).
- [ ] **Step 3: Config.** `vite.config.ts` → `plugins: [react(), tailwindcss()]` (import
  `tailwindcss from "@tailwindcss/vite"`). `src/index.css` → `@import "tailwindcss";` + neon utility
  classes from `DESIGN.md` §4. No `tailwind.config.js` / `postcss.config.js` in Tailwind 4.
  `vercel.json` → `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }`.
- [ ] **Step 4: Scripts.** Template ships `dev`, `build` (`tsc -b && vite build`), `lint` (`oxlint`),
  `preview`. Add `"typecheck": "tsc -b"` and `"test": "vitest run"` to `package.json`.
- [ ] **Step 5: Deploy early to de-risk.**
  ```bash
  git add -A && git commit -m "feat: scaffold TABSTORM on Vite 8 + Tailwind 4"
  git push origin main
  ```
  Vercel → Import `sameershaik-07/LARPATHON` → Deploy (no env var yet). Confirm the Vite starter
  loads at the live URL. (Or `vercel link && vercel deploy --prod` with the CLI.)
- [ ] **Step 6: Verify.** `npm run typecheck && npm run build`; open live URL in incognito;
  `curl -s "$URL/api/ai?count=4"` → 404 until Task 9 (expected).

---

### Task 2: Types, constants, state, fixed-timestep loop, canvas renderer

**Files:** `src/game/state.ts`, `src/game/loop.ts`, `src/game/render.ts`, `src/App.tsx`, `src/main.tsx`.

**Interfaces (from SRS §3):** `AppName`, `Priority`, `Tone`, `Action`, `Phase`, `Outcome`, `Card`,
`GameState`, `DeckResponse`. Constants from SRS §4 (`ROUND_SECONDS`, `FOCUS_MAX`, rates, penalties,
`ACTION_LINE_Y`, `STEP`, `MAX_FRAME_DELTA`, `HUD_HZ`).

- [ ] **Step 1:** Write `state.ts` with all types, constants and `initialState()`.
- [ ] **Step 2:** `loop.ts`: `start(stateRef, onHud)` using rAF; accumulator `STEP=1/60`;
  `delta = min((now-last)/1000, 0.25)`; while loop calling `step()` (stub for now); publish HUD
  snapshot every 100 ms; `stop()` on `phase === "over"`.
- [ ] **Step 3:** `render.ts`: `draw(ctx, state, alpha)` — clear, 3 lane separators, action line at
  `canvasH-90`, cards as rounded rects with app color, `fillText` wrapped to 2 lines, active-card
  outline, particles array (stub ok), wave banner.
- [ ] **Step 4:** `App.tsx`: full-viewport `<canvas>` sized with `devicePixelRatio`, resize handler
  with `ctx.setTransform(dpr,0,0,dpr,0,0)`, and a `useRef<GameState>`; mount loop on Play.
- [ ] **Step 5: Verify.** `npm run typecheck`; canvas appears crisp at DPR 1 and 2, resize keeps
  lanes proportional; console shows 60 rAF ticks/s.

---

### Task 3: Deck, waves, spawner, and input mapping

**Files:** `src/data/localFallback.ts`, `src/lib/deck.ts`, `src/game/waves.ts`, input handler in
`src/App.tsx`.

- [ ] **Step 1:** `localFallback.ts`: ≥40 `Omit<Card, "lane"|"y"|"speed"|"isDebt"|"reenterAt">`
  objects; all 8 apps, ~35% `must-handle`, fictional senders, text ≤90 chars, no PII.
- [ ] **Step 2:** `deck.ts`: export `LOCAL_DECK`, `currentDeck()`, `applyAiCards(cards)`; fire the
  background fetch here (Task 9 will point it at `/api/ai`) — for now implement the shape only.
- [ ] **Step 3:** `waves.ts`: `waveAt(t) = min(5, floor(t/18)+1)`; wave table from SRS §5;
  `spawnInterval(wave)`, `waveSpeed(wave)`, `spawnBurst(state, n)`; boss burst at `t ≥ 72` once.
- [ ] **Step 4:** Input: `1/2/3`, `J/K/L`, arrows → actions; `Tab` cycles active card; `Space`
  shield (stub); `M` mute (stub); `Esc` pause; `Enter` Play/Retry; tap card → `activeCardId`;
  three ≥48 px DOM buttons (`src/components/TouchControls.tsx`).
- [ ] **Step 5: Verify.** `npm run typecheck`; 40+ cards load, 3 lanes fill per wave table, active
  outline tracks the lowest card; `npm test` (add `waves.test.ts` asserting `waveAt` boundaries
  at 0/17/18/35/36/53/54/71/72/89).

---

### Task 4: Pure rules — the heart of the game

**Files:** `src/game/rules.ts`, `src/game/rules.test.ts`.

**Interfaces:** `resolve(state, action, card): GameState` (or delta), `step(state, dt): GameState`,
`multiplier(combo)`, `computeScore(state)`, `waveAt` imported from `waves.ts`.

- [ ] **Step 1:** Implement the resolution matrix in SRS §4 (can-ignore × Dismiss/Defer/Do Now,
  must-handle × same, debt cards). Clamp focus/progress, update combo/bestStreak/missed/handled,
  `triagePoints`.
- [ ] **Step 2:** Implement `step()` order exactly as SRS §4: elapsed → shield/regen → spawns →
  debt re-entry (8 s, 2 stacked cards) → move/land → progress (only `focus ≥ 50`, no pending Do
  Now, streak multipliers 1.25/1.5) → outcome checks.
- [ ] **Step 3:** `computeScore()` = SRS §6 formula.
- [ ] **Step 4:** Tests for: every priority × action pair, `focus 49` → zero progress, combo ≥5/≥10
  multipliers, land penalties, DND regen, all three outcomes, exact score formula.
- [ ] **Step 5: Verify.** `npm test` green; `npm run typecheck` green.

---

### Task 5: DND Shield, Snooze Debt, boss, win/lose transitions

**Files:** `src/game/rules.ts` (shield logic), `src/game/waves.ts` (boss), `src/components/Hud.tsx`,
`src/components/GameOver.tsx`.

- [ ] **Step 1:** `activateShield(state)`: 3 charges, 5 s duration, 10 s cooldown, no spawns while
  active, `DND_REGEN=6/s`; HUD shows `●●○` and a shield ring.
- [ ] **Step 2:** Debt: `DEFER_DELAY=8`, re-entry of 2 stacked cards with `isDebt: true`,
  `DEBT_LIMIT=6` triggers "Inbox Overflow" alarm (no instant loss).
- [ ] **Step 3:** Boss burst at t=72: 6 cards, ≥2 must-handle.
- [ ] **Step 4:** `Hud.tsx`: Focus Bar (rose below 30), Task Progress bar (lime), timer, wave,
  combo, shields, deck badge; 10 Hz snapshot render.
- [ ] **Step 5:** `GameOver.tsx`: shipped/burnout/almost headline, Deep Work Score, stats,
  real-day takeaway, PLAY AGAIN (`Enter`), best from `localStorage` (`src/lib/storage.ts`).
- [ ] **Step 6: Verify.** Play three rounds forcing each outcome; check shield charge/cooldown and
  debt re-entry visually; no soft-lock.

---

### Task 6: Start Screen (zero login wall)

**Files:** `src/components/StartScreen.tsx`, `src/components/DeckBadge.tsx`, `src/App.tsx`.

- [ ] **Step 1:** Exactly 3 How-to-Play lines from `DESIGN.md` §S1, big **PLAY** button (≥64 px),
  title + subtitle, small deck badge.
- [ ] **Step 2:** `initAudio()` (Task 7) called **inside** the Play click; `start()` called
  synchronously, no `await` anywhere in this handler.
- [ ] **Step 3: Verify.** Incognito tab: Play visible < 2 s; no auth/redirect/loading; first
  canvas frame < 16 ms; `npm run build` clean.

---

### Task 7: Web Audio oscillators (zero files)

**Files:** `src/audio/osc.ts`, `src/lib/storage.ts`.

- [ ] **Step 1:** `initAudio()` inside Play click → `new AudioContext()`, `resume()`, master gain 0.15.
- [ ] **Step 2:** Helpers per `DESIGN.md` §5: `beep(freq,dur,type)`, `click()`, `error()`, `combo()`,
  `siren()` (throttle alarm: 440↔880 Hz ×3), `shieldHum()`, `fanfare()`; each oscillator + gain
  envelope starts and stops itself.
- [ ] **Step 3:** `M` mute toggle persisted as `tabstorm.muted`; `setMuted()` gates master gain.
- [ ] **Step 4:** Wire sounds to resolve outcomes, wave transitions, shield, boss, win/lose.
- [ ] **Step 5: Verify.** Beeps audible after click; no autoplay warning in console; `M` silences;
  zero files under `public/`.

---

### Task 8: Tailwind polish, game feel, accessibility

**Files:** `src/index.css`, `src/components/*`, `src/game/render.ts`.

- [ ] **Step 1:** Neon tokens from `DESIGN.md` §4; bars with 120 ms width transition; focus bar rose
  below 30.
- [ ] **Step 2:** Juice: ±6 px shake on focus loss, 8-particle burst on resolve, 200 ms card flash,
  combo pulse, wave banner slide, CSS scanline gradient (no image).
- [ ] **Step 3:** `prefers-reduced-motion` disables shake/particles/scanlines; `aria-live="polite"`
  for wave/outcome; DOM text equivalents for canvas info; pause overlay (`Esc`).
- [ ] **Step 4: Verify.** 360 px viewport: no h-scroll, ≥48 px targets; 1280 px desktop crisp;
  reduced-motion respected; `npm run typecheck && npm test && npm run build`.

---

### Task 9: AI backend — `api/ai.ts` + crash-proof client

**Files:** `api/ai.ts`, `src/lib/deck.ts`, `docs/API_KEYS.md` (checklist), `Status.md`.

- [ ] **Step 1:** `api/ai.ts` per SRS §7: Vercel standalone function with the Web-standard
  `export default { async fetch(request: Request): Promise<Response> }` (not `(req, res)`),
  GET-only, `clampCount` from `new URL(request.url).searchParams` (1–24, default 24),
  `process.env.GEMINI_API_KEY` (else `OPENROUTER_API_KEY`, else fallback), Gemini **Interactions
  API** `POST https://generativelanguage.googleapis.com/v1beta/interactions` with headers
  `x-goog-api-key`, `Api-Revision: 2026-05-20`, body `{model:"gemini-helium", input, store:false,
  response_format:{type:"text", mime_type:"application/json", schema:CARD_SCHEMA}}`, read text from
  `steps[type=model_output].content[type=text].text`, `AbortSignal.timeout(4000)`, `validate()`
  whitelist/length/enum/sanitize, whole handler in try/catch, `Cache-Control: no-store`, **always
  200** with `{cards, source, generatedAt}`. `fallback(count)` =
  `{cards: LOCAL_DECK.slice(0,count), source:"fallback", generatedAt:Date.now()}`.
  Import `LOCAL_DECK` from `../src/data/localFallback` (outside `api/` — Vercel deploys each
  `api/*.ts` as its own function).
- [ ] **Step 2:** `deck.ts`: `loadDeck()` starts on `LOCAL_DECK`; one background
  `fetch('/api/ai?count=24', {signal: AbortSignal.timeout(5000)})`; on valid `source:"ai"` swap
  card text for the next wave and set `deckSource`; on any error keep local and show `deck: local`.
- [ ] **Step 3:** Vercel → Project Settings → Environment Variables → `GEMINI_API_KEY` → Deploy.
- [ ] **Step 4: Verify (from `docs/BACKEND_AUDIT.md` §3).**
  ```bash
  curl -s "$URL/api/ai?count=4"          # 200 with source
  curl -s "$URL/api/ai?count=99"         # capped at 24
  curl -s "$URL/api/ai?count=abc"        # default 24
  grep -R "sk-" dist/                    # empty
  ```
  Unset/invalid key → still 200 `source:"fallback"`; DevTools offline → full playable round;
  `npm run dev` (Vite, `/api/ai` 404) → full playable round; Network panel shows exactly one
  `/api/ai` request per round.

---

### Task 10: Balance, judge-proofing, final gates

**Files:** `src/game/state.ts` (tunables), `docs/SRS.md` §4 if constants change, `Status.md`.

- [ ] **Step 1:** Play 5 full rounds; tune so a first-timer reaches ~60–80% Task Progress and a
  good run can ship. Update constants + SRS §4 + tests in **one** commit.
- [ ] **Step 2:** Judge checklist from `AGENTS.md` §5 (incognito, offline, 360 px, mute, console
  errors, no key in `dist/`).
- [ ] **Step 3:** `npm run typecheck && npm test && npm run build`; update `Status.md` verification
  log and `docs/BACKEND_AUDIT.md` §3 results.
- [ ] **Step 4:** Final push → Vercel auto-redeploy → verify live URL from a fresh incognito window.

---

### Task 11: 90-second demo video + Devpost copy

**Files:** `docs/DEMO.md` (script + copy), `README.md` (mechanics table), `Status.md`.

- [ ] **Step 1:** Record per `docs/DEMO.md` §3 timestamps: real problem → Start Screen → triage →
  ignoring fails / DND works → debt + boss → offline fallback → live URL.
- [ ] **Step 2:** Paste the 3-column mechanics table from `README.md` as a lower-third during
  0:25–0:60.
- [ ] **Step 3:** Paste the two-sentence Devpost copy from `docs/DEMO.md` §5; set **Playable Game
  Link** to the live Vercel URL; attach the video; confirm the public repo is linked.
- [ ] **Step 4: Verify.** Video ≤ 90 s; link opens in incognito with no login wall.

---

### Task 12: Optional domain + submission buffer (5:00–6:00 PM IST)

- [ ] **Step 1 (optional, $250 prize):** claim the Name.com promo code from Larpathon resources,
  register a domain (e.g. `tabstorm` / `focusflood`), connect in Vercel → Settings → Domains,
  verify DNS and HTTPS.
- [ ] **Step 2:** Re-check all four submission items (`docs/HACKATHON_GUIDE.md` §5): playable link,
  public repo created after 11:45 AM today, 90-second video, two Devpost sentences.
- [ ] **Step 3:** Final `git push`; confirm Vercel deployment succeeded and the live URL still plays.
- [ ] **Step 4:** Update `Status.md` + `CHANGELOG.md` with the final state before 6:00 PM IST.

---

## Post-build sync checklist

- [ ] `Status.md` reflects every code change
- [ ] `docs/PRD.md` / `docs/SRS.md` match shipped behavior (constants, wave table, API shape)
- [ ] `docs/BACKEND_AUDIT.md` §3 verification plan results recorded
- [ ] `CHANGELOG.md` [0.1.0] entry written
