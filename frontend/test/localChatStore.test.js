import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConversations, saveConversations } from '../src/services/localChatStore.js';

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

test('loads an empty history and persists conversations locally', () => {
  const storage = createStorage();
  const conversations = [{
    id: 'local-1',
    title: 'First chat',
    messages: [{ id: 'message-1', role: 'user', content: 'Hi' }],
  }];

  assert.deepEqual(loadConversations(storage), []);
  saveConversations(conversations, storage);
  assert.deepEqual(loadConversations(storage), conversations);
});

test('rejects malformed saved data without replacing it', () => {
  const storage = createStorage({ 'codeforge.local-conversations.v1': '{"broken":true}' });

  assert.throws(() => loadConversations(storage), /Saved conversations are invalid/);
  assert.equal(storage.getItem('codeforge.local-conversations.v1'), '{"broken":true}');
});
