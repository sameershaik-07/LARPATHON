# TABSTORM — Software Requirements Specification (SRS)

**Version:** 1.0 · **Date:** 2026-12-22 · **Stack:** Vite 6 / React 18.3 / TS 5.6 strict / Tailwind 3.4 / Vercel serverless
Companion docs: `docs/PRD.md` (what), `AGENTS.md` (how to work), `DESIGN.md` (look & feel).

---

## 1. Architecture

### 1.1 Diagram

```
  BROWSER (judge's tab)                            VERCEL PROJECT
 ┌───────────────────────────────────────┐      ┌──────────────────────────────┐
 │ React 18 + Tailwind (DOM overlays)    │      │ Static Vite build (dist/)    │
 │   StartScreen | Hud | GameOver        │◄─────│ CDN, SPA fallback rewrite    │
 │          ▲ 10 Hz snapshot             │      └──────────────┬───────────────┘
 │          │                           │                     │
 │ GameState (mutable ref)               │      ┌──────────────▼───────────────┐
 │   ▲ pure rules.ts | waves.ts          │      │ api/ai.ts → GET /api/ai      │
 │   │                                  │      │ process.env.GEMINI_API_KEY   │
 │ loop.ts (rAF, fixed 1/60 s)          │      │ AbortSignal.timeout(4000)    │
 │   ├─ render.ts → <canvas>            │◄─────│ 200 {cards, source, …}       │
 │   └─ audio/osc.ts → Web Audio API    │      └──────────────┬───────────────┘
 │                                      │                     │ HTTPS
 │ src/data/localFallback.ts (~40)      │      ┌──────────────▼───────────────┐
 │ src/lib/deck.ts  ──background fetch──┼─────►│ Gemini / OpenRouter API      │
 └───────────────────────────────────────┘      └──────────────────────────────┘

 No DB. No auth. No assets. No client→server game traffic.
```

### 1.2 ADR log

| ADR | Decision | Why |
|---|---|---|
| ADR-1 | Game starts on the local deck; AI fetch is background-only | Crash-proof rule (B5): slow calls/rate limits must never freeze judging |
| ADR-2 | `/api/ai` returns 200 on every path with `source: "fallback"` | Client needs no retry/error UI; the failure mode is invisible to judges |
| ADR-3 | One `<canvas>` + mutable ref state, React HUD at 10 Hz | 60 fps without 60 React re-renders per second |
| ADR-4 | Fixed 1/60 s timestep with 0.25 s max frame delta | Deterministic rules tests + tab-away/jank protection |
| ADR-5 | Pure `rules.ts` for all math; render/audio/input are read-only consumers | Only the rules need unit tests in a 6-hour build |
| ADR-6 | No "correct answer" quiz layer; cost/benefit triage instead | The PS asks for real-life choices, not memorization |
| ADR-7 | Web Audio oscillators on first user gesture | Zero audio files; autoplay policy compliance |
| ADR-8 | `api/ai.ts` at repo root (Vercel `/api/*` filesystem routing) | Vercel auto-exposes `/api/*`; SPA rewrite must not swallow it |

---

## 2. Stack (pinned at implementation)

| Layer | Choice |
|---|---|
| Build | `npm create vite@latest . -- --template react-ts` (Vite 6) |
| UI | React 18.3 + Tailwind CSS 3.4 (`tailwindcss@3 postcss autoprefixer`, `npx tailwindcss init -p`) |
| Language | TypeScript 5.6 `strict`, no `any` |
| Simulation | `requestAnimationFrame` + fixed-timestep accumulator |
| Rendering | HTML5 `<canvas>` 2D, `devicePixelRatio`-aware |
| Audio | Web Audio API `OscillatorNode` + `GainNode` envelopes; zero files |
| Tests | `vitest` (dev dep) on `src/game/rules.ts` + `src/game/waves.ts` only |
| Serverless | `api/ai.ts`, Vercel default-export handler, Node runtime, TS auto-detected |
| AI | Gemini (`GEMINI_API_KEY`) or OpenRouter (`OPENROUTER_API_KEY`), JSON-mode prompt |
| Hosting | Vercel Hobby; `git push` on `main` redeploys; optional custom domain |
| Config | `vercel.json` = SPA fallback only; `.env*` in `.gitignore`, `!.env.example` |

`package.json` scripts (add the first two; Vite supplies the rest):
```json
{ "dev": "vite", "typecheck": "tsc --noEmit", "test": "vitest run",
  "build": "tsc -b && vite build", "preview": "vite preview" }
```

---

## 3. Data model (`src/game/state.ts`)

