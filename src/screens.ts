/**
 * Glasses screens for GlanceChat.
 *
 * Every screen is built twice from one builder:
 *  - `page`: the Even Hub SDK container payload sent to the glasses
 *    (CreateStartUpPageContainer for the first screen, RebuildPageContainer
 *    for every screen change afterwards).
 *  - `model`: the plain view-model the phone-side preview page renders,
 *    so the demo video can be recorded without hardware.
 *
 * Display rules enforced here (and asserted in tests):
 *  - Canvas is 576 x 288, origin top-left; every container stays inside it.
 *  - All text is plain ASCII (the G2 renderer has no emoji support).
 *  - containerTotalNum is 1..12 and counts text + list + image containers.
 *  - zOrderIndex is unique per container on a page.
 *  - Menu item names fit the 32-byte limit, ids are non-zero uint32.
 */

import {
  CreateStartUpPageContainer,
  ListContainerProperty,
  ListItemContainerProperty,
  MenuContainerProperty,
  MenuItemProperty,
  RebuildPageContainer,
  TextContainerProperty,
} from '@evenrealities/even_hub_sdk';
import { CHARS_PER_LINE, GLASSES_HEIGHT, GLASSES_WIDTH, timeAgo, truncate, wrapText } from './format.ts';
import type { ChatDigest, DraftReply, ScreenModel } from './types.ts';

const MARGIN = 16;
const FULL_WIDTH = GLASSES_WIDTH - MARGIN * 2; // 544

export interface BuiltScreen {
  /** Payload for createStartUpPageContainer / rebuildPageContainer. */
  page: CreateStartUpPageContainer | RebuildPageContainer;
  model: ScreenModel;
}

let nextContainerId = 1;

function text(x: number, y: number, w: number, h: number, content: string, z: number): TextContainerProperty {
  return new TextContainerProperty({
    xPosition: x,
    yPosition: y,
    width: w,
    height: h,
    containerID: nextContainerId++,
    containerName: `text-${nextContainerId}`,
    zOrderIndex: z,
    content,
    textColor: 4,
    isEventCapture: 0,
  });
}

function list(x: number, y: number, w: number, h: number, items: string[], z: number): ListContainerProperty {
  return new ListContainerProperty({
    xPosition: x,
    yPosition: y,
    width: w,
    height: h,
    containerID: nextContainerId++,
    containerName: `list-${nextContainerId}`,
    zOrderIndex: z,
    itemContainer: new ListItemContainerProperty({ itemCount: items.length, itemName: items, isItemSelectBorderEn: 1 }),
    isEventCapture: 1,
  });
}

function menu(items: Array<[string, number]>): MenuContainerProperty {
  return new MenuContainerProperty({
    menuItems: items.map(([itemName, itemID]) => new MenuItemProperty({ itemName, itemID })),
  });
}

function countContainers(page: { textObject?: unknown[]; listObject?: unknown[]; imageObject?: unknown[] }): number {
  return (page.textObject?.length ?? 0) + (page.listObject?.length ?? 0) + (page.imageObject?.length ?? 0);
}

/** Header shown on the digest: "TELEGRAM - 6 unread" (+ "DEMO" in demo mode). */
export function digestHeader(chats: ChatDigest[], live: boolean): string {
  const total = chats.reduce((n, c) => n + c.unread, 0);
  return live ? `TELEGRAM - ${total} unread` : `TELEGRAM - DEMO - ${total} unread`;
}

/** One digest list row: "Keluarga (2) - Jangan lupa makan siang..." */
export function digestRow(chat: ChatDigest): string {
  return truncate(`${chat.title} (${chat.unread}) - ${chat.last.text}`, 48);
}

export function buildDigestPage(chats: ChatDigest[], live: boolean): BuiltScreen {
  const header = digestHeader(chats, live);
  const items = chats.map(digestRow);
  const textObject = [
    text(MARGIN, 8, FULL_WIDTH, 30, header, 1),
    text(MARGIN, 250, FULL_WIDTH, 28, 'Tap a chat to read - double-tap refreshes', 3),
  ];
  const listObject = items.length > 0 ? [list(MARGIN, 46, FULL_WIDTH, 196, items, 2)] : [];
  const page = new CreateStartUpPageContainer({ textObject, listObject });
  page.containerTotalNum = countContainers(page);
  return {
    page,
    model: {
      screen: 'digest',
      title: header,
      lines: chats.length === 0 ? ['No new messages.'] : [],
      items,
      hint: 'Tap a chat to read - double-tap refreshes',
    },
  };
}

