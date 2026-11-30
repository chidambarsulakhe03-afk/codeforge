const { z } = require('zod');
const config = require('../config/env');
const { routeToAgent } = require('../router/agentRouter');
const { extractAttachments } = require('../services/attachmentService');
const { streamResponse } = require('../utils/streamResponse');

const textFileName = /\.(txt|md|py|js|jsx|ts|tsx|java|c|h|cpp|hpp|html|css|sql|json|xml|yml|yaml|sh|go|rs)$/i;
const attachmentSchema = z.object({
  name: z.string().trim().min(1).max(180),
  content: z.string().max(50000).optional(),
  data: z.string().min(4).max(5600000).regex(/^[A-Za-z0-9+/]+={0,2}$/).optional(),
  mimeType: z.enum([
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png',
    'image/webp',
  ]).optional(),
}).refine((file) => file.data === undefined
  ? typeof file.content === 'string' && textFileName.test(file.name)
  : Boolean(file.mimeType
    && Buffer.from(file.data, 'base64').toString('base64') === file.data
    && ((file.mimeType === 'application/pdf' && /\.pdf$/i.test(file.name))
      || (file.mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' && /\.docx$/i.test(file.name))
      || (file.mimeType === 'image/jpeg' && /\.(jpg|jpeg)$/i.test(file.name))
      || (file.mimeType === 'image/png' && /\.png$/i.test(file.name))
      || (file.mimeType === 'image/webp' && /\.webp$/i.test(file.name)))),
'Use a supported text, PDF, DOCX, JPG, PNG, or WebP attachment.');

const guestChatSchema = z.object({
  message: z.string().trim().min(1).max(config.maxMessageLength),
  language: z.string().max(40).optional().default('Auto'),
  attachments: z.array(attachmentSchema).max(5).optional().default([]),
  context: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().max(config.maxMessageLength),
  })).max(config.maxContextMessages).optional().default([]),
});

async function guestChat(req, res, next) {
  try {
    const { message, language, attachments, context } = req.body;
    const { text: attachmentText, images, imageMimeTypes } = await extractAttachments(attachments);
    const agent = await routeToAgent(message, language);
    const messages = [
      { role: 'system', content: agent.systemPrompt },
      ...context.slice(-config.maxContextMessages),
      {
        role: 'user',
        content: `${message}${attachmentText ? `\n\nAttached file contents:\n${attachmentText}` : ''}`,
        ...(images.length ? { images, imageMimeTypes } : {}),
      },
    ];

    return streamResponse(res, messages, () => ({
      agentType: agent.agentType,
      agentName: agent.agentName,
    }), req.signal);
  } catch (error) {
    return next(error);
  }
}

module.exports = { guestChatSchema, guestChat };
