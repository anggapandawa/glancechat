# GlanceChat — Telegram unread digest for Even G2

> Heads Up Hackathon (Even Realities × TVM Ventures × Daos Hub) · Track: **Messaging & News** · also eligible for the **Best Telegram integration** special prize.

## The problem

Telegram is where life happens — family, work, crypto groups — but checking it
means pulling out your phone, unlocking it, and falling into the feed. On
Even G2 glasses, a message should take **one glance and one tap**, not a phone.

## What it does

GlanceChat shows your Telegram unread digest on the G2 display (576×288,
monochrome green) and lets you act on it hands-free:

1. **Digest** — chats with unread counts and a one-line preview, newest first.
2. **Read** — tap a chat to read the latest message, sender and time.
3. **Reply** — one tap sends a smart quick reply ("Got it, thanks!",
   "On my way — 5 min", or a "Yes" draft for questions). Long-press opens
   the glasses microphone for a voice note.
4. **Back** — double-tap returns to the digest; the digest refreshes.

No glasses needed to try it: the app runs in the free Even Hub simulator,
and the phone page renders the same screens in a 576×288 monochrome preview
you can click through.

## How it works

- Web app (TypeScript + Vite) running in a WebView inside the Even Realities
  App, talking to G2 over Bluetooth through the **Even Hub SDK**
  (`@evenrealities/even_hub_sdk` 0.0.16).
- Screens are built from SDK containers (`TextContainerProperty`,
  `ListContainerProperty`, `MenuContainerProperty`) via
  `createStartUpPageContainer` / `rebuildPageContainer`; input arrives via
  `onEvenHubEvent` (list selection, menu clicks, double-tap, long-press).
- Telegram data comes from the **Telegram Bot API** (`getUpdates` /
  `sendMessage`). No token? The app runs in **demo mode** with built-in
  sample chats, clearly labelled DEMO.
- Quick replies are rule-based and deterministic — no network, no LLM key,
  they always work on the glasses.

## Setup

```bash
npm install
npm run dev        # http://localhost:5173 — phone page + glasses preview
npm test           # 25 unit tests (node:test)
npm run build      # typecheck + production build into dist/
npm run pack       # build + package into glancechat.ehpk
```

### Even Hub simulator

```bash
npm install -g @evenrealities/evenhub-simulator
npm run dev
evenhub-simulator http://localhost:5173
```

### Live Telegram (optional)

1. Talk to `@BotFather` on Telegram, create a bot, copy its token.
2. Add the bot to the chats you want to follow (DM the bot, or add it to a group).
3. Open the app, paste the token in the "Telegram connection" panel, save.
   The token lives only in your browser's localStorage — never in the repo.

## What existed before 23 Nov 2026

Nothing of this app. Built during the hackathon build week (28 Nov 2026).
Pre-existing pieces: the Even Hub SDK, the Even Hub CLI/simulator, and the
Telegram Bot API.

## Honest limits

- The **Bot API only sees messages sent to the bot** (DMs to it, or groups
  it joined). It cannot read your personal Telegram inbox. A full
  personal-inbox digest needs a Telegram user client (MTProto) — that is
  feature request #1 in `SUBMISSION.md`.
- Voice notes open the glasses mic (`audioControl`); transcription needs a
  speech-to-text endpoint (e.g. Whisper) and is not wired yet.
- Demo mode sends nothing real; the "Sent" screen says so explicitly.

## Money safety

Read-only digest plus sending short text replies through the official
Telegram Bot API. No funds, no trading, no custody, no financial advice.
No API keys or secrets are committed — the bot token is entered at runtime
and stored only locally.

## Files

| File | What it is |
| --- | --- |
| `src/main.ts` | State machine, bridge wiring, preview mode |
| `src/screens.ts` | Glasses screens (SDK container payloads) |
| `src/telegram.ts` | Bot API client + demo data |
| `src/replies.ts` | Quick-reply drafts |
| `src/format.ts` | Text wrap/truncate for the 576×288 display |
| `src/types.ts` | Shared types |
| `tests/` | 25 unit tests, incl. SDK page validation |
| `app.json` | Even Hub manifest (`com.anggapandawa.glancechat`) |
| `glancechat.ehpk` | Packaged build (optional submission artifact) |
| `SUBMISSION.md` | Copy-paste submission text + feature requests |
| `DEMO_SCRIPT.md` | 3-minute demo video script |

## License

MIT