export function buildMessagePage(chat: ChatDigest): BuiltScreen {
  const body = wrapText(chat.last.text, CHARS_PER_LINE, 5);
  const textObject: TextContainerProperty[] = [
    text(MARGIN, 8, FULL_WIDTH, 30, truncate(chat.title, 40), 1),
    text(MARGIN, 42, FULL_WIDTH, 24, `${truncate(chat.last.sender, 24)} - ${timeAgo(chat.last.time)}`, 2),
    ...body.map((line, i) => text(MARGIN, 74 + i * 26, FULL_WIDTH, 24, line, 3 + i)),
    text(MARGIN, 252, FULL_WIDTH, 28, 'Menu: Reply / Back', 9),
  ];
  const page = new RebuildPageContainer({
    textObject,
    menuObject: menu([['Reply', 1], ['Back', 2]]),
  });
  page.containerTotalNum = countContainers(page);
  return {
    page,
    model: {
      screen: 'message',
      title: chat.title,
      lines: [`${chat.last.sender} - ${timeAgo(chat.last.time)}`, ...body],
      items: [],
      hint: 'Menu: Reply / Back',
    },
  };
}

export function buildReplyPage(chat: ChatDigest, drafts: DraftReply[]): BuiltScreen {
  const title = truncate(`Reply to ${chat.title}`, 40);
  const items = drafts.map((d) => truncate(d.text, 48));
  const textObject = [
    text(MARGIN, 8, FULL_WIDTH, 30, title, 1),
    text(MARGIN, 250, FULL_WIDTH, 28, 'Tap a reply to send - hold to talk', 3),
  ];
  const listObject = [list(MARGIN, 46, FULL_WIDTH, 196, items, 2)];
  const page = new RebuildPageContainer({
    textObject,
    listObject,
    menuObject: menu([['Back', 2]]),
  });
  page.containerTotalNum = countContainers(page);
  return {
    page,
    model: {
      screen: 'reply',
      title,
      lines: [],
      items,
      hint: 'Tap a reply to send - hold to talk',
    },
  };
}

export function buildSentPage(chat: ChatDigest, replyText: string, simulated: boolean): BuiltScreen {
  const title = `Sent to ${truncate(chat.title, 30)}`;
  const quoted = `"${truncate(replyText, 40)}"`;
  const note = simulated ? 'Demo mode - no real message sent' : 'Delivered via Telegram';
  const textObject = [
    text(MARGIN, 60, FULL_WIDTH, 40, title, 1),
    text(MARGIN, 112, FULL_WIDTH, 30, quoted, 2),
    text(MARGIN, 252, FULL_WIDTH, 28, `${note} - back to digest...`, 3),
  ];
  const page = new RebuildPageContainer({ textObject });
  page.containerTotalNum = countContainers(page);
  return {
    page,
    model: {
      screen: 'sent',
      title,
      lines: [quoted, note],
      items: [],
      hint: 'Back to digest...',
    },
  };
}

export function buildListeningPage(chat: ChatDigest): BuiltScreen {
  const textObject = [
    text(MARGIN, 80, FULL_WIDTH, 40, '[ Listening... ]', 1),
    text(MARGIN, 132, FULL_WIDTH, 30, 'Release to stop recording', 2),
    text(MARGIN, 252, FULL_WIDTH, 28, `Voice note for ${truncate(chat.title, 24)}`, 3),
  ];
  const page = new RebuildPageContainer({ textObject });
  page.containerTotalNum = countContainers(page);
  return {
    page,
    model: {
      screen: 'listening',
      title: '[ Listening... ]',
      lines: ['Release to stop recording'],
      items: [],
      hint: `Voice note for ${chat.title}`,
    },
  };
}
