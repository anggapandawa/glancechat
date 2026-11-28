/**
 * GlanceChat entry point: state machine + Even Hub bridge + phone preview.
 *
 * Runs in two modes:
 *  - GLASSES: inside the Even Realities App WebView. `waitForEvenAppBridge()`
 *    resolves, the first screen is pushed with createStartUpPageContainer,
 *    later screens with rebuildPageContainer, and glasses input arrives via
 *    onEvenHubEvent (list taps, menu clicks, double-tap, long-press mic).
 *  - PREVIEW: anywhere else (plain browser, simulator page). The same
 *    screens render into the 576x288 monochrome preview on this page and
 *    the buttons below it simulate glasses input. This is how the demo
 *    video can be recorded without hardware.
 *
 * No secrets here: the optional Telegram bot token is typed into the phone
 * page by the user and kept in localStorage only.
 */

import {
  AudioInputSource,
  OsEventTypeList,
  StartUpPageCreateResult,
  waitForEvenAppBridge,
  type EvenAppBridge,
} from '@evenrealities/even_hub_sdk';
import { draftReplies } from './replies.ts';
import {
  buildDigestPage,
  buildListeningPage,
  buildMessagePage,
  buildReplyPage,
  buildSentPage,
  digestRow,
} from './screens.ts';
import { TelegramClient } from './telegram.ts';
import type { ChatDigest, DraftReply, ScreenModel } from './types.ts';

const TOKEN_KEY = 'glancechat_bot_token';
const BRIDGE_TIMEOUT_MS = 3000;

type Mode = 'glasses' | 'preview';

interface AppState {
  mode: Mode;
  bridge: EvenAppBridge | null;
  client: TelegramClient;
  chats: ChatDigest[];
  live: boolean;
  screen: ScreenModel['screen'];
  selected: ChatDigest | null;
  drafts: DraftReply[];
  /** Parallel to model.items: chat ids on digest, draft ids on reply. */
  itemTargets: string[];
  listening: boolean;
}

const state: AppState = {
  mode: 'preview',
  bridge: null,
  client: new TelegramClient(localStorage.getItem(TOKEN_KEY)),
  chats: [],
  live: false,
  screen: 'digest',
  selected: null,
  drafts: [],
  itemTargets: [],
  listening: false,
};

/* ------------------------------------------------------------------ */
/* Logging + preview rendering                                         */
/* ------------------------------------------------------------------ */

const logEl = document.getElementById('log') as HTMLPreElement | null;

function log(msg: string): void {
  const line = `[${new Date().toLocaleTimeString()}] ${msg}`;
  console.log(line);
  if (logEl) {
    logEl.textContent += line + '\n';
    logEl.scrollTop = logEl.scrollHeight;
  }
}

function renderPreview(model: ScreenModel): void {
  const title = document.getElementById('glasses-title');
  const lines = document.getElementById('glasses-lines');
  const items = document.getElementById('glasses-items');
  const hint = document.getElementById('glasses-hint');
  if (title) title.textContent = model.title;
  if (lines) lines.textContent = model.lines.join('\n');
  if (hint) hint.textContent = model.hint;
  if (items) {
    items.innerHTML = '';
    model.items.forEach((label, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'glasses-item';
      btn.textContent = label;
      btn.addEventListener('click', () => void onSelectItem(i));
      items.appendChild(btn);
    });
  }
  const badge = document.getElementById('mode-badge');
  if (badge) badge.textContent = state.mode === 'glasses' ? 'GLASSES' : state.live ? 'PREVIEW - LIVE' : 'PREVIEW - DEMO';
}

/* ------------------------------------------------------------------ */
/* Screen transitions                                                  */
/* ------------------------------------------------------------------ */

async function showOnGlasses(page: Parameters<EvenAppBridge['rebuildPageContainer']>[0], first: boolean): Promise<void> {
  if (!state.bridge) return;
  if (first) {
    const result = await state.bridge.createStartUpPageContainer(
      page as Parameters<EvenAppBridge['createStartUpPageContainer']>[0],
    );
    if (result !== StartUpPageCreateResult.success) {
      log(`createStartUpPageContainer failed: ${result}`);
    }
  } else {
    await state.bridge.rebuildPageContainer(page);
  }
}

