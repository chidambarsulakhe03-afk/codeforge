const config = require('../config/env');
const ollama = require('./ollamaService');
const gemini = require('./geminiService');

const provider = config.geminiApiKey ? 'gemini' : 'ollama';
const model = provider === 'gemini' ? config.geminiModel : config.ollamaModel;
const activeService = provider === 'gemini' ? gemini : ollama;

async function checkConnection() {
  if (provider === 'gemini') {
    return { provider, model, available: true, modelAvailable: true };
  }

  const status = await ollama.checkConnection();
  return {
    ...status,
    provider,
    available: status.available && status.modelAvailable,
  };
}

module.exports = {
  provider,
  model,
  checkConnection,
  classifyAmbiguousRequest: (...args) => activeService.classifyAmbiguousRequest(...args),
  streamChat: (...args) => activeService.streamChat(...args),
};
