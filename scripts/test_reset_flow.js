/*
  Test script: /auth/reset workflow
  - Creates a test user via service role key (email_confirm: true)
  - Triggers reset password email (no access to actual email delivery in this test)
  - Signs in to obtain a session (access token)
  - Simulates redirect landing by setting session on client
  - Calls updateUser to change password (mimics the behaviour of the /auth/reset page)
  - Confirms sign-in with new password

  Usage: node scripts/test_reset_flow.js
  Requires environment variables in .env or process env:
    VITE_SUPABASE_URL
    VITE_SUPABASE_ANON_KEY
    SUPABASE_SERVICE_ROLE_KEY  (or VITE_SUPABASE_SERVICE_ROLE_KEY)
    VITE_APP_URL (optional, defaults to http://localhost:5173)
*/

require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY;
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
const APP_URL = process.env.VITE_APP_URL || 'http://localhost:5173';

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in env');
  process.exit(1);
}

if (!SERVICE_ROLE) {
  console.error('Missing service role key (SUPABASE_SERVICE_ROLE_KEY or VITE_SUPABASE_SERVICE_ROLE_KEY) — required for test to create confirmed user');
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
const anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

(async function run() {
  const testEmail = `qa.reset.user+${Date.now()}@cvsu.edu.ph`;
  const initialPassword = 'InitPass123!';
  const newPassword = 'NewPass123!';

  console.log('Creating confirmed test user via admin API:', testEmail);
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email: testEmail,
    password: initialPassword,
    user_metadata: { test: true },
    email_confirm: true,
  });

  if (createErr) {
    console.error('Failed to create user via admin API:', createErr);
    process.exit(1);
  }

  const userId = created?.id || created?.user?.id || null;
  console.log('Created user id:', userId);

  console.log('Triggering password reset email (will send email via Supabase hosted SMTP if configured)');
  try {
    const { error } = await anon.auth.resetPasswordForEmail(testEmail, { redirectTo: `${APP_URL}/auth/reset` });
    if (error) console.warn('resetPasswordForEmail returned warning/error (may be okay in dev):', error.message || error);
  } catch (e) {
    console.warn('resetPasswordForEmail threw (non-fatal for this test):', e.message || e);
  }

  // Sign in to get a session
  console.log('Signing in to retrieve an access token for session simulation');
  const { data: signInData, error: signInErr } = await anon.auth.signInWithPassword({ email: testEmail, password: initialPassword });
  if (signInErr) {
    console.error('Sign-in failed for created user:', signInErr.message || signInErr);
    process.exit(1);
  }

  const accessToken = signInData?.session?.access_token;
  const refreshToken = signInData?.session?.refresh_token;
  if (!accessToken) {
    console.error('No access token obtained from sign-in — cannot simulate redirect session');
    process.exit(1);
  }

  console.log('Simulating redirect: setting session on anon client');
  // setSession is available in supabase-js to simulate landing with access token
  await anon.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });

  const { data: getUserResult } = await anon.auth.getUser();
  if (!getUserResult?.user) {
    console.error('After setSession, no user is present — cannot proceed');
    process.exit(1);
  }

  console.log('Session simulation successful. Updating password via updateUser (mimics /auth/reset behaviour)');
  const { error: updateErr } = await anon.auth.updateUser({ password: newPassword });
  if (updateErr) {
    console.error('updateUser error:', updateErr.message || updateErr);
    process.exit(1);
  }

  console.log('Password updated. Signing in with new password to confirm');
  // Clear session
  await anon.auth.signOut();
  const { data: signInAfter, error: signInAfterErr } = await anon.auth.signInWithPassword({ email: testEmail, password: newPassword });
  if (signInAfterErr || !signInAfter?.session) {
    console.error('Failed to sign in with new password:', signInAfterErr?.message || signInAfterErr);
    process.exit(1);
  }

  console.log('Reset flow simulation complete — sign-in with new password succeeded.');

  // Cleanup: delete test user using admin key
  try {
    await admin.auth.admin.deleteUser(userId);
    console.log('Deleted test user:', userId);
  } catch (e) {
    console.warn('Failed to delete test user (non-fatal):', e.message || e);
  }

  process.exit(0);
})();