async function showDigest(first = false): Promise<void> {
  state.screen = 'digest';
  state.selected = null;
  state.drafts = [];
  const { page, model } = buildDigestPage(state.chats, state.live);
  state.itemTargets = state.chats.map((c) => c.id);
  renderPreview(model);
  await showOnGlasses(page, first);
}

async function showMessage(chat: ChatDigest): Promise<void> {
  state.screen = 'message';
  state.selected = chat;
  const { page, model } = buildMessagePage(chat);
  state.itemTargets = [];
  renderPreview(model);
  await showOnGlasses(page, false);
}

async function showReply(chat: ChatDigest): Promise<void> {
  state.screen = 'reply';
  state.selected = chat;
  state.drafts = draftReplies(chat.last);
  const { page, model } = buildReplyPage(chat, state.drafts);
  state.itemTargets = state.drafts.map((d) => d.id);
  renderPreview(model);
  await showOnGlasses(page, false);
}

async function showSent(chat: ChatDigest, replyText: string, simulated: boolean): Promise<void> {
  state.screen = 'sent';
  const { page, model } = buildSentPage(chat, replyText, simulated);
  state.itemTargets = [];
  renderPreview(model);
  await showOnGlasses(page, false);
  window.setTimeout(() => {
    if (state.screen === 'sent') void showDigest();
  }, 2500);
}

async function showListening(chat: ChatDigest): Promise<void> {
  state.screen = 'listening';
  state.listening = true;
  const { page, model } = buildListeningPage(chat);
  state.itemTargets = [];
  renderPreview(model);
  await showOnGlasses(page, false);
}

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

async function refreshDigest(first = false): Promise<void> {
  try {
    const { chats, live } = await state.client.fetchDigest();
    state.chats = chats;
    state.live = live;
    log(`Digest loaded: ${chats.length} chats (${live ? 'live Telegram' : 'demo data'})`);
  } catch (err) {
    log(`Telegram fetch failed (${err instanceof Error ? err.message : err}) - showing demo data`);
    state.chats = [];
    state.live = false;
    const demo = new TelegramClient(null);
    state.chats = (await demo.fetchDigest()).chats;
  }
  await showDigest(first);
}

/* ------------------------------------------------------------------ */
/* Input handling (shared by glasses events and preview clicks)        */
/* ------------------------------------------------------------------ */

async function onSelectItem(index: number): Promise<void> {
  const target = state.itemTargets[index];
  if (target === undefined) return;
  if (state.screen === 'digest') {
    const chat = state.chats.find((c) => c.id === target);
    if (chat) {
      log(`Selected chat: ${chat.title}`);
      await showMessage(chat);
    }
  } else if (state.screen === 'reply') {
    const draft = state.drafts.find((d) => d.id === target);
    const chat = state.selected;
    if (draft && chat) {
      log(`Sending reply to ${chat.title}: "${draft.text}"`);
      try {
        const res = await state.client.sendReply(chat.id, draft.text);
        await showSent(chat, draft.text, res.simulated);
      } catch (err) {
        log(`Send failed: ${err instanceof Error ? err.message : err}`);
      }
    }
  }
}

/** Select by the exact list-item label the glasses report back. */
async function onSelectItemByLabel(label: string): Promise<void> {
  if (state.screen === 'digest') {
    const idx = state.chats.findIndex((c) => digestRow(c) === label);
    if (idx >= 0) {
      await onSelectItem(idx);
      return;
    }
  }
  if (state.screen === 'reply') {
    const draftIdx = state.drafts.findIndex((d) => d.text === label || label.startsWith(d.text));
    if (draftIdx >= 0) {
      await onSelectItem(draftIdx);
      return;
    }
  }
}

async function onMenuItem(itemId: number): Promise<void> {
  if (itemId === 1 && state.screen === 'message' && state.selected) {
    await showReply(state.selected); // Reply
  } else if (itemId === 2) {
    await showDigest(); // Back
  }
}

