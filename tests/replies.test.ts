import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { draftReplies } from '../src/replies.ts';

describe('draftReplies', () => {
  it('puts a Yes draft first for questions', () => {
    const drafts = draftReplies({ text: 'Are you coming tonight?', sender: 'Ibu', time: Date.now() });
    assert.equal(drafts[0].text, 'Yes, sounds good!');
    assert.equal(drafts.length, 3);
  });

  it('detects Indonesian question words', () => {
    const drafts = draftReplies({ text: 'Kapan kamu pulang?', sender: 'Ibu', time: Date.now() });
    assert.equal(drafts[0].text, 'Yes, sounds good!');
  });

  it('returns generic defaults for statements', () => {
    const drafts = draftReplies({ text: 'BTC broke $91,200.', sender: 'Bot', time: Date.now() });
    assert.deepEqual(
      drafts.map((d) => d.text),
      ['Got it, thanks!', 'On my way - 5 min', 'Let me check and get back to you'],
    );
  });

  it('is deterministic and never exceeds 3 drafts', () => {
    const msg = { text: 'hello?', sender: 'A', time: 1 };
    assert.deepEqual(draftReplies(msg), draftReplies(msg));
    assert.ok(draftReplies(msg).length <= 3);
  });
});
