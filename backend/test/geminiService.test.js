const test = require('node:test');
const assert = require('node:assert/strict');
const { toGeminiRequest } = require('../src/services/geminiService');

test('maps chat history and image attachments to Gemini content', () => {
  const request = toGeminiRequest([
    { role: 'system', content: 'You are a coding assistant.' },
    { role: 'user', content: 'What is in this picture?', images: ['aGVsbG8='], imageMimeTypes: ['image/png'] },
    { role: 'assistant', content: 'It is a screenshot.' },
  ]);

  assert.equal(request.config.systemInstruction, 'You are a coding assistant.');
  assert.deepEqual(request.contents, [
    {
      role: 'user',
      parts: [
        { text: 'What is in this picture?' },
        { inlineData: { mimeType: 'image/png', data: 'aGVsbG8=' } },
      ],
    },
    { role: 'model', parts: [{ text: 'It is a screenshot.' }] },
  ]);
});
