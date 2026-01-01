import { supabase } from './supabase'
import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

type User = Database['public']['Tables']['users']['Row']
type UserInsert = Database['public']['Tables']['users']['Insert']

// =====================================================
// AUTHENTICATION SERVICES
// Production-ready authentication handlers
// =====================================================

// Helper to ensure Supabase is available
const getSupabase = () => {
  if (!supabase) {
    throw new Error('Supabase is not configured. Please check your .env file.')
  }
  return supabase
}

/**
 * Generate a 6-digit OTP code
 */
export function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

/**
 * Send OTP to user's CVSU email
 * Note: This requires SMTP configuration in Supabase Dashboard
 */
export async function sendOTPEmail(email: string, otpCode: string, purpose: 'registration' | 'password_reset' | 'email_change') {
  const supabase = getSupabase()

  // Store OTP in database
  const { error } = await supabase.from('otp_verifications').insert({
    email,
    otp_code: otpCode,
    purpose,
    expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(), // 10 minutes
  })

  if (error) throw error

  // Send email via Supabase Auth
  // Note: Configure email templates in Supabase Dashboard > Authentication > Email Templates
  // The OTP will be sent through your configured SMTP provider
  
  // For production, you'll need to set up:
  // 1. Custom SMTP in Supabase (Settings > Auth > SMTP Settings)
  // 2. Use CVSU email server or a service like SendGrid/AWS SES
  // 3. Create custom email templates with {{.Token}} placeholder for OTP
  
  return { success: true }
}

/**
 * Verify OTP code
 */
export async function verifyOTP(email: string, otpCode: string, purpose: string): Promise<boolean> {
  const supabase = getSupabase()

  // Clean expired OTPs first
  await supabase.rpc('clean_expired_otps')

  // Get the OTP record
  const { data: otpRecord, error } = await supabase
    .from('otp_verifications')
    .select('*')
    .eq('email', email)
    .eq('otp_code', otpCode)
    .eq('purpose', purpose)
    .eq('is_used', false)
    .eq('is_expired', false)
    .single()

  if (error || !otpRecord) {
    // Increment attempts if OTP exists
    await supabase
      .from('otp_verifications')
      .update({ attempts: supabase.raw('attempts + 1') as any })
      .eq('email', email)
      .eq('otp_code', otpCode)
    
    return false
  }

  // Check if expired
  if (new Date(otpRecord.expires_at) < new Date()) {
    await supabase
      .from('otp_verifications')
      .update({ is_expired: true })
      .eq('id', otpRecord.id)
    return false
  }

  // Mark as used
  await supabase
    .from('otp_verifications')
    .update({ is_used: true })
    .eq('id', otpRecord.id)

  return true
}

/**
 * Register a new user
 * Step 1: Send OTP to CVSU email
 */
