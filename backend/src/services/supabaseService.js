const { createClient } = require('@supabase/supabase-js');
const config = require('../config/env');

function isConfigured() {
  return Boolean(config.supabaseUrl && config.supabaseAnonKey);
}

function createUserClient(accessToken) {
  if (!isConfigured()) {
    const error = new Error('Supabase is not configured. Add SUPABASE_URL and SUPABASE_ANON_KEY to the root .env file.');
    error.status = 503;
    throw error;
  }
  return createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

async function getAuthenticatedUser(accessToken) {
  const client = createUserClient(accessToken);
  const { data, error } = await client.auth.getUser(accessToken);
  if (error || !data.user) {
    const authError = new Error('Your session is invalid or expired. Please sign in again.');
    authError.status = 401;
    throw authError;
  }
  return { client, user: data.user };
}

module.exports = { createUserClient, getAuthenticatedUser, isConfigured };
