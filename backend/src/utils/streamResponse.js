const aiService = require('../services/aiService');

async function streamResponse(res, messages, onComplete, signal) {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  const send = (payload) => {
    if (!res.writableEnded && !res.destroyed) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };
  let answer = '';
  try {
    await aiService.streamChat(messages, (token) => {
      answer += token;
      send({ type: 'token', token });
    }, signal);
    if (!answer.trim()) throw new Error('The AI model returned an empty response.');
    send({ type: 'done', ...(await onComplete(answer)) });
    return res.end();
  } catch (error) {
    console.error('Chat generation failed:', error.message);
    send({ type: 'error', error: error.message || 'The AI request failed.' });
    return res.end();
  }
}

module.exports = { streamResponse };
