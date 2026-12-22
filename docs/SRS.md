# TABSTORM — Software Requirements Specification (SRS)

**Version:** 1.1 · **Date:** 2026-12-22 · **Stack:** Vite 8.4 / React 19.3 / TS 7.1 strict / Tailwind 4.3 / Vercel serverless
Companion docs: `docs/PRD.md` (what), `AGENTS.md` (how to work), `DESIGN.md` (look & feel).

---

## 1. Architecture

### 1.1 Diagram

```
  BROWSER (judge's tab)                            VERCEL PROJECT
 ┌───────────────────────────────────────┐      ┌──────────────────────────────┐
 │ React 19 + Tailwind 4 (DOM overlays)  │      │ Static Vite build (dist/)    │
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
| Build | `npm create vite@latest . -- --template react-ts` → **Vite 8.4** template (ships React 19.3, TS ~7.1, oxlint) |
| UI | **Tailwind CSS 4.3** via `@tailwindcss/vite` plugin: `npm i tailwindcss @tailwindcss/vite`, `tailwindcss()` in `vite.config.ts`, `@import "tailwindcss";` in `src/index.css`. No `tailwind.config.js` / `postcss.config.js` needed |
| Language | TypeScript ~7.1 (template default) `strict`, no `any` |
| Simulation | `requestAnimationFrame` + fixed-timestep accumulator |
| Rendering | HTML5 `<canvas>` 2D, `devicePixelRatio`-aware |
| Audio | Web Audio API `OscillatorNode` + `GainNode` envelopes; zero files |
| Tests | `vitest@5` (dev dep) on `src/game/rules.ts` + `src/game/waves.ts` only |
| Serverless | `api/ai.ts`, Vercel standalone function using the Web-standard `export default { fetch(request) }` (or named `GET`) — **not** the legacy `(req, res)` handler; Node runtime, TS auto-detected |
| AI | Gemini **Interactions API** (`GEMINI_API_KEY`, `gemini-helium`) or OpenRouter (`OPENROUTER_API_KEY`), structured JSON output via `response_format` |
| Hosting | Vercel Hobby; `git push` on `main` redeploys; optional custom domain |
| Config | `vercel.json` = SPA fallback only; `.env*` in `.gitignore`, `!.env.example` |

`package.json`: the template ships `dev`, `build` (`tsc -b && vite build`), `lint` (`oxlint`),
`preview`; **add** `"typecheck": "tsc -b"` (the template's solution-style tsconfig uses project
references, so `tsc --noEmit` on the root is not enough) and `"test": "vitest run"`.
```json
{ "dev": "vite", "build": "tsc -b && vite build", "lint": "oxlint", "preview": "vite preview",
  "typecheck": "tsc -b", "test": "vitest run" }
```

---

## 3. Data model (`src/game/state.ts`)

```ts
export type AppName = 'WhatsApp' | 'Discord' | 'Instagram' | 'Gmail'
  | 'GitHub' | 'Calendar' | 'Slack' | 'LinkedIn';
export type Priority = 'must-handle' | 'can-ignore';
export type Tone = 'urgent' | 'work' | 'social' | 'noise';
export type Action = 'dismiss' | 'defer' | 'do-now';
export type Phase = 'start' | 'playing' | 'paused' | 'over';
export type Outcome = 'shipped' | 'burnout' | 'almost';
export type DeckSource = 'ai' | 'fallback';
export type Lane = 0 | 1 | 2;

export interface CardBase {            // wire shape returned by /api/ai
  id: string; app: AppName; sender: string; text: string;
  priority: Priority; tone: Tone;
}

export interface Card extends CardBase { // runtime falling card
  lane: Lane; y: number; speed: number;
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
  wave: number; deckSource: DeckSource; outcome?: Outcome;
  deck: CardBase[]; deckIndex: number; spawnTimer: number; bossSpawned: boolean;
}

