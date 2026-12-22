# Demo runbook for judges (and 90-second video script)

Assumes the Vercel URL is live. If it isn't, use the **fallback** section — it needs no cloud access.
Copy-paste Devpost text is at the end.

## 1. Five-minute live flow

1. **Open the live URL in a fresh incognito tab.** Point out: no login, no loading screen — just the
   Start Screen with 3 lines of How to Play and a big **PLAY** button.
2. **Click Play.** First user gesture starts the Web Audio `AudioContext`; cards begin falling in the
   three lanes. Note the small `deck: local` badge → `deck: ai` when the background fetch succeeds.
3. **Triage.** Press `1` (Dismiss) on a social card, `3` (Do Now) on a must-handle card, `2` (Defer)
   on one you can't face yet. Show the combo counter and the Focus Bar reacting.
4. **Show the real-day lesson.** Ignore everything for ~6 s: pings land, Focus drops, Task Progress
   freezes. Then press `Space` (DND Shield): spawns stop, Focus regenerates, Task Progress resumes.
5. **Show Snooze Debt.** 8 s after the Defer, two stacked "later" cards come back; explain the cost
   of "I'll reply later".
6. **Let wave 3/5 hit.** The oscillator **throttle alarm** + wave banner + `@everyone` burst show what
   the 5 PM notification storm feels like.
7. **End screen.** Ship the task ("Shipped it!") or burn out; show Deep Work Score, time in flow,
   task %, best combo and the real-day takeaway line. **PLAY AGAIN** works instantly.
8. **Show the safety net.** Open DevTools → Network → Offline, hit Play Again: identical playable
   round on the local fallback deck. Then `curl "$URL/api/ai?count=4"` → 200 with `source`.

## 2. Talking points

- **Real problem, real coping strategies**: Dismiss / Defer / Do Now / DND are what I actually do
  when 20 pings hit while I'm trying to ship one task.
- **Not a dodge game**: Task Progress only moves with `focus ≥ 50`; ignoring everything also loses.
  Snooze Debt makes procrastination expensive.
- **Zero login / zero assets**: Vite + React + TS + Tailwind, one canvas with a fixed 1/60 s rAF
  loop, Web Audio oscillators for every beep and the throttle alarm. No audio files.
- **Safe AI keys**: `api/ai.ts` reads the key from Vercel Environment Variables only; the browser
  calls `fetch('/api/ai')`; no `VITE_` secret, no `.env` in the repo.
- **Crash-proof**: local fallback array of ~40 cards in TypeScript; the function returns 200 with
  `source:"fallback"` on any slow call, rate limit, or missing key. Gameplay never waits on the API.
- **5-minute deploy**: public repo created after kickoff → `git push -u origin main` → Vercel import
  → env var → Deploy; every push updates the live URL.

## 3. 90-second demo video script

| Time | Visual | Voice / caption |
|---|---|---|
| 0:00–0:15 | Screen recording of a real notification-filled desktop / phone; then the Problem Statement title card | "The problem: I'm trying to finish one task before a deadline and twenty notifications hit my screen." |
| 0:15–0:25 | Live URL opening in incognito: Start Screen, 3-line How to Play, big Play | "So I built TABSTORM. No login, no loading — judges land straight in the game." |
| 0:25–0:45 | Gameplay: Dismiss on social, Do Now on must-handle, combo counter, Focus Bar | "Every ping is a falling card. `1` Dismiss, `2` Defer, `3` Do Now — the same triage I do in real life." |
| 0:45–0:60 | Ignore everything → progress freezes and Focus drops; then `Space` → DND Shield, progress resumes | "Ignoring everything doesn't ship the work either. Do Not Disturb is the actual fix: the task only moves while I'm in flow." |
| 0:60–0:72 | Snooze Debt returning as stacked cards; wave siren; `@everyone` boss burst | "Snoozed pings come back as debt, and the deadline storm escalates — that's what the problem feels like." |
| 0:72–0:82 | End screen with Deep Work Score + takeaway; DevTools offline + Play Again | "And if the AI API is slow or rate-limited, the local fallback deck takes over with no freeze." |
| 0:82–0:90 | `curl /api/ai` 200 + live URL + GitHub repo + Devpost submission | "Built with Vite, React, Tailwind, Web Audio and one Vercel serverless function. Play it here." |

Keep the mechanics table from `README.md` on screen as a lower-third during 0:25–0:60 — judges
should see Game Element / The Problem / How You Solve It without you having to explain it twice.

## 4. Fallback (no live URL)

- Show `git log --oneline` (public repo created after 11:45 AM today, conventional commits).
- Run `npm run typecheck`, `npm test`, `npm run build` on the demo machine.
- `npm run dev` locally: the game is fully playable on the fallback deck (Vite does not serve
  `/api/ai`, which is exactly the crash-proof path).
- Walk through `docs/SRS.md` §4–§7 (rules, waves, AI contract).

## 5. Devpost copy

**Two sentences (paste as-is):**

> Every time I try to finish one focused task before a deadline, a flood of WhatsApp, Discord, GitHub and calendar pings pulls me out of flow. TABSTORM turns my real coping strategies — triage, honest snoozing, and Do Not Disturb — into falling-card arcade mechanics where the only way to ship the task is to protect your Focus Bar.

**Playable Game Link:** the Vercel live URL (paste into Devpost field).
**Optional longer blurb:** see `README.md` § "Problem → mechanics mapping" for the 9-row table.

## 6. Submission checklist

- [ ] Playable game link (Vercel URL) in Devpost
- [ ] Public GitHub repo created after 11:45 AM IST, Dec 22 2026
- [ ] 90-second demo video
- [ ] Two sentences on Devpost
- [ ] Optional: Name.com domain connected in Vercel → Settings → Domains
