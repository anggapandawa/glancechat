/**
 * Quick-reply drafts: the "write" half of GlanceChat.
 *
 * Judging weights "read and write" at 25%: acting must be fast — a short
 * phrase, one tap, smart defaults. These drafts are rule-based and
 * deterministic (no network, no LLM key needed), so they always work on the
 * glasses. A future step is optional LLM drafts via OpenRouter (see
 * SUBMISSION.md feature requests).
 */

import type { ChatMessage, DraftReply } from './types.ts';

const BASE_DRAFTS: Array<[string, string]> = [
  ['ok', 'Got it, thanks!'],
  ['way', 'On my way - 5 min'],
  ['check', 'Let me check and get back to you'],
];

const QUESTION_DRAFT: DraftReply = { id: 'yes', text: 'Yes, sounds good!' };

/**
 * Build up to 3 draft replies for a message. A question-like message gets
 * a "Yes" draft first; the remaining slots are the generic defaults.
 * Pure and deterministic — unit-tested.
 */
export function draftReplies(message: ChatMessage): DraftReply[] {
  const text = message.text.toLowerCase();
  const looksLikeQuestion =
    text.includes('?') ||
    /\b(kapan|jam berapa|berapa|bisa|bisakah|mau|apakah|tolong|bantu|jadi|yuk|gimana|bagaimana)\b/.test(text);
  const drafts: DraftReply[] = [];
  if (looksLikeQuestion) drafts.push(QUESTION_DRAFT);
  for (const [id, reply] of BASE_DRAFTS) {
    if (drafts.length >= 3) break;
    if (!drafts.some((d) => d.text === reply)) drafts.push({ id, text: reply });
  }
  return drafts.slice(0, 3);
}