export interface DeckResponse { cards: CardBase[]; source: DeckSource; generatedAt: number }
export interface HudSnapshot { /* phase, timeLeft, focus, progress, wave, combo, score, shields, deckSource, … */ }
```

`CardBase` is the wire shape; `createDeckCard()` in `state.ts` maps it into a runtime `Card` (lane,
y=-76, wave speed). The same shapes are imported by `api/ai.ts` (runtime imports only of plain data
and pure validators outside `api/`); Vite never bundles the server file, and the function never
imports browser code. `src/lib/validateCards.ts` shares sanitization + validation between the
function and the client loader (`validateCards(raw, max, idPrefix)` rejects the whole batch on any
bad item).

Pure rule entry points (`src/game/rules.ts`): `resolve(state, action)` → `{ state, event, events }`,
`step(state, dt, actionLineY, rng?)` → `{ state, events }`, `activateShield(state)` →
`{ state, activated }`, `snapshot(state)` → `HudSnapshot`, `computeScore()`.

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
3. Spawn scheduler: `waves.ts` decides lane/app/priority from the deck, y=0, `speed = wave.speed`
   (regular spawns, the t=72 boss burst and debt returns all respect `MAX_CARDS = 12` on screen).
4. Re-enter debt cards whose `reenterAt ≤ elapsed` (2 stacked cards per debt item; if fewer than 2
   slots are free the item stays queued until the screen has room).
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

Boss burst is a one-time `spawnBurst(state, 6)` call (capped by free slots so the screen never
exceeds `MAX_CARDS`); afterwards the wave-5 scheduler continues.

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

Vercel standalone functions use the Web-standard `Request`/`Response` API. Keep shared modules
**outside** the root `api/` directory (`src/` is fine) — every supported file directly under `api/`
is deployed as its own function.

```ts
// api/ai.ts — Vercel standalone function: Web-standard Request -> Response.
import { LOCAL_DECK } from "../src/data/localFallback";

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
const GEMINI_MODEL = "gemini-helium";

// JSON Schema sent as response_format.schema (array of card objects, enums for app/priority/tone).
const CARD_SCHEMA = { /* type: "array", items: { type: "object", properties: {...}, required: [...] } */ };

export default {
  async fetch(request: Request): Promise<Response> {
    const headers = { "Cache-Control": "no-store" };
    const count = clampCount(new URL(request.url).searchParams.get("count")); // 1..24, default 24
    if (request.method !== "GET") return Response.json(fallback(count), { headers });
    try {
      const key = process.env.GEMINI_API_KEY;
      if (!key) return Response.json(fallback(count), { headers });
      const r = await fetch(GEMINI_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": key,
          "Api-Revision": "2026-05-20",
        },
        body: JSON.stringify({
          model: GEMINI_MODEL,
          input: buildPrompt(count),
          store: false, // stateless: no server-side interaction retention
          response_format: { type: "text", mime_type: "application/json", schema: CARD_SCHEMA },
        }),
        signal: AbortSignal.timeout(4000),
      });
      if (!r.ok) return Response.json(fallback(count), { headers });
      const parsed = validate(extractJson(interactionText(await r.json())), count); // throws on bad shape
      return Response.json({ cards: parsed, source: "ai", generatedAt: Date.now() }, { headers });
    } catch {
      return Response.json(fallback(count), { headers }); // timeout, 429, malformed JSON, network
    }
  },
};
```

- `interactionText(body)`: the Interactions REST response is
  `{ id, status, steps: [{ type: "thought", … }, { type: "model_output", content: [{ type: "text", text: "…" }] }] }`.
  Concatenate `.text` from `steps` where `type === "model_output"` → `content[]` where
  `type === "text"`. Then `extractJson()` parses/strips fences and `validate()` checks the shape.
- **OpenRouter variant** (only if `GEMINI_API_KEY` is absent and `OPENROUTER_API_KEY` is set):
  `POST https://openrouter.ai/api/v1/chat/completions` with `Authorization: Bearer <key>` and
  `response_format: { type: "json_schema", json_schema: { name: "cards", strict: true, schema: CARD_SCHEMA } }`;
  read `choices[0].message.content` and pass it through the same `extractJson()` + `validate()`.
  Same 4 s timeout, same 200/fallback behavior. (PRD §9 Q1 — provider is chosen by whichever key exists.)
- `fallback(count)` returns `{ cards: LOCAL_DECK.slice(0, count), source: "fallback", generatedAt }`.
- `LOCAL_DECK` is imported from `src/data/localFallback.ts` (plain TS data, no browser APIs), so the
  server always has the same deck the client ships.
- Prompt: *"Return JSON: an array of `count` objects `{app, sender, text, priority, tone}`. Fictional
  short notification messages for a student developer trying to focus before a deadline. `app` from
  [whitelist]; `priority` `must-handle` or `can-ignore`; `tone` from [enums]; `text` ≤ 90 chars;
  no HTML, no real names, no personal data. Mix ~35% must-handle. Output JSON only."*
- Gemini's constrained decoding enforces types/enums but **not** `minLength`/`maxLength` (and
  ignores some other JSON Schema keywords) → `validate()` in code is mandatory: strip control chars,
  enforce whitelist/enums/length caps, dedupe ids, cap at `count` (1–24), reject the whole batch on
  any bad item → fallback.
- **Every** response is `200` with `{cards, source, generatedAt}`; no 5xx, no CORS (same-origin),
  no cookies, no logging of card text. Rate limits are per Google Cloud project; free-tier
  `429 RESOURCE_EXHAUSTED` is expected occasionally and lands on the fallback deck.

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
