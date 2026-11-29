const { z } = require('zod');

const idSchema = z.object({ id: z.string().uuid() });
const createSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
});
const renameSchema = z.object({
  title: z.string().trim().min(1).max(120),
});

async function listConversations(req, res, next) {
  try {
    const { data, error } = await req.supabase
      .from('conversations')
      .select('id,title,created_at,updated_at')
      .order('updated_at', { ascending: false });
    if (error) throw error;
    return res.json({ conversations: data });
  } catch (error) {
    return next(error);
  }
}

async function createConversation(req, res, next) {
  try {
    const { data, error } = await req.supabase
      .from('conversations')
      .insert({ user_id: req.user.id, title: req.body.title || 'New conversation' })
      .select('id,title,created_at,updated_at')
      .single();
    if (error) throw error;
    return res.status(201).json({ conversation: data });
  } catch (error) {
    return next(error);
  }
}

async function renameConversation(req, res, next) {
  try {
    const { data, error } = await req.supabase
      .from('conversations')
      .update({ title: req.body.title, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select('id,title,created_at,updated_at')
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Conversation not found.' });
    return res.json({ conversation: data });
  } catch (error) {
    return next(error);
  }
}

async function deleteConversation(req, res, next) {
  try {
    const { data, error } = await req.supabase
      .from('conversations')
      .delete()
      .eq('id', req.params.id)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Conversation not found.' });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

async function listMessages(req, res, next) {
  try {
    const { data, error } = await req.supabase
      .from('messages')
      .select('id,conversation_id,role,agent_type,content,created_at')
      .eq('conversation_id', req.params.id)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return res.json({ messages: data });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  idSchema,
  createSchema,
  renameSchema,
  listConversations,
  createConversation,
  renameConversation,
  deleteConversation,
  listMessages,
};
