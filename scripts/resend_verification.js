/*
Resend verification using Supabase service role key.
Usage:
  SUPABASE_URL=<url> SUPABASE_SERVICE_ROLE_KEY=<key> node scripts/resend_verification.js you@example.com

Notes:
- This uses admin.auth.admin.listUsers() to find the user and then calls admin.auth.admin.updateUserById(user.id, { email })
  which in many Supabase setups will re-trigger verification emails.
- Requires a valid service role key with admin privileges.
*/

require('dotenv').config()
const { createClient } = require('@supabase/supabase-js')

async function main() {
  const email = process.argv[2]
  if (!email) {
    console.error('Usage: node scripts/resend_verification.js <email>')
    process.exit(1)
  }

  const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY

  if (!SUPABASE_URL || !SERVICE_ROLE) {
    console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment')
    process.exit(1)
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } })

  try {
    console.log('[resend] listing users (paged search)...')

    // iterate pages until we find the email (or reach max pages)
    const perPage = 100
    const maxPages = 10
    let found = null
    const local = (email.split('@')[0] || '').toLowerCase()
    const domain = (email.split('@')[1] || '').toLowerCase()
    for (let page = 1; page <= maxPages; page++) {
      console.log(`[resend] listUsers page=${page}`)
      const res = await admin.auth.admin.listUsers({ page, per_page: perPage })
      if (res.error) {
        console.error('[resend] listUsers error', res.error)
        throw res.error
      }

      let users = res.data || res
      if (users && users.users) users = users.users
      if (!Array.isArray(users)) {
        console.error('[resend] unexpected listUsers response shape on page', page, JSON.stringify(res, null, 2))
        break
      }

      console.log(`[resend] page ${page} returned ${users.length} users`)

      // Remember last page sample for suggestions
      lastUsers = users

      // stop early if this page had fewer than perPage users (no more pages)
      if (users.length < perPage) break
    }

    console.log('[resend] found user?', !!found)

    if (!found) {
      // If the caller passed a UUID (user id), attempt getUserById directly
      const looksLikeId = /^[0-9a-fA-F\-]{10,}$/.test(email) && !email.includes('@')
      if (looksLikeId) {
        console.log('[resend] argument looks like a user id — attempting getUserById')
        const { data: userById, error: getErr } = await admin.auth.admin.getUserById(email)
        if (getErr || !userById) {
          console.error('[resend] getUserById failed or user not found', getErr)
          process.exit(2)
        }
        found = userById
      }
    }

    if (!found) {
      console.error('[resend] user not found')
      // Try to provide helpful suggestions using last page sample
      const localPart = email.split('@')[0]
      const domainPart = email.split('@')[1] || ''
      const suggestionsSrc = typeof lastUsers !== 'undefined' ? lastUsers : []
      const suggestions = (suggestionsSrc || []).filter(u => (u.email || '').toLowerCase().includes((localPart || '').toLowerCase()) || (u.email || '').toLowerCase().includes((domainPart || '').toLowerCase())).slice(0, 10)
      if (suggestions.length) {
        console.log('[resend] Did you mean one of these addresses?')
        suggestions.forEach(u => console.log(' -', u.id, u.email))
      } else {
        console.log('[resend] No close matches found on the pages searched. Check Supabase dashboard > Authentication > Users to confirm the email exists (copy the UID and re-run script with the UID)')
      }
      process.exit(2)
    }

    // Some responses return an object with a nested `user` key (e.g. getUserById)
    const actualUser = found.user || found

    console.log('[resend] found user — summary: id=%s email=%s confirmed_at=%s', actualUser.id, actualUser.email, actualUser.email_confirmed_at)
    console.log('[resend] full user object:')
    console.log(JSON.stringify(actualUser, null, 2))

    if (actualUser.email_confirmed_at) {
      console.log('[resend] user already has email_confirmed_at set. No verification needed.')
      process.exit(0)
    }

    console.log('[resend] attempting updateUserById to trigger verification')
    const { error: updateError } = await admin.auth.admin.updateUserById(actualUser.id, { email: actualUser.email })
    if (updateError) {
      console.error('[resend] updateUserById error', updateError)
      process.exit(3)
    }
    console.log('[resend] updateUserById result: success — check email logs')

    console.log('[resend] updateUserById successful — check your inbound mailbox and Authentication > Email logs in Supabase dashboard')
  } catch (err) {
    console.error('[resend] failed', err)
    process.exit(10)
  }
}

main()