```ts
export type AppName = "WhatsApp" | "Discord" | "Instagram" | "Gmail"
  | "GitHub" | "Calendar" | "Slack" | "LinkedIn";
export type Priority = "must-handle" | "can-ignore";
export type Tone = "urgent" | "work" | "social" | "noise";
export type Action = "dismiss" | "defer" | "do-now";
export type Phase = "start" | "playing" | "paused" | "over";
export type Outcome = "shipped" | "burnout" | "almost";

export interface Card {
  id: string; app: AppName; sender: string; text: string;
  priority: Priority; tone: Tone;
  lane: 0 | 1 | 2; y: number; speed: number;
  isDebt: boolean; reenterAt?: number;
}

export interface GameState {
  phase: Phase; elapsed: number;
  focus: number; progress: number;
  cards: Card[]; debt: Card[]; activeCardId: string | null;
  combo: number; bestStreak: number; score: number; triagePoints: number;
  missed: number; flowSeconds: number; handled: number;
  shieldCharges: number; shieldUntil: number; shieldCooldownUntil: number;
  pendingDoNowUntil: number;
  wave: number; deckSource: "ai" | "fallback";
  outcome?: Outcome;
}

export interface DeckResponse {
  cards: Omit<Card, "lane" | "y" | "speed" | "isDebt" | "reenterAt">[];
  source: "ai" | "fallback";
  generatedAt: number;
}
```

`DeckResponse.cards` is the **wire shape**; `src/lib/deck.ts` maps it into runtime `Card`s (adds lane,
y=0, wave speed). Card shape defined once here and imported by `api/ai.ts` as a type-only import —
Vite never bundles the server file, and the function never imports browser code.

Persistence: `localStorage` keys `tabstorm.muted` (boolean) and `tabstorm.best` (number) only.

---

## 4. Constants & rules (`src/game/rules.ts`, PURE)

All tunables live in `state.ts`; these are the values the tests pin.

| Constant | Value | Meaning |
|---|---|---|
| `ROUND_SECONDS` | 90 | Round length |
| `FOCUS_MAX` / `FOCUS_START` | 100 / 100 | Focus Bar bounds |
| `FOCUS_REGEN` / `DND_REGEN` | 1.5 / 6 per s | Passive / shielded regeneration |
| `PROGRESS_RATE` | 1.6 %/s | Task Progress while in flow |
| `FLOW_THRESHOLD` | 50 | Minimum focus for progress |
| `PROGRESS_MULTIPLIER` | combo ≥5 → 1.25, ≥10 → 1.5 | Flow streak reward |
| `LAND_PENALTY` | normal 8, must-handle 14, debt 12 | Card crossing the action line |
| `DISMISS_GAIN` | +2 focus, +10×(1+min(combo,20)/10) pts | On `can-ignore`; combo +1 |
| `DISMISS_MISS` | −12 focus, `missed +1`, combo reset | On `must-handle` |
| `DO_NOW` | −12 focus, `handled +1` | On `must-handle`: +25×multiplier, combo +1 |
| `DO_NOW_WASTE` | extra −4 focus, combo reset | On `can-ignore` |
| `DO_NOW_LOCK` | 1.2 s | After any Do Now, `pendingDoNowUntil = elapsed + 1.2`; progress is paused during it |
| `DEFER` | +5 pts, `debt +1`, 0 focus | Re-enters after `DEFER_DELAY=8` s as 2 stacked cards |
| `DEBT_LIMIT` | 6 | "Inbox Overflow" alarm (no instant loss) |
| `SHIELD_CHARGES` / `SHIELD_MS` / `SHIELD_COOLDOWN_MS` | 3 / 5000 / 10000 | DND |
| `COMBO_CAP` / `MULT_CAP` | 20 / 3 | Multiplier = `min(1 + combo/10, 3)` |
| `ACTION_LINE_Y` | `canvasH − 90` | Card "landed" threshold |
| `HUD_HZ` / `STEP` | 10 / 1/60 s | HUD snapshot rate / fixed timestep |
| `MAX_FRAME_DELTA` | 0.25 s | Tab-away clamp |

### Resolution matrix (what `resolve(state, action, card)` returns)

| Card | Dismiss | Defer | Do Now |
|---|---|---|---|
| `can-ignore` | +2 focus, +10×mult pts, combo +1 | +5 pts, debt +1, returns in 8 s | −16 focus, combo reset |
| `must-handle` | −12 focus, missed +1, combo reset | +5 pts, debt +1, returns in 8 s | −12 focus, +25×mult pts, combo +1, handled +1 |
| debt card (either) | same outcome as its priority, but land penalty is 12 | re-defer forbidden (auto Do Now) | same outcome as its priority, but land penalty is 12 |

`pendingDoNowUntil` is set by `resolve()` on any `do-now` action and models the real "context switch"
after replying to someone; it is the only reason progress pauses while focus is still high.

`resolve()` returns a new state (or a delta object applied by `loop.ts`) with clamped
`focus ∈ [0,100]`, `progress ∈ [0,100]`, and updated combo/bestStreak. No I/O, no randomness, no
`Date.now()` inside — `elapsed` is passed in. This makes every rule unit-testable.

