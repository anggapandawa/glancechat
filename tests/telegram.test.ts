import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_CHATS, TelegramClient, parseUpdates } from '../src/telegram.ts';

describe('parseUpdates', () => {
  it('groups messages by chat, counts unread, keeps the latest', () => {
    const updates = [
      { update_id: 1, message: { message_id: 1, date: 1000, chat: { id: 11, title: 'Family' }, from: { first_name: 'Ibu' }, text: 'hello' } },
      { update_id: 2, message: { message_id: 2, date: 2000, chat: { id: 11, title: 'Family' }, from: { first_name: 'Ayah' }, text: 'dinner is ready?' } },
      { update_id: 3, message: { message_id: 3, date: 1500, chat: { id: 22, first_name: 'Muse' }, from: { first_name: 'Muse' }, text: 'Delphi update' } },
      { update_id: 4, message: { message_id: 4, date: 3000, chat: { id: 22, first_name: 'Muse' } } }, // photo, no text
    ];
    const digests = parseUpdates(updates);
    assert.equal(digests.length, 2);
    // Newest first.
    assert.equal(digests[0].id, '11');
    assert.equal(digests[0].unread, 2);
    assert.equal(digests[0].last.text, 'dinner is ready?');
    assert.equal(digests[0].last.sender, 'Ayah');
    assert.equal(digests[1].id, '22');
    assert.equal(digests[1].title, 'Muse');
    assert.equal(digests[1].unread, 1);
  });

  it('ignores updates without text', () => {
    assert.deepEqual(parseUpdates([{ update_id: 9 }]), []);
  });
});

describe('demo data', () => {
  it('has 3 chats with unread messages', () => {
    assert.equal(DEMO_CHATS.length, 3);
    for (const c of DEMO_CHATS) {
      assert.ok(c.unread > 0);
      assert.ok(c.last.text.length > 0);
      assert.ok(c.title.length > 0);
    }
  });
});

describe('TelegramClient demo mode', () => {
  it('fetchDigest returns demo chats, live=false', async () => {
    const client = new TelegramClient(null);
    assert.equal(client.isLive, false);
    const { chats, live } = await client.fetchDigest();
    assert.equal(live, false);
    assert.equal(chats.length, 3);
  });

  it('sendReply is simulated, never hits the network', async () => {
    const client = new TelegramClient(null);
    const res = await client.sendReply('demo-family', 'Got it, thanks!');
    assert.deepEqual(res, { ok: true, simulated: true });
  });
});
