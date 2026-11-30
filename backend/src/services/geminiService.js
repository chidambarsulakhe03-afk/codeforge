const { GoogleGenAI } = require('@google/genai');
const config = require('../config/env');

let client;

function getClient() {
  if (!config.geminiApiKey) {
    const error = new Error('Gemini is selected but GEMINI_API_KEY is not configured on the backend.');
    error.status = 503;
    throw error;
  }
  if (!client) client = new GoogleGenAI({ apiKey: config.geminiApiKey });
  return client;
}

function toGeminiRequest(messages, abortSignal) {
  const systemInstruction = messages
    .filter((message) => message.role === 'system')
    .map((message) => message.content)
    .join('\n\n');
  const contents = messages
    .filter((message) => message.role !== 'system')
    .map((message) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [
        ...(message.content ? [{ text: message.content }] : []),
        ...(message.images || []).map((data, index) => ({
          inlineData: {
            mimeType: message.imageMimeTypes?.[index] || 'image/jpeg',
            data,
          },
        })),
      ],
    }));

  return {
    model: config.geminiModel,
    contents,
    config: {
      ...(systemInstruction ? { systemInstruction } : {}),
      ...(abortSignal ? { abortSignal } : {}),
    },
  };
}

async function classifyAmbiguousRequest(message) {
  const result = await getClient().models.generateContent({
    model: config.geminiModel,
    contents: message.slice(0, 4000),
    config: {
      systemInstruction: 'Classify the programming request with exactly one label and no other text: code_generator, debugger, problem_solver, code_explainer, or general. Use debugger for diagnosing or fixing errors, problem_solver for algorithmic/DSA problems, code_explainer for understanding code or programming concepts, code_generator for implementing code, and general for other requests.',
    },
  });
  const label = result.text?.trim().toLowerCase();
  const allowedLabels = ['code_generator', 'debugger', 'problem_solver', 'code_explainer', 'general'];
  return allowedLabels.includes(label) ? label : 'general';
}

async function streamChat(messages, onToken, abortSignal) {
  const stream = await getClient().models.generateContentStream(toGeminiRequest(messages, abortSignal));
  for await (const chunk of stream) {
    if (chunk.text) onToken(chunk.text);
  }
}

module.exports = { classifyAmbiguousRequest, streamChat, toGeminiRequest };
