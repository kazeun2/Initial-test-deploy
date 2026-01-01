#!/usr/bin/env node
/* Small dev-only server to create Supabase users using the service_role key.
   Usage (local development only):
   - Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to your .env
   - Run: npm run dev:server
   - The frontend will call POST http://localhost:9999/dev/create-user with { email, password, username }

   WARNING: This server exposes your service_role key locally. Use ONLY in development and never commit your service_role key.
*/
require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env. Set them to run the dev server.');
  process.exit(1);
}

const app = express();
app.use(bodyParser.json());

const supabaseAdmin = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });

app.post('/dev/create-user', async (req, res) => {
  const { email, password, username } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }

  try {
    // Use the Admin API to create a confirmed user so client login works immediately
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      user_metadata: { username },
      // Try to mark the email as confirmed (some Supabase versions accept this)
      email_confirm: true,
    });

    if (error) {
      // Some Supabase setups might not accept `email_confirm`; return the error so client can fallback
      return res.status(500).json({ error });
    }

    return res.json({ user: data });
  } catch (err) {
    console.error('Dev create-user error:', err);
    return res.status(500).json({ error: err.message || String(err) });
  }
});

const port = process.env.DEV_SERVER_PORT || 9999;
app.listen(port, () => {
  console.log(`Dev create-user server running on http://localhost:${port}`);
});
