const config = require('../config/env');

async function checkConnection() {
  const response = await fetch(`${config.ollamaBaseUrl}/api/tags`, {
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}`);
  const data = await response.json();
  const models = Array.isArray(data.models) ? data.models : [];
  return {
    available: true,
    model: config.ollamaModel,
    modelAvailable: models.some((item) => item.name === config.ollamaModel || item.name?.startsWith(`${config.ollamaModel}:`)),
    installedModels: models.map((item) => item.name),
  };
}

async function classifyAmbiguousRequest(message) {
  const response = await fetch(`${config.ollamaBaseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.ollamaModel,
      stream: false,
      keep_alive: config.ollamaKeepAlive,
      options: { temperature: 0 },
      messages: [
        {
          role: 'system',
          content: 'Classify the programming request with exactly one label and no other text: code_generator, debugger, problem_solver, code_explainer, or general. Use debugger for diagnosing or fixing errors, problem_solver for algorithmic/DSA problems, code_explainer for understanding code or programming concepts, code_generator for implementing code, and general for other requests.',
        },
        { role: 'user', content: message.slice(0, 4000) },
      ],
    }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`Ollama classifier returned HTTP ${response.status}`);
  const result = await response.json();
  const label = result.message?.content?.trim().toLowerCase();
  const allowedLabels = ['code_generator', 'debugger', 'problem_solver', 'code_explainer', 'general'];
  return allowedLabels.includes(label) ? label : 'general';
}

async function streamChat(messages, onToken, signal) {
  const model = messages.some((message) => message.images?.length)
    ? config.ollamaVisionModel
    : config.ollamaModel;
  let response;
  try {
    response = await fetch(`${config.ollamaBaseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: messages.map(({ imageMimeTypes, ...message }) => message),
        stream: true,
        keep_alive: config.ollamaKeepAlive,
      }),
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    const connectionError = new Error(`Cannot connect to Ollama at ${config.ollamaBaseUrl}. Install and start Ollama, then run "ollama pull ${config.ollamaModel}".`);
    connectionError.status = 503;
    throw connectionError;
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    const modelError = new Error(response.status === 404
      ? `Ollama model "${model}" was not found. Run "ollama pull ${model}".`
      : `Ollama request failed (HTTP ${response.status})${detail ? `: ${detail.slice(0, 300)}` : ''}`);
    modelError.status = 503;
    throw modelError;
  }

  if (!response.body) {
    const error = new Error('Ollama returned an empty response stream.');
    error.status = 502;
    throw error;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.trim()) continue;
        const chunk = JSON.parse(line);
        if (chunk.error) throw new Error(chunk.error);
        if (chunk.message?.content) onToken(chunk.message.content);
        if (chunk.done) return;
      }
      if (done) break;
    }
    if (buffer.trim()) {
      const lastChunk = JSON.parse(buffer);
      if (lastChunk.message?.content) onToken(lastChunk.message.content);
      if (lastChunk.error) throw new Error(lastChunk.error);
    }
  } finally {
    reader.releaseLock();
  }
}

module.exports = { checkConnection, classifyAmbiguousRequest, streamChat };
