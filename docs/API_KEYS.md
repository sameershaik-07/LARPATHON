# Safe API-key handoff (Vercel + Gemini/OpenRouter)

This doc replaces the `AWS_ACCESS.md` role from the reference repo. The rule from the hackathon
guide: **never** put your Gemini or OpenRouter API key inside frontend React code, and never push
`.env` files to a public GitHub repo.

Do not paste keys, tokens, or the contents of `.env*` into chat, source files, command arguments,
screenshots, or logs.

## 1. Where the key lives

| Place | Allowed? |
|---|---|
| Vercel → Project Settings → Environment Variables (`GEMINI_API_KEY` or `OPENROUTER_API_KEY`) | ✅ the only production location |
| `process.env.*` inside `api/ai.ts` | ✅ server-side only |
| `.env.local` for `vercel dev` (gitignored, `0600`) | ✅ local testing only |
| `src/**`, `VITE_*` variables, `import.meta.env` | ❌ Vite inlines these into the browser bundle |
| Committed `.env`, `.env.production`, screenshots, README, chat | ❌ never |

`.gitignore` must contain `.env*` and `!.env.example`; `.env.example` holds names only, never values.

## 2. Deployment checklist

1. Create the public GitHub repo **after 11:45 AM IST Dec 22 2026**, then `git push -u origin main`.
2. Vercel → Import Git Repository → set the key in Project Settings → Environment Variables
   (Production; add Preview only if you use preview deployments) → **Deploy**.
3. `curl -s "$URL/api/ai?count=4"` → HTTP 200 with `"source": "ai"` (or `"fallback"` if the key is
   unset — the game must still be playable).
4. Verify no leak: `grep -R "sk-" dist/` empty; `git status` shows no `.env*`; DevTools → Sources
   shows no key string in the bundle.
5. Optional domain: Name.com promo → Vercel Settings → Domains. Paste live URL into Devpost.

## 3. If a key is exposed

1. Revoke/rotate it immediately in the Gemini / OpenRouter console.
2. Remove every copy (chat, terminal history, `.env`, repo, screenshots); rotate even if unused.
3. Update the Vercel env var and redeploy; re-run the leak checks above.
4. Remember the game does not need a working key to be judged — the fallback deck is the safety net.

## 4. Local AI testing (optional)

```sh
printf 'GEMINI_API_KEY=<your-key>\n' > .env.local   # gitignored, mode 0600
vercel dev                                         # serves /api/ai locally
curl -s "http://localhost:3000/api/ai?count=4"
```

`npm run dev` (plain Vite) does **not** serve `/api/*`: a 404 there is expected and is the
client-side fallback test. No key is needed to build or play the game.
