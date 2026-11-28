/**
 * Shared types for GlanceChat.
 *
 * A ChatDigest is one row of the Telegram unread digest: a chat with a
 * count of new messages and the latest message. In live mode the data comes
 * from the Telegram Bot API (getUpdates); in demo mode it comes from the
 * built-in sample chats in telegram.ts.
 */

export interface ChatMessage {
  /** Message body, plain text. */
  text: string;
  /** Display name of the sender. */
  sender: string;
  /** Unix epoch milliseconds. */
  time: number;
}

export interface ChatDigest {
  /** Telegram chat id (stringified) or "demo-..." in demo mode. */
  id: string;
  /** Chat title shown on the glasses. */
  title: string;
  /** Number of new messages in this chat. */
  unread: number;
  /** Most recent message. */
  last: ChatMessage;
}

export interface DraftReply {
  id: string;
  text: string;
}

export type ScreenName = 'digest' | 'message' | 'reply' | 'sent' | 'listening';

/**
 * The view-model shared by the glasses containers (screens.ts) and the
 * phone-side preview page (main.ts). One source of truth, two renderers.
 */
export interface ScreenModel {
  screen: ScreenName;
  title: string;
  /** Body lines, already wrapped for the 576x288 display. */
  lines: string[];
  /** Selectable list items (empty when the screen has no list). */
  items: string[];
  /** One-line hint shown at the bottom of the screen. */
  hint: string;
}
