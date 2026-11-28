import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isAscii, timeAgo, toAscii, truncate, unreadLabel, wrapText } from '../src/format.ts';

describe('wrapText', () => {
  it('wraps on word boundaries', () => {
    const lines = wrapText('The quick brown fox jumps over the lazy dog', 10, 10);
    assert.deepEqual(lines, ['The quick', 'brown fox', 'jumps over', 'the lazy', 'dog']);
    for (const l of lines) assert.ok(l.length <= 10);
  });

  it('hard-splits a single over-long word', () => {
    const lines = wrapText('abcdefghijklmnop', 5, 10);
    assert.deepEqual(lines, ['abcde', 'fghij', 'klmno', 'p']);
  });

  it('caps lines and marks truncation', () => {
    const lines = wrapText('one two three four five six seven eight nine ten', 12, 3);
    assert.equal(lines.length, 3);
    assert.ok(lines[2].endsWith('...'));
  });

  it('returns a single empty line for empty input', () => {
    assert.deepEqual(wrapText(''), ['']);
  });
});

describe('truncate', () => {
  it('leaves short text alone', () => {
    assert.equal(truncate('hello', 10), 'hello');
  });
  it('adds ellipsis when cutting', () => {
    assert.equal(truncate('hello world', 8), 'hello...');
  });
});

describe('ascii safety', () => {
  it('detects emoji as non-ascii', () => {
    assert.equal(isAscii('Got it 👍'), false);
    assert.equal(isAscii('Got it!'), true);
  });
  it('strips emoji', () => {
    assert.equal(toAscii('Yes 👍 sounds good'), 'Yes sounds good');
  });
});

describe('timeAgo', () => {
  it('formats minutes, hours, days', () => {
    const now = Date.now();
    assert.equal(timeAgo(now - 30 * 1000, now), 'just now');
    assert.equal(timeAgo(now - 5 * 60 * 1000, now), '5m ago');
    assert.equal(timeAgo(now - 3 * 60 * 60 * 1000, now), '3h ago');
    assert.equal(timeAgo(now - 26 * 60 * 60 * 1000, now), 'Yesterday');
  });
});

describe('unreadLabel', () => {
  it('pluralizes', () => {
    assert.equal(unreadLabel(0), 'no unread');
    assert.equal(unreadLabel(1), '1 unread');
    assert.equal(unreadLabel(6), '6 unread');
  });
});