`step(state, dt)` (pure, called per fixed tick):
1. `elapsed += dt`; if `elapsed ≥ ROUND_SECONDS` → `outcome = progress ≥ 100 ? "shipped" : "almost"`.
2. If `shield active`: `focus += 6*dt`, no spawns; else `focus += 1.5*dt`.
3. Spawn scheduler: `waves.ts` decides lane/app/priority from the deck, y=0, `speed = wave.speed`.
4. Re-enter debt cards whose `reenterAt ≤ elapsed` (2 stacked cards per debt item).
5. Move cards `y += speed*dt`; any `y ≥ ACTION_LINE_Y` → apply `LAND_PENALTY`, combo reset, remove.
6. If `focus ≥ FLOW_THRESHOLD` and `elapsed ≥ pendingDoNowUntil`,
   `progress += PROGRESS_RATE * streakMult * dt`, `flowSeconds += dt`.
7. `focus ≤ 0` → `outcome = "burnout"`; `progress ≥ 100` → `outcome = "shipped"`; both end the round.

---

## 5. Waves (`src/game/waves.ts`)

`waveAt(t) = min(5, floor(t / 18) + 1)`. Each transition fires `siren()` + a 1.2 s banner.

| Wave | t (s) | Spawn interval | Card speed | Notes |
|---|---|---|---|---|
| 1 | 0–17 | 1.60 s | 110 px/s | Teaches the 3 actions |
| 2 | 18–35 | 1.30 s | 135 px/s | First must-handle clusters |
| 3 | 36–53 | 1.05 s | 165 px/s | Throttle alarm / debt returns |
| 4 | 54–71 | 0.85 s | 195 px/s | Mixed lanes, stacked debt |
| 5 | 72–89 | 0.65 s | 230 px/s | **`@everyone` boss burst** at t=72: 6 cards, ≥2 must-handle |

Boss burst is a one-time `spawnBurst(state, 6)` call; afterwards the wave-5 scheduler continues.

---

## 6. Scoring

```
multiplier(combo) = min(1 + min(combo, 20) / 10, 3)
triagePoints      = Σ [10 × multiplier]  for can-ignore Dismiss
                  + Σ [25 × multiplier] for must-handle Do Now
                  + Σ [5]               for Defer
score             = triagePoints
                  + floor(progress) × 20
                  + bestStreak × 15
                  + floor(flowSeconds) × 10
                  − missed × 15
```

`score` is displayed as **Deep Work Score**; `best` saved to `localStorage`. Ties irrelevant (no
leaderboard). `combo` resets on any wrong play or landed card; `bestStreak` keeps the maximum.

---

## 7. Serverless API (`api/ai.ts`)

```ts
// Vercel: default export (req, res). NO imports from src/ runtime code.
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(200).json(fallback());
  const count = clampCount(req.query.count);          // 1..24, default 24
  res.setHeader("Cache-Control", "no-store");
  try {
    const key = process.env.GEMINI_API_KEY ?? process.env.OPENROUTER_API_KEY;
    if (!key) return res.status(200).json(fallback());
    const r = await fetch(PROVIDER_URL, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify(buildPrompt(count)),
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return res.status(200).json(fallback());
    const parsed = validate(extractJson(await r.json()), count); // throws on bad shape
    return res.status(200).json({ cards: parsed, source: "ai", generatedAt: Date.now() });
  } catch {
    return res.status(200).json(fallback());   // timeout, 429, malformed JSON, network
  }
}
```

- `fallback()` returns `{ cards: LOCAL_DECK.slice(0, count), source: "fallback", generatedAt }`.
- `LOCAL_DECK` is imported from `src/data/localFallback.ts` (plain TS data, no browser APIs), so the
  server always has the same deck the client ships.
- Prompt: *"Return JSON: an array of `count` objects `{app, sender, text, priority, tone}`. Fictional
  short notification messages for a student developer trying to focus before a deadline. `app` from
  [whitelist]; `priority` `must-handle` or `can-ignore`; `tone` from [enums]; `text` ≤ 90 chars;
  no HTML, no real names, no personal data. Mix ~35% must-handle. Output JSON only."*
  Set provider JSON mode (`response_mime_type: application/json` for Gemini; `response_format` for
  OpenRouter) — exact field is provider-specific, confirm with the key you have (PRD §9 Q1).
- `validate()` strips control chars, enforces enums/whitelist/length caps, dedupes ids, caps at
  `count` (1–24). Reject the whole batch on any bad item → fallback.
- **Every** response is `200` with `{cards, source, generatedAt}`; no 5xx, no CORS (same-origin),
  no cookies, no logging of card text.

### Client (`src/lib/deck.ts`)

