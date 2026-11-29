const { z } = require('zod');
const config = require('../config/env');
const { routeToAgent } = require('../router/agentRouter');
const { streamResponse } = require('../utils/streamResponse');

const guestChatSchema = z.object({
  message: z.string().trim().min(1).max(config.maxMessageLength),
  language: z.string().max(40).optional().default('Auto'),
  attachments: z.array(z.object({
    name: z.string().trim().min(1).max(180),
    content: z.string().max(50000),
  })).max(5).optional().default([]),
  context: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().max(config.maxMessageLength),
  })).max(config.maxContextMessages).optional().default([]),
});

async function guestChat(req, res) {
  const { message, language, attachments, context } = req.body;
  const attachmentText = attachments.length
    ? `\n\nAttached file contents:\n${attachments.map((file) => `--- ${file.name} ---\n${file.content}`).join('\n\n')}`
    : '';
  const agent = await routeToAgent(message, language);
  const messages = [
    { role: 'system', content: agent.systemPrompt },
    ...context.slice(-config.maxContextMessages),
    { role: 'user', content: `${message}${attachmentText}` },
  ];

  return streamResponse(res, messages, () => ({
    agentType: agent.agentType,
    agentName: agent.agentName,
  }), req.signal);
}

module.exports = { guestChatSchema, guestChat };