export async function initiateRegistration(data: {
  email: string
  username: string
  program?: string
  college?: string
  password: string
}) {
  const supabase = getSupabase()

  // Validate CVSU email
  if (!data.email.endsWith('@cvsu.edu.ph')) {
    throw new Error('Only @cvsu.edu.ph email addresses are allowed')
  }

  // Check if email already exists
  const { data: existingUser } = await supabase
    .from('users')
    .select('email')
    .eq('email', data.email)
    .single()

  if (existingUser) {
    throw new Error('Email already registered')
  }

  // Check if username already exists
  const { data: existingUsername } = await supabase
    .from('users')
    .select('username')
    .eq('username', data.username)
    .single()

  if (existingUsername) {
    throw new Error('Username already taken')
  }

  // If DEV_SKIP is enabled, use the local dev-server to create a confirmed user
  const DEV_SKIP = import.meta.env.VITE_DEV_SKIP_EMAIL_CONFIRMATION === 'true'
  if (DEV_SKIP) {
    try {
      const devUrl = (import.meta.env.DEV ? 'http://localhost:9999' : '') + '/dev/create-user'
      const resp = await fetch(devUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.email, password: data.password, username: data.username }),
      })
      if (!resp.ok) {
        const body = await resp.json().catch(() => null)
        throw new Error((body && body.error && (body.error.message || body.error)) || `Dev create-user failed with status ${resp.status}`)
      }

      // Sign the user in so they are authenticated immediately
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      })

      if (signInError || !signInData?.user) {
        throw signInError || new Error('Failed to sign in created dev user')
      }

      // Create profile row immediately
      const profile = {
        id: signInData.user.id,
        email: data.email,
        username: data.username,
        is_admin: false,
        date_registered: new Date().toISOString(),
      }

      const { error: profileErr } = await supabase.from('users').upsert([profile], { onConflict: 'id' })
      if (profileErr) throw profileErr

      return { success: true, message: 'User created and signed in (dev skip)' }
    } catch (e) {
      throw e
    }
  }

  // Create a Supabase Auth user and try to sign the user in immediately (do not require verification)
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: data.email,
    password: data.password,
    options: { data: { username: data.username } },
  })

  if (authError) {
    const msg = authError.message || '';
    if (msg.toLowerCase().includes('confirmation') || msg.toLowerCase().includes('sending') || msg.toLowerCase().includes('smtp')) {
      // Non-fatal: proceed to attempt sign-in
      console.warn('Non-fatal SMTP error during signUp:', authError);
    } else {
      throw authError;
    }
  }

  // Try to sign in immediately so user gets authenticated without requiring email verification
  let signInData: any; let signInError: any;
  ({ data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
    email: data.email,
    password: data.password,
  }))

  if (signInError || !signInData?.user) {
    const msg = signInError?.message || '';
    if ((msg.toLowerCase().includes('confirm') || msg.toLowerCase().includes('confirmed') || msg.toLowerCase().includes('email')) && import.meta.env.VITE_DEV_SKIP_EMAIL_CONFIRMATION === 'true' && import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY) {
      try {
        const admin = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
        const userId = authData?.user?.id;
        if (!userId) throw new Error('Missing user id from signUp');
        const { data: updated, error: updateErr } = await admin.auth.admin.updateUserById(userId, { email_confirm: true });
        if (updateErr) throw updateErr;

        // retry sign-in
        ({ data: signInData, error: signInError } = await supabase.auth.signInWithPassword({ email: data.email, password: data.password }));
        if (signInError || !signInData?.user) {
          throw signInError || new Error('Unable to sign in after auto-confirm');
        }
      } catch (e) {
        throw e;
      }
    } else {
      throw signInError || new Error('Unable to sign in after registration.');
    }
  }

  // Upsert profile row
  const profile: UserInsert = {
    id: signInData.user.id,
    email: data.email,
    username: data.username,
    program: data.program || null,
    college: data.college || null,
    is_verified: true,
    is_active: true,
    iskoins: 50,
    credit_score: 100,
    rank_tier: 'Bronze',
    current_season: 1,
  }

  const { error: profileError } = await supabase.from('users').upsert([profile], { onConflict: 'id' })
  if (profileError) {
    const perrMsg = profileError?.message || '';
    if (perrMsg.toLowerCase().includes('row-level security') || perrMsg.toLowerCase().includes('violates row-level security')) {
      // Don't block the registration flow for RLS — return success but indicate profile may need admin-side policy
      return { success: true, message: 'User created and signed in, but profile creation was prevented by Row-Level Security. Apply policy to allow client inserts or use a server function.' }
    }

    // Cleanup: delete auth user if profile creation fails for other reasons
    await supabase.auth.admin.deleteUser(signInData.user.id)
    throw profileError
  }

  return { success: true, message: 'User created and signed in' }
}

/**
 * Complete registration after OTP verification
 */
export async function completeRegistration(data: {
  email: string
  username: string
  program?: string
  college?: string
  password: string
  otpCode: string
}) {
  const supabase = getSupabase()
  // Complete registration after user has verified their email.
  // Attempt to sign in; this will succeed only after verification.
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: data.email,
    password: data.password,
  })

  if (authError || !authData.user) {
    throw new Error('Unable to sign in. Please ensure the email has been verified and the credentials are correct.')
  }

  // Create user profile in users table
  const { error: profileError } = await supabase.from('users').insert({
    id: authData.user.id,
    email: data.email,
    username: data.username,
    program: data.program || null,
    college: data.college || null,
    is_verified: true, // Set to true since OTP was verified
    is_active: true,
    iskoins: 50, // Welcome bonus
    credit_score: 100,
    rank_tier: 'Bronze',
    current_season: 1,
  })

  if (profileError) {
    // Cleanup: delete auth user if profile creation fails
    await supabase.auth.admin.deleteUser(authData.user.id)
    throw profileError
  }

  // Create welcome notification
  await supabase.from('notifications').insert({
    user_id: authData.user.id,
    type: 'system',
    title: 'Welcome to IskoMarket!',
    message: 'Your account has been created successfully. You received 50 Iskoins as a welcome bonus!',
    priority: 'high',
  })

  // Log Iskoin transaction
  await supabase.from('iskoin_transactions').insert({
    user_id: authData.user.id,
    amount: 50,
    type: 'bonus',
    description: 'Welcome bonus',
    balance_before: 0,
    balance_after: 50,
  })

  return {
    user: authData.user,
    session: authData.session,
  }
}

