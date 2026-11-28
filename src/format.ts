/**
 * Text helpers for the G2 display: monochrome green, 576 x 288 px per eye.
 *
 * The glasses render plain text only (no emoji, no rich formatting), so
 * every string that reaches a container must be ASCII and short. These
 * helpers are pure and fully unit-tested.
 */

export const GLASSES_WIDTH = 576;
export const GLASSES_HEIGHT = 288;

/** Conservative characters-per-line estimate for the G2 default text size. */
export const CHARS_PER_LINE = 44;
/** Max body lines that fit under the title on one screen. */
export const MAX_BODY_LINES = 5;

/** True when the string is plain ASCII (safe for the G2 text renderer). */
export function isAscii(s: string): boolean {
  return /^[\x20-\x7E\n]*$/.test(s);
}

/** Strip non-ASCII characters (emoji etc.) so text is safe for the glasses. */
export function toAscii(s: string): string {
  return s.replace(/[^\x20-\x7E\n]/g, '').replace(/\s+/g, ' ').trim();
}

/** Hard-truncate to maxChars, adding "..." when text was cut. */
export function truncate(text: string, maxChars: number): string {
  const clean = toAscii(text);
  if (clean.length <= maxChars) return clean;
  if (maxChars <= 3) return clean.slice(0, maxChars);
  return clean.slice(0, maxChars - 3) + '...';
}

/**
 * Word-wrap plain text to lines of at most maxChars, at most maxLines.
 * The last line gets "..." when content was cut.
 */
export function wrapText(text: string, maxChars = CHARS_PER_LINE, maxLines = MAX_BODY_LINES): string[] {
  const clean = toAscii(text);
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    // A single over-long word is hard-split so it never overflows.
    let w = word;
    while (w.length > maxChars) {
      if (current) {
        lines.push(current);
        current = '';
      }
      lines.push(w.slice(0, maxChars));
      w = w.slice(maxChars);
    }
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;
  const cut = lines.slice(0, maxLines);
  const last = cut[maxLines - 1];
  // Mark that content was cut: append "..." within the width budget.
  cut[maxLines - 1] = last.length + 3 <= maxChars ? last + '...' : last.slice(0, maxChars - 3) + '...';
  return cut;
}

/** Short relative time: "2m", "1h", "Yesterday", or "28 Nov". */
export function timeAgo(ts: number, now = Date.now()): string {
  const diff = Math.max(0, now - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** "1 unread" / "3 unread" / "no unread". */
export function unreadLabel(n: number): string {
  if (n <= 0) return 'no unread';
  return n === 1 ? '1 unread' : `${n} unread`;
}
