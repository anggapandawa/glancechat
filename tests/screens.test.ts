import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateEvenHubPageContainer } from '@evenrealities/even_hub_sdk';
import { GLASSES_HEIGHT, GLASSES_WIDTH, isAscii } from '../src/format.ts';
import {
  buildDigestPage,
  buildListeningPage,
  buildMessagePage,
  buildReplyPage,
  buildSentPage,
} from '../src/screens.ts';
import { draftReplies } from '../src/replies.ts';
import { DEMO_CHATS } from '../src/telegram.ts';

function countContainers(page: { textObject?: unknown[]; listObject?: unknown[]; imageObject?: unknown[] }): number {
  return (page.textObject?.length ?? 0) + (page.listObject?.length ?? 0) + (page.imageObject?.length ?? 0);
}

/** Every screen must pass the SDK's own page validation and stay on-canvas. */
function assertValidPage(page: Parameters<typeof validateEvenHubPageContainer>[0], label: string): void {
  const result = validateEvenHubPageContainer(page);
  assert.equal(result.valid, true, `${label}: ${JSON.stringify(result)}`);
  const total = (page as { containerTotalNum?: number }).containerTotalNum;
  assert.ok(total !== undefined && total >= 1 && total <= 12, `${label}: containerTotalNum ${total}`);
  assert.equal(total, countContainers(page), `${label}: containerTotalNum must match container count`);

  const texts = (page as { textObject?: Array<{ content?: string; xPosition?: number; yPosition?: number; width?: number; height?: number }> }).textObject ?? [];
  assert.ok(texts.length <= 8, `${label}: at most 8 text containers`);
  for (const t of texts) {
    assert.ok(isAscii(t.content ?? ''), `${label}: non-ASCII in "${t.content}"`);
    assert.ok((t.xPosition ?? 0) + (t.width ?? 0) <= GLASSES_WIDTH, `${label}: text overflows horizontally`);
    assert.ok((t.yPosition ?? 0) + (t.height ?? 0) <= GLASSES_HEIGHT, `${label}: text overflows vertically`);
  }
  const lists = (page as { listObject?: Array<{ xPosition?: number; yPosition?: number; width?: number; height?: number; itemContainer?: { itemName?: string[] } }> }).listObject ?? [];
  for (const l of lists) {
    assert.ok((l.xPosition ?? 0) + (l.width ?? 0) <= GLASSES_WIDTH, `${label}: list overflows horizontally`);
    assert.ok((l.yPosition ?? 0) + (l.height ?? 0) <= GLASSES_HEIGHT, `${label}: list overflows vertically`);
    for (const item of l.itemContainer?.itemName ?? []) {
      assert.ok(isAscii(item), `${label}: non-ASCII list item "${item}"`);
    }
  }
  const menu = (page as { menuObject?: { menuItems?: Array<{ itemName?: string; itemID?: number }> } }).menuObject;
  if (menu?.menuItems) {
    assert.ok(menu.menuItems.length <= 10, `${label}: too many menu items`);
    for (const m of menu.menuItems) {
      assert.ok((m.itemName?.length ?? 0) <= 32, `${label}: menu name too long`);
      assert.ok(Number.isInteger(m.itemID) && (m.itemID ?? 0) > 0, `${label}: menu id must be non-zero`);
    }
  }
}

describe('screens', () => {
  it('digest page is valid, demo-labelled, one row per chat', () => {
    const { page, model } = buildDigestPage(DEMO_CHATS, false);
    assertValidPage(page, 'digest');
    assert.equal(model.screen, 'digest');
    assert.equal(model.items.length, 3);
    assert.ok(model.title.includes('DEMO'));
  });

  it('digest page is valid with no chats', () => {
    const { page, model } = buildDigestPage([], true);
    assertValidPage(page, 'digest-empty');
    assert.equal(model.items.length, 0);
  });

  it('message page is valid and wraps a long message', () => {
    const longChat = {
      ...DEMO_CHATS[0],
      last: {
        text: 'This is a very long message that should wrap across several lines on the small monochrome display without overflowing the 576 by 288 canvas, and it keeps going.',
        sender: 'Ibu',
        time: Date.now(),
      },
    };
    const { page, model } = buildMessagePage(longChat);
    assertValidPage(page, 'message');
    assert.equal(model.screen, 'message');
    assert.ok(model.lines.length > 1);
  });

  it('reply page is valid with 3 drafts', () => {
    const drafts = draftReplies(DEMO_CHATS[0].last);
    const { page, model } = buildReplyPage(DEMO_CHATS[0], drafts);
    assertValidPage(page, 'reply');
    assert.equal(model.items.length, 3);
  });

  it('sent page is valid (demo + live wording)', () => {
    assertValidPage(buildSentPage(DEMO_CHATS[0], 'Got it, thanks!', true).page, 'sent-demo');
    assertValidPage(buildSentPage(DEMO_CHATS[0], 'Got it, thanks!', false).page, 'sent-live');
  });

  it('listening page is valid', () => {
    assertValidPage(buildListeningPage(DEMO_CHATS[0]).page, 'listening');
  });
});
