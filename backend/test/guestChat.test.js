const test = require('node:test');
const assert = require('node:assert/strict');
const { guestChatSchema } = require('../src/controllers/guestChatController');

test('accepts guest chat without account credentials and applies defaults', () => {
  const parsed = guestChatSchema.parse({ message: 'Write a Python function' });
  assert.equal(parsed.language, 'Auto');
  assert.deepEqual(parsed.attachments, []);
  assert.deepEqual(parsed.context, []);
});

test('rejects empty messages and excessive conversation context', () => {
  assert.equal(guestChatSchema.safeParse({ message: '   ' }).success, false);
  assert.equal(guestChatSchema.safeParse({
    message: 'Explain this',
    context: Array.from({ length: 21 }, () => ({ role: 'user', content: 'context' })),
  }).success, false);
});
