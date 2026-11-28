# GlanceChat — DoraHacks submission package

Hackathon: **Heads Up: Even Realities Hackathon** (DoraHacks)
Track: **Messaging & News** (also eligible: Best Telegram integration)
Repo: push `glance-telegram/` to a public GitHub repo (see "Steps for aa" below)

## Short description (paste into DoraHacks)

**Problem:** Telegram is where life happens — family, work, crypto groups —
but checking it means pulling out your phone and falling into the feed.

**Who it is for:** anyone who lives on Telegram and wears (or wants) Even G2
glasses: busy parents, community managers, traders following signal groups.

**How it works:** GlanceChat is a web app (TypeScript + Vite) running in the
Even Realities App WebView, talking to G2 over Bluetooth through the Even Hub
SDK. It shows a Telegram unread digest on the 576×288 monochrome display —
chats with unread counts and a one-line preview — and lets you act in seconds:
tap a chat to read the latest message, tap a smart quick reply to answer
("Got it, thanks!", "On my way — 5 min", or a "Yes" draft for questions), or
long-press to open the glasses mic for a voice note. Double-tap goes back and
refreshes. Telegram data comes from the official Bot API; with no bot token
the app runs in a clearly-labelled demo mode with sample chats, so it works in
the free Even Hub simulator with no hardware and no setup.

**Track:** Messaging & News.

## What to submit on DoraHacks

1. **Public repo link** — GitHub repo containing `glance-telegram/`
   (README explains setup).
2. **Demo video (≤ 3 min)** — recorded in the Even Hub simulator or using
   the built-in phone-page preview; script in `DEMO_SCRIPT.md`.
3. **Short description** — the text above.
4. **Feature requests (optional, up to 5)** — below.
5. **Optional:** packaged build `glancechat.ehpk` (already built in this repo).

## Feature requests for the APIs used (up to 5)

1. **Telegram personal-inbox access for glasses apps.** The Bot API only
   sees messages sent to the bot, so a real inbox digest needs a user client
   (MTProto). A sanctioned read-only inbox scope for wearable apps would
   unlock the main use case.
2. **On-device speech-to-text in the SDK.** The SDK exposes raw mic audio;
   a built-in STT (or a first-party Whisper endpoint) would make voice
   replies work without every app running its own server.
3. **List item metadata.** Lists only carry display strings; letting an item
   carry an opaque id would remove fragile label-matching on selection.
4. **Badge/unread count on the glasses menu.** A small count on the app icon
   would tell the wearer there is something new without opening the app.
5. **Simulator automation: screenshots.** The simulator's automation port is
   great for input; scripted screenshots would make demo videos and CI
   much easier.

## Money safety

Demos use read-only digest data plus short text replies through the official
Telegram Bot API. No funds held, no trading, no financial advice. No API
keys or secrets are committed anywhere in the repo.
