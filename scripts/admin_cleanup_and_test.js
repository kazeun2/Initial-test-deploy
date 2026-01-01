/*
Admin cleanup script:
- Deletes two admin accounts by email
- Ensures the remaining admin has is_admin set in the `users` table
- Attempts to un-confirm the admin account (if possible) and trigger a verification email
- Sends a password reset email to the admin to verify SMTP

Usage:
  SUPABASE_URL=<...> SUPABASE_SERVICE_ROLE_KEY=<...> VITE_SUPABASE_ANON_KEY=<...> VITE_APP_URL=http://localhost:3000 node scripts/admin_cleanup_and_test.js

Be careful: this will delete accounts.
*/
require('dotenv').config()
const { createClient } = require('@supabase/supabase-js')

const HAZEL = 'hazel.perez@cvsu.edu.ph'
const PAULEEN = 'pauleenkim.angon@cvsu.edu.ph'
const ADMIN_KEEP = 'mariakazandra.bendo@cvsu.edu.ph'

async function main() {
  const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  const ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY
  const APP_URL = process.env.VITE_APP_URL || 'http://localhost:3000'
  const ADMIN_KEEP_UID = process.argv[2] || process.env.ADMIN_KEEP_UID || null

  if (!SUPABASE_URL || !SERVICE_ROLE || !ANON_KEY) {
    console.error('Missing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or VITE_SUPABASE_ANON_KEY in env')
    process.exit(1)
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } })
  const anon = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } })

  // helper: find user by email (paged search)
  async function findUserByEmail(email) {
    const perPage = 100
    for (let page = 1; page <= 10; page++) {
      const res = await admin.auth.admin.listUsers({ page, per_page: perPage })
      if (res.error) throw res.error
      let users = res.data || res
      if (users && users.users) users = users.users
      if (!Array.isArray(users)) break
      const u = users.find(u => u.email && u.email.toLowerCase() === email.toLowerCase())
      if (u) return u
      if (users.length < perPage) break
    }
    return null
  }

  try {
    console.log('Searching for users to delete...')
    const hazel = await findUserByEmail(HAZEL)
    const pauleen = await findUserByEmail(PAULEEN)

    if (hazel) {
      console.log('Deleting hazel:', hazel.id, hazel.email)
      const del = await admin.auth.admin.deleteUser(hazel.id)
      console.log('delete hazel result:', del)
    } else {
      console.log('Hazel not found, skipping')
    }

    if (pauleen) {
      console.log('Deleting pauleen:', pauleen.id, pauleen.email)
      const del = await admin.auth.admin.deleteUser(pauleen.id)
      console.log('delete pauleen result:', del)
    } else {
      console.log('Pauleen not found, skipping')
    }

    // Ensure only mariakazandra is admin in users table
    console.log('Setting is_admin flags in users table')
    // set false for those two emails (ignore errors)
    try {
      await admin.from('users').update({ is_admin: false }).in('email', [HAZEL, PAULEEN])
    } catch (e) {
      console.warn('Could not clear is_admin for other emails (may not exist):', e.message || e)
    }

    // set true for the keep email — upsert if row missing
    try {
      const { data: existing } = await admin.from('users').select('*').eq('email', ADMIN_KEEP).limit(1).maybeSingle()
      if (existing) {
        const { error: updErr, data: updated } = await admin.from('users').update({ is_admin: true }).eq('email', ADMIN_KEEP)
        if (updErr) console.error('Failed to set admin flag on users table:', updErr)
        else console.log('Updated users table for admin keep:', updated)
      } else {
        // try to upsert with email
        const { error: upsertErr, data: upserted } = await admin.from('users').upsert({ email: ADMIN_KEEP, is_admin: true }, { onConflict: 'email' })
        if (upsertErr) console.error('Failed to upsert admin row in users table:', upsertErr)
        else console.log('Inserted admin row for keep:', upserted)
      }
    } catch (e) {
      console.error('Error while updating users table:', e)
    }

    // find mariakazandra account
    console.log('Finding admin keep account...')
    let actualUser = null
    if (ADMIN_KEEP_UID) {
      console.log('[admin] ADMIN_KEEP_UID provided, using getUserById')
      const { data: userById, error: getErr } = await admin.auth.admin.getUserById(ADMIN_KEEP_UID)
      if (getErr || !userById) {
        console.error('[admin] getUserById failed or user not found', getErr)
        process.exit(1)
      }
      actualUser = userById.user || userById
    } else {
      const perPage = 100
      for (let page = 1; page <= 10; page++) {
        const res = await admin.auth.admin.listUsers({ page, per_page: perPage })
        if (res.error) {
          console.error('[admin] listUsers error', res.error)
          break
        }
        let users = res.data || res
        if (users && users.users) users = users.users
        if (!Array.isArray(users)) break
        const kept = users.find(u => u.email && u.email.toLowerCase() === ADMIN_KEEP.toLowerCase())
        if (kept) {
          actualUser = kept.user || kept
          break
        }
        if (users.length < perPage) break
      }
    }

    if (!actualUser) {
      console.error('Kept admin user not found in auth list; aborting')
      process.exit(1)
    }

    console.log('Kept user:', actualUser.id, actualUser.email, 'confirmed_at=', actualUser.email_confirmed_at)

    // If already confirmed, optionally un-confirm to force verification email for test
    if (actualUser.email_confirmed_at) {
      console.log('User is currently confirmed. Attempting to clear email_confirmed_at to generate a verification email for test (this will re-confirm the account if verification proceeds).')
      try {
        const { error: clearErr } = await admin.auth.admin.updateUserById(actualUser.id, { email_confirmed_at: null })
        if (clearErr) {
          console.warn('Could not clear email_confirmed_at:', clearErr.message || clearErr)
        } else {
          console.log('Cleared email_confirmed_at successfully')
        }
      } catch (e) {
        console.warn('Error attempting to clear confirmation flag (may not be permitted):', e.message || e)
      }
    }

    // Attempt to trigger verification by updating the email (no-op change)
    try {
      console.log('Attempting to trigger verification email via updateUserById')
      const { error: updError2 } = await admin.auth.admin.updateUserById(actualUser.id, { email: actualUser.email })
      if (updError2) console.warn('updateUserById returned error:', updError2)
      else console.log('updateUserById call completed (check email logs)')
    } catch (e) {
      console.warn('updateUserById failed:', e.message || e)
    }

    // Send password reset email via anon client
    try {
      console.log('Sending password reset email (resetPasswordForEmail) via anon client')
      const redirectTo = `${APP_URL}/auth/reset`
      const { error: resetErr } = await anon.auth.resetPasswordForEmail(ADMIN_KEEP, { redirectTo })
      if (resetErr) {
        console.error('resetPasswordForEmail error:', resetErr)
      } else {
        console.log('Password reset request sent (check mailbox and Supabase Email logs)')
      }
    } catch (e) {
      console.error('resetPasswordForEmail exception:', e)
    }

    console.log('Done — check Supabase Authentication > Email logs and the user inbox for messages.')
  } catch (err) {
    console.error('Operation failed', err)
    process.exit(1)
  }
}

main()
