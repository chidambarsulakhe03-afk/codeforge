const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../src/config/env');
const { streamChat } = require('../src/services/ollamaService');

test('uses the vision model for messages containing images', async () => {
  const originalFetch = global.fetch;
  let request;
  global.fetch = async (_url, options) => {
    request = JSON.parse(options.body);
    return new Response('{"message":{"content":"Image understood."},"done":true}\n');
  };

  try {
    await streamChat([{ role: 'user', content: 'Describe this', images: ['aGVsbG8='] }], () => {});
    assert.equal(request.model, config.ollamaVisionModel);
    assert.deepEqual(request.messages[0].images, ['aGVsbG8=']);
  } finally {
    global.fetch = originalFetch;
  }
});