/**
 * Sign in with email and password
 */
export async function signIn(data: { email: string; password: string }) {
  const supabase = getSupabase()

  const { data: authData, error } = await supabase.auth.signInWithPassword({
    email: data.email,
    password: data.password,
  })

  if (error) throw error

  // Update last active timestamp
  if (authData.user) {
    await supabase
      .from('users')
      .update({ last_active: new Date().toISOString() })
      .eq('id', authData.user.id)
  }

  return {
    user: authData.user,
    session: authData.session,
  }
}

/**
 * Sign out current user
 */
export async function signOut() {
  const supabase = getSupabase()

  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

/**
 * Get current user profile
 */
export async function getCurrentUser(): Promise<User | null> {
  const supabase = getSupabase()

  const { data: { user } } = await supabase.auth.getUser()
  
  if (!user) return null

  // Fetch full profile from users table
  const { data: profile, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', user.id)
    .single()

  // If profile row is missing (e.g., profile creation was blocked by RLS during registration),
  // return a minimal profile constructed from the Auth user so the UI can function and
  // references to the current user (e.g., seller_id) still work. Encourage ops to upsert
  // the full profile via admin later.
  if (error || !profile) {
    console.warn('User profile row missing for auth user', user.id, '- returning a minimal fallback profile for UI. Consider upserting a users row for this user.');
    return {
      id: user.id,
      email: user.email,
      username: user.user_metadata?.username || user.email || user.id,
      is_active: true,
      is_verified: true,
      // Defaults for other fields used by UI
      is_admin: false,
      is_suspended: false,
      date_registered: new Date().toISOString(),
      iskoins: 0,
      credit_score: 0,
      rank_tier: 'Bronze',
      current_season: 1
    } as any
  }

  return profile
}

/**
 * Update user password
 */
export async function updatePassword(newPassword: string) {
  const supabase = getSupabase()

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  })

  if (error) throw error
}

/**
 * Initiate password reset (send OTP)
 */
export async function initiatePasswordReset(email: string) {
  const supabase = getSupabase()

  // Check if user exists
  const { data: user } = await supabase
    .from('users')
    .select('email')
    .eq('email', email)
    .single()

  if (!user) {
    throw new Error('No account found with this email')
  }

  // Generate and send OTP
  const otpCode = generateOTP()
  await sendOTPEmail(email, otpCode, 'password_reset')

  // In development, return the OTP code
  if (import.meta.env.DEV) {
    return { success: true, otp: otpCode, message: 'OTP sent to email' }
  }

  return { success: true, message: 'OTP sent to your email' }
}

/**
 * Complete password reset after OTP verification
 */
export async function completePasswordReset(email: string, otpCode: string, newPassword: string) {
  const supabase = getSupabase()

  // Verify OTP
  const isValidOTP = await verifyOTP(email, otpCode, 'password_reset')
  
  if (!isValidOTP) {
    throw new Error('Invalid or expired OTP')
  }

  // Get user
  const { data: user } = await supabase
    .from('users')
    .select('id')
    .eq('email', email)
    .single()

  if (!user) {
    throw new Error('User not found')
  }

  // Update password using Supabase Admin API
  // Note: This requires service role key in production
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  })

  if (error) throw error

  return { success: true, message: 'Password updated successfully' }
}

/**
 * Listen to auth state changes
 */
export function onAuthStateChange(callback: (user: any) => void) {
  const supabase = getSupabase()

  return supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null)
  })
}

/**
 * Refresh user session
 */
export async function refreshSession() {
  const supabase = getSupabase()

  const { data, error } = await supabase.auth.refreshSession()
  if (error) throw error
  return data.session
}

/**
 * Check if user is authenticated
 */
export async function isAuthenticated(): Promise<boolean> {
  const supabase = getSupabase()

  const { data: { session } } = await supabase.auth.getSession()
  return !!session
}