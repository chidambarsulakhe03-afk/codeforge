const { getAuthenticatedUser } = require('../services/supabaseService');

async function authenticate(req, res, next) {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return res.status(401).json({ error: 'Sign in to continue.' });
  try {
    const { client, user } = await getAuthenticatedUser(match[1]);
    req.supabase = client;
    req.user = user;
    return next();
  } catch (error) {
    return res.status(error.status || 401).json({ error: error.message });
  }
}

module.exports = { authenticate };