async function onDoubleTap(): Promise<void> {
  if (state.screen === 'digest') {
    log('Double-tap: refreshing digest');
    await refreshDigest();
  } else {
    await showDigest();
  }
}

async function onLongPressStart(): Promise<void> {
  if (state.screen !== 'reply' || !state.selected) return;
  const chat = state.selected;
  log('Long press: mic on');
  if (state.bridge) {
    try {
      await state.bridge.audioControl(true, AudioInputSource.Glasses);
    } catch (err) {
      log(`audioControl failed: ${err instanceof Error ? err.message : err}`);
    }
  }
  await showListening(chat);
}

async function onLongPressEnd(): Promise<void> {
  if (!state.listening) return;
  state.listening = false;
  log('Long press released: mic off (voice transcription needs a Whisper endpoint - see README)');
  if (state.bridge) {
    try {
      await state.bridge.audioControl(false, AudioInputSource.Glasses);
    } catch (err) {
      log(`audioControl failed: ${err instanceof Error ? err.message : err}`);
    }
  }
  if (state.selected) await showReply(state.selected);
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

function wirePreviewControls(): void {
  const byId = (id: string) => document.getElementById(id);
  byId('btn-back')?.addEventListener('click', () => void showDigest());
  byId('btn-reply')?.addEventListener('click', () => {
    if (state.screen === 'message' && state.selected) void showReply(state.selected);
  });
  byId('btn-refresh')?.addEventListener('click', () => void refreshDigest());
  byId('btn-doubletap')?.addEventListener('click', () => void onDoubleTap());
  byId('btn-hold')?.addEventListener('pointerdown', () => void onLongPressStart());
  byId('btn-hold')?.addEventListener('pointerup', () => void onLongPressEnd());
  byId('btn-hold')?.addEventListener('pointerleave', () => void onLongPressEnd());

  const tokenInput = document.getElementById('bot-token') as HTMLInputElement | null;
  const saved = localStorage.getItem(TOKEN_KEY);
  if (tokenInput && saved) tokenInput.value = saved;
  byId('btn-save-token')?.addEventListener('click', async () => {
    const token = tokenInput?.value.trim() ?? '';
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
      log('Bot token saved locally (never leaves this device / repo)');
    } else {
      localStorage.removeItem(TOKEN_KEY);
      log('Bot token cleared - demo mode');
    }
    state.client = new TelegramClient(token || null);
    await refreshDigest();
  });
  byId('btn-demo')?.addEventListener('click', async () => {
    localStorage.removeItem(TOKEN_KEY);
    if (tokenInput) tokenInput.value = '';
    state.client = new TelegramClient(null);
    log('Switched to demo mode');
    await refreshDigest();
  });
}

async function boot(): Promise<void> {
  wirePreviewControls();

  // Try the real bridge first; fall back to preview mode after a timeout.
  let bridge: EvenAppBridge | null = null;
  try {
    bridge = await Promise.race([
      waitForEvenAppBridge(),
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), BRIDGE_TIMEOUT_MS)),
    ]);
  } catch (err) {
    log(`Bridge unavailable: ${err instanceof Error ? err.message : err}`);
  }

  if (bridge) {
    state.mode = 'glasses';
    state.bridge = bridge;
    log('Even App bridge connected - glasses mode');
    bridge.onEvenHubEvent((event) => {
      if (event.listEvent?.currentSelectItemName) {
        void onSelectItemByLabel(event.listEvent.currentSelectItemName);
      }
      if (event.menuItemClickEvent?.itemID) {
        void onMenuItem(event.menuItemClickEvent.itemID);
      }
      const sys = event.sysEvent;
      if (sys?.eventType === OsEventTypeList.DOUBLE_CLICK_EVENT) void onDoubleTap();
      else if (sys?.eventType === OsEventTypeList.LONG_PRESS_EVENT) void onLongPressStart();
      else if (sys?.eventType === OsEventTypeList.LONG_PRESS_RELEASE_EVENT) void onLongPressEnd();
    });
  } else {
    state.mode = 'preview';
    log('No Even App bridge - preview mode (same screens, click to simulate glasses input)');
  }

  await refreshDigest(true);
}

void boot();
