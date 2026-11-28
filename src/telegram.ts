/**
 * Telegram data layer for GlanceChat.
 *
 * Two modes, same interface:
 *  - LIVE: a Telegram bot token is configured (on the phone page, stored in
 *    localStorage, never committed). Reads via Bot API `getUpdates` and
 *    sends replies via `sendMessage`. Works for chats where the bot is a
 *    member (DMs to the bot, or groups the bot was added to).
 *  - DEMO: no token. Built-in sample chats so the app can be built, tested
 *    and demoed in the Even Hub simulator without any Telegram setup.
 *
 * Honest limit (also in the README): the Bot API cannot see a personal
 * Telegram inbox — only messages sent to the bot. A full personal-inbox
 * digest needs a Telegram user client (MTProto); that is feature request #1
 * in SUBMISSION.md. Nothing here holds funds or moves money.
 */

import type { ChatDigest } from './types.ts';

export const BOT_API_BASE = 'https://api.telegram.org';

/** Sample chats used in demo mode. Clearly labelled DEMO on every screen. */
export const DEMO_CHATS: ChatDigest[] = [
  {
    id: 'demo-family',
    title: 'Keluarga',
    unread: 2,
    last: {
      text: 'Nak, jangan lupa makan siang ya. Ayah sudah masak sayur sop.',
      sender: 'Ibu',
      time: Date.now() - 12 * 60 * 1000,
    },
  },
  {
    id: 'demo-bounty',
    title: 'Bounty Hunt',
    unread: 1,
    last: {
      text: 'Delphi: 3 accepted, 17 duplicate. Next check: new markets at 07:50.',
      sender: 'Muse',
      time: Date.now() - 47 * 60 * 1000,
    },
  },
  {
    id: 'demo-crypto',
    title: 'Crypto Signals',
    unread: 3,
    last: {
      text: 'BTC broke $91,200. Careful — do not FOMO in, wait for a retest.',
      sender: 'Signals Bot',
      time: Date.now() - 2 * 60 * 60 * 1000,
    },
  },
];

interface TgChat {
  id: number;
  title?: string;
  first_name?: string;
  last_name?: string;
  username?: string;
  type?: string;
}

interface TgMessage {
  message_id: number;
  date: number;
  chat: TgChat;
  from?: { first_name?: string; username?: string };
  text?: string;
}

interface TgUpdate {
  update_id: number;
  message?: TgMessage;
}

function chatTitle(chat: TgChat): string {
  if (chat.title) return chat.title;
  const name = [chat.first_name, chat.last_name].filter(Boolean).join(' ');
  if (name) return name;
  if (chat.username) return `@${chat.username}`;
  return `Chat ${chat.id}`;
}

/**
 * Turn raw Bot API `getUpdates` results into chat digests: group messages
 * by chat, count them as unread, keep the latest message per chat.
 * Sorted by latest message, newest first. Pure — unit-tested.
 */
export function parseUpdates(updates: TgUpdate[]): ChatDigest[] {
  const byChat = new Map<string, ChatDigest>();
  for (const u of updates) {
    const m = u.message;
    if (!m || typeof m.text !== 'string' || !m.text) continue;
    const id = String(m.chat.id);
    const msg = {
      text: m.text,
      sender: m.from?.first_name ?? m.from?.username ?? 'Telegram',
      time: m.date * 1000,
    };
    const existing = byChat.get(id);
    if (!existing) {
      byChat.set(id, { id, title: chatTitle(m.chat), unread: 1, last: msg });
    } else {
      existing.unread += 1;
      if (msg.time >= existing.last.time) existing.last = msg;
    }
  }
  return [...byChat.values()].sort((a, b) => b.last.time - a.last.time);
}

export interface DigestResult {
  chats: ChatDigest[];
  /** True when the data came from the live Telegram Bot API. */
  live: boolean;
}

export interface SendResult {
  ok: boolean;
  /** True when no real message was sent (demo mode). */
  simulated: boolean;
}

export class TelegramClient {
  private token: string | null;

  constructor(token?: string | null) {
    this.token = token?.trim() ? token.trim() : null;
  }

  get isLive(): boolean {
    return this.token !== null;
  }

  async fetchDigest(): Promise<DigestResult> {
    if (!this.token) {
      // Demo mode: fresh-ish copies so "time ago" stays sensible.
      return { chats: DEMO_CHATS, live: false };
    }
    const res = await fetch(`${BOT_API_BASE}/bot${this.token}/getUpdates?limit=100&timeout=10`);
    if (!res.ok) throw new Error(`Telegram API error: HTTP ${res.status}`);
    const body = (await res.json()) as { ok?: boolean; result?: TgUpdate[] };
    if (!body.ok) throw new Error('Telegram API returned ok=false (check the bot token)');
    return { chats: parseUpdates(body.result ?? []), live: true };
  }

  async sendReply(chatId: string, text: string): Promise<SendResult> {
    if (!this.token) {
      // Demo mode: pretend the send succeeded after a short beat.
      await new Promise((r) => setTimeout(r, 300));
      return { ok: true, simulated: true };
    }
    const res = await fetch(`${BOT_API_BASE}/bot${this.token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
    if (!res.ok) throw new Error(`Telegram send failed: HTTP ${res.status}`);
    const body = (await res.json()) as { ok?: boolean };
    return { ok: body.ok === true, simulated: false };
  }
}
