const STORAGE_KEY = 'codeforge.local-conversations.v1';

export function loadConversations(storage = window.localStorage) {
  const serialized = storage.getItem(STORAGE_KEY);
  if (serialized === null) return [];

  const conversations = JSON.parse(serialized);
  if (!Array.isArray(conversations) || conversations.some((conversation) =>
    !conversation
    || typeof conversation.id !== 'string'
    || typeof conversation.title !== 'string'
    || !Array.isArray(conversation.messages)
    || conversation.messages.some((message) =>
      !message
      || typeof message.id !== 'string'
      || !['user', 'assistant'].includes(message.role)
      || typeof message.content !== 'string'))) {
    throw new Error('Saved conversations are invalid. The browser data was left unchanged.');
  }
  return conversations;
}

export function saveConversations(conversations, storage = window.localStorage) {
  storage.setItem(STORAGE_KEY, JSON.stringify(conversations));
}
