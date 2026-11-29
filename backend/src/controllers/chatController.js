const { z } = require('zod');
const config = require('../config/env');
const { routeToAgent } = require('../router/agentRouter');
const { streamResponse } = require('../utils/streamResponse');

const chatSchema = z.object({
  conversationId: z.string().uuid(),
  message: z.string().trim().min(1).max(config.maxMessageLength),
  language: z.string().max(40).optional().default('Auto'),
  attachments: z.array(z.object({
    name: z.string().trim().min(1).max(180),
    content: z.string().max(50000),
  })).max(5).optional().default([]),
  regenerate: z.boolean().optional().default(false),
  context: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().max(config.maxMessageLength),
  })).max(config.maxContextMessages).optional().default([]),
});

async function saveMessage(client, record) {
  const { data, error } = await client
    .from('messages')
    .insert(record)
    .select('id,conversation_id,role,agent_type,content,created_at')
    .single();
  if (error) throw error;
  return data;
}

async function chat(req, res, next) {
  const { conversationId, message, language, attachments, context, regenerate } = req.body;
  const { data: conversation, error: conversationError } = await req.supabase
    .from('conversations')
    .select('id,title')
    .eq('id', conversationId)
    .maybeSingle();
  if (conversationError) return next(conversationError);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });

  let userContent;
  if (regenerate) {
    const { data: previousUserMessage, error } = await req.supabase
      .from('messages')
      .select('content')
      .eq('conversation_id', conversationId)
      .eq('role', 'user')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return next(error);
    if (!previousUserMessage) return res.status(400).json({ error: 'There is no previous user message to regenerate.' });
    userContent = previousUserMessage.content;
  } else {
    const attachmentText = attachments.length
      ? `\n\nAttached file contents:\n${attachments.map((file) => `--- ${file.name} ---\n${file.content}`).join('\n\n')}`
      : '';
    userContent = `${message}${attachmentText}`;
  }
  const agent = await routeToAgent(message, language);
  if (!regenerate) {
    try {
      await saveMessage(req.supabase, {
        conversation_id: conversationId,
        role: 'user',
        content: userContent,
      });
    } catch (error) {
      return next(error);
    }
  }

  const title = conversation.title === 'New conversation'
    ? message.replace(/\s+/g, ' ').slice(0, 56) || 'New conversation'
    : conversation.title;
  const { error: titleError } = await req.supabase
    .from('conversations')
    .update({ title, updated_at: new Date().toISOString() })
    .eq('id', conversationId);
  if (titleError) return next(titleError);

  const messages = [
    { role: 'system', content: agent.systemPrompt },
    ...context.slice(-config.maxContextMessages),
    { role: 'user', content: userContent },
  ];

  return streamResponse(res, messages, async (answer) => {
    if (regenerate) {
      const { data: latestAssistant, error: latestError } = await req.supabase
        .from('messages')
        .select('id')
        .eq('conversation_id', conversationId)
        .eq('role', 'assistant')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (latestError) throw latestError;
      if (latestAssistant) {
        const { error: deleteError } = await req.supabase
          .from('messages')
          .delete()
          .eq('id', latestAssistant.id);
        if (deleteError) throw deleteError;
      }
    }
    const savedAssistantMessage = await saveMessage(req.supabase, {
      conversation_id: conversationId,
      role: 'assistant',
      agent_type: agent.agentType,
      content: answer,
    });
    return {
      agentType: agent.agentType,
      agentName: agent.agentName,
      message: savedAssistantMessage,
      conversationTitle: title,
    };
  }, req.signal);
}

module.exports = { chatSchema, chat };
