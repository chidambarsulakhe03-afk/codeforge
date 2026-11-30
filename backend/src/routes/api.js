const express = require('express');
const { z } = require('zod');
const config = require('../config/env');
const { authenticate } = require('../middleware/authenticate');
const { validate } = require('../middleware/validate');
const conversations = require('../controllers/conversationController');
const { chatSchema, chat } = require('../controllers/chatController');
const { guestChatSchema, guestChat } = require('../controllers/guestChatController');
const aiService = require('../services/aiService');
const { classifyIntent } = require('../intent/intentClassifier');
const { isConfigured } = require('../services/supabaseService');

const router = express.Router();
const uuidParams = validate(conversations.idSchema, 'params');
const chatRateLimit = require('express-rate-limit').rateLimit({
  windowMs: config.rateLimitWindowMs,
  limit: config.rateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many chat requests. Please wait a moment and try again.' },
});

router.get('/health', async (req, res) => {
  let aiStatus;
  try {
    aiStatus = await aiService.checkConnection();
  } catch (error) {
    aiStatus = {
      provider: aiService.provider,
      model: aiService.model,
      available: false,
      modelAvailable: false,
      error: error.message,
    };
  }
  res.json({
    status: 'ok',
    ai: aiStatus,
    ollama: aiStatus.provider === 'ollama' ? aiStatus : null,
    supabaseConfigured: isConfigured(),
  });
});

router.post('/classify', (req, res) => {
  const schema = z.object({ message: z.string().trim().min(1).max(config.maxMessageLength) });
  const result = schema.safeParse(req.body);
  if (!result.success) return res.status(400).json({ error: 'Provide a message to classify.' });
  const { agentType } = classifyIntent(result.data.message);
  return res.json({ agentType });
});

router.post('/chat/guest', chatRateLimit, validate(guestChatSchema), guestChat);

router.use(authenticate);
router.get('/conversations', conversations.listConversations);
router.post('/conversations', validate(conversations.createSchema), conversations.createConversation);
router.get('/conversations/:id/messages', uuidParams, conversations.listMessages);
router.patch('/conversations/:id', uuidParams, validate(conversations.renameSchema), conversations.renameConversation);
router.delete('/conversations/:id', uuidParams, conversations.deleteConversation);
router.post('/chat', chatRateLimit, validate(chatSchema), chat);

module.exports = router;