```
loadDeck(): start with LOCAL_DECK; fire-and-forget fetch('/api/ai?count=24',
  { signal: AbortSignal.timeout(5000) }); on success + valid response set
  state.deckSource='ai' and use cards for spawns from the next wave; on any error keep local.
```

One in-flight fetch, no retries, no await on the Start Screen. `npm run dev` (Vite) does not serve
`/api/ai` → expected 404 on the client → local deck; use `vercel dev` to exercise the AI path.

---

## 8. Frontend internals

### Loop (`src/game/loop.ts`)
`requestAnimationFrame` → `delta = min((now-last)/1000, 0.25)` → accumulator += delta → while
`acc ≥ 1/60`: `step(state, 1/60)` → `acc -= 1/60`; then `render(ctx, state, acc/STEP)`; every
100 ms publish a shallow HUD snapshot via `setHud(snapshot(state))`; stop on `phase === "over"`.
Also `resize` handler: `canvas.width = cssW*dpr`, `ctx.setTransform(dpr,0,0,dpr,0,0)`.

### Renderer (`src/game/render.ts`)
Clear → lane separators → action line → cards (rounded rect, app color, 2-line wrapped
`fillText`, must-handle stripe, active neon outline) → particles → wave banner → shake transform
on focus loss. All colors/sizes from `DESIGN.md` §4; no images.

### Audio (`src/audio/osc.ts`)
`let ctx: AudioContext | null`; `initAudio()` called inside the Play click; `beep(freq, dur,
type)`, `click()`, `error()`, `combo()`, `siren()`, `shieldHum()`, `fanfare()`; each creates
oscillator + gain envelope, `start()`/`stop()`; master gain 0.15; `setMuted(bool)` gates output.

### Input map
| Key | Action |
|---|---|
| `1` / `J` / `ArrowLeft` | Dismiss active card |
| `2` / `K` / `ArrowDown` | Defer active card |
| `3` / `L` / `ArrowRight` | Do Now active card |
| `Tab` | Cycle active card |
| `Space` | DND Shield |
| `M` | Mute toggle |
| `Esc` | Pause / resume |
| `Enter` | Play / Retry |

Click/tap a card → set `activeCardId`; three ≥48 px DOM buttons trigger the same `resolve()`.

---

## 9. Deployment

```
git init && git add . && git commit -m "feat: TABSTORM playable game" && git push -u origin main
Vercel → Import → Project Settings → Environment Variables → GEMINI_API_KEY → Deploy
curl -s "$URL/api/ai?count=4"     # must be 200 with "source"
```

`vercel.json`: `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }` — Vercel
resolves `/api/*` functions from the filesystem before rewrites; **verify** on the first deploy,
do not add a rewrite matching `/api/*`. Every push to `main` redeploys. Optional domain:
Vercel → Settings → Domains. Paste live URL into Devpost.

---

## 10. Performance budget & verification gates

| Budget | Target |
|---|---|
| First frame after Play | < 16 ms (no network await) |
| Simulation | 60 fps fixed step, ≤ 4 ms/tick on a mid-range laptop |
| Cards on screen | ≤ 12 (spawn cap); no per-frame allocations beyond particles |
| HUD re-render | 10 Hz |
| Bundle | no assets; no `VITE_` secret in `dist/` |

Gates before every push:
1. `npm run typecheck` · `npm test` · `npm run build`
2. Incognito judge test: Play in < 2 s, 3 lines visible, no console errors
3. Offline test: DevTools offline / `/api/ai` 404 → full round still playable
4. `curl "$URL/api/ai?count=4"` → 200 with `source`
5. `grep -R "sk-" dist/` empty; `.env` absent from `git status`
6. 360 px viewport: no horizontal scroll, ≥48 px targets, mute works

### Failure matrix
| Failure | Expected behavior |
|---|---|
| `GEMINI_API_KEY` unset | `source:"fallback"`, badge `deck: local`, J1 unchanged |
| AI 429 / 5xx / cold timeout | server returns local deck with 200; no client retry storm |
| Malformed AI JSON / bad `app` | `validate()` throws → fallback |
| Client fetch timeout / offline | local deck retained, no error UI |
| `/api/ai` 404 under `npm run dev` | local deck (expected dev behavior) |
| AudioContext blocked | game still playable silently; mute toggle harmless |
| Tab backgrounded 30 s | 0.25 s delta clamp prevents a card avalanche |

### Cost
Vercel Hobby $0, Gemini/OpenRouter free tier $0 (≤24 cards/round, one background call), assets/DB/CDN
$0. **$0 idle, $0 per judge play.**

---

## 11. Build order

Task-by-task steps with exact files, commands and checkboxes:
[`docs/superpowers/plans/2026-12-22-tabstorm-build.md`](superpowers/plans/2026-12-22-tabstorm-build.md).
