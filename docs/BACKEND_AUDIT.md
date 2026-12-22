# AI backend audit (pre-build design review)

**Updated:** 2026-12-22 · **Scope:** `api/ai.ts` + `src/lib/deck.ts` + `src/data/localFallback.ts`
**Status:** design complete, implementation pending. This is a risk register and acceptance-test
list, **not** a report of measured live results. Move findings to `Status.md` as each is verified.

## 1. Summary

The backend is deliberately tiny: one Vercel serverless function that generates fictional
notification cards, and a client deck loader that never depends on it. There is no database, no
auth, no game state on the server, and no client→server gameplay traffic. Every failure path is
designed to return HTTP 200 with the local deck, so the game cannot freeze on judging day.

## 2. Risk register

| ID | Risk | Severity | Mitigation | Acceptance test |
|---|---|---|---|---|
| R-1 | Key leaks into the browser bundle via `VITE_*` | 🔴 | Key read only in `api/ai.ts` from Vercel env vars; never `VITE_`-prefixed | `grep -R "sk-" dist/` empty; no `.env` in `git status` |
| R-2 | Start Screen awaits the AI call → judge sees a spinner/freeze | 🔴 | Game starts synchronously on `LOCAL_DECK`; fetch is background-only, 5 s timeout, once | First frame < 16 ms after Play; throttle network to offline → still playable |
| R-3 | AI 429 / cold start / no key → 5xx or hang | 🔴 | `AbortSignal.timeout(4000)` server, `5000` client; whole handler in try/catch → `200 {source:"fallback"}` | Unset key, force 429, force timeout: all return 200 with `source` |
| R-4 | `/api/ai` 404 on Vercel (wrong location or SPA rewrite swallows it) | 🟠 | Function at repo-root `api/ai.ts`; `vercel.json` SPA fallback must not match `/api/*` | `curl "$URL/api/ai?count=4"` → 200 with `source` after first deploy |
| R-5 | Malformed / prompt-injected AI output | 🟠 | Structured-output prompt (`response_format` + JSON Schema); `validate()` whitelists `app`, caps lengths, strips control chars, rejects whole batch on any bad item; AI text is data, rendered as text only | Inject HTML/control chars/long text in a mock response → fallback deck used, no DOM injection |
| R-6 | Retry storm / duplicate fetches on every wave | 🟡 | One in-flight fetch per round, no retries, `Cache-Control: no-store` | Network panel shows exactly one `/api/ai` request |
| R-7 | `api/ai.ts` accidentally imports browser runtime code | 🟡 | Only type-only imports from `src/game/state.ts` and plain data from `src/data/localFallback.ts` | Build + function runtime logs clean on Vercel |
| R-8 | Local deck too small or unbalanced (all must-handle / all noise) | 🟡 | ≥40 hand-written cards, ~35% must-handle, all 8 apps represented, no PII | Two full offline rounds playable; both win and lose reachable |
| R-9 | Audio created before user gesture → silent game | 🟡 | `AudioContext` created/resumed inside Play click | Beep audible after click; no autoplay warning in console |
| R-10 | `vercel dev` needed to test AI locally; Vite dev 404s `/api/ai` | 🟢 | Document as expected dev behavior; local path is itself the fallback test | `npm run dev` offline-round works; optional `vercel dev` exercises `source:"ai"` |

## 3. Verification plan (run in this order)

1. `npm run typecheck` · `npm test` · `npm run build`
2. Local: `npm run dev` → full round on fallback deck with DevTools offline
3. Optional: `vercel dev` with gitignored `.env.local` → `curl localhost:3000/api/ai?count=4` → `source:"ai"`
4. Deploy to Vercel, set `GEMINI_API_KEY` (or `OPENROUTER_API_KEY`) in Project Settings →
   Environment Variables → Redeploy
5. `curl "$URL/api/ai?count=4"` → 200 + `source`; repeat with `count=99` (capped 24) and
   `count=abc` (default 24)
6. Temporarily remove the env var (or set an invalid key) → redeploy or hit a preview → still 200
   with `source:"fallback"`; live game unaffected
7. `grep -R "sk-" dist/` empty; no `.env` tracked; budget check: $0

## 4. Known limitations (state honestly in the demo)

- AI text is cosmetic flavor; game mechanics never depend on the provider.
- Provider choice follows whichever key exists (PRD §9 Q1). Gemini uses the Interactions API
  (`response_format: {type:"text", mime_type:"application/json", schema}`); OpenRouter uses
  `response_format: {type:"json_schema", ...}`. A provider mismatch or schema rejection degrades to
  the fallback deck, not a crash. Gemini's constrained decoding does not enforce `minLength`/
  `maxLength` — `validate()` in `api/ai.ts` must enforce them in code.
- Vercel Hobby cold starts may exceed the 4 s server timeout occasionally; this yields local text,
  which is the intended design.
- No rate limiting on `/api/ai` beyond provider limits; one fetch per round makes abuse irrelevant
  for a hackathon, but do not publish the endpoint as a general-purpose API.

## 5. Remaining work

1. Implement `api/ai.ts` per SRS §7 and `src/lib/deck.ts` per SRS §7 client contract.
2. Write `src/data/localFallback.ts` with ≥40 cards (8 apps, ~35% must-handle).
3. Run the verification plan above; move verified items into `Status.md`.
