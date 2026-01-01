import { test, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
// Load local env for Playwright runs
require('dotenv').config()

const SUPABASE_URL = process.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error('Missing Supabase env')
if (!SERVICE_ROLE) throw new Error('Missing service role key')

const admin = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } })
const anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

test('full reset flow: set new password via /auth/reset UI', async ({ page, baseURL }) => {
  const testEmail = `e2e.reset.${Date.now()}@cvsu.edu.ph`
  const initialPassword = 'InitPass123!'
  const newPassword = 'NewPass123!'

  // Create confirmed user via admin
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email: testEmail,
    password: initialPassword,
    email_confirm: true,
  })
  expect(createErr).toBeNull()
  const userId = (created as any)?.id || (created as any)?.user?.id
  expect(userId).toBeTruthy()

  // Attempt to trigger a password reset email (not required for the test; we simulate the session)
  await anon.auth.resetPasswordForEmail(testEmail, { redirectTo: `${baseURL}/auth/reset` })

  // Sign in to get session tokens
  const { data: signInData, error: signInErr } = await anon.auth.signInWithPassword({ email: testEmail, password: initialPassword })
  expect(signInErr).toBeNull()
  const access_token = signInData?.session?.access_token
  const refresh_token = signInData?.session?.refresh_token
  const user = signInData?.user
  expect(access_token).toBeTruthy()

  // Navigate to reset page with e2e bypass query so AuthReset will render in CI
  // Include real tokens in the URL so the page can call supabase.auth.setSession
  const encodedAccess = encodeURIComponent(access_token as string)
  const encodedRefresh = encodeURIComponent(refresh_token as string)
  // First load the app root so the SPA router is initialized, then push a new history state
  await page.goto(`${baseURL}/`, { waitUntil: 'networkidle' })
  await page.evaluate(({ access, refresh }) => {
    const search = `?e2e=true&access_token=${access}&refresh_token=${refresh}`
    history.pushState({}, '', '/auth/reset' + search)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, { access: encodedAccess, refresh: encodedRefresh })

  // Ensure the router picked up the new path
  await page.waitForURL('**/auth/reset**', { timeout: 5000 })
  // Wait for the reset UI to show the form
  await page.locator('text=Set a new password').waitFor({ timeout: 5000 })

  // Debug: dump localStorage token contents the page sees
  const pageToken = await page.evaluate(() => {
    return {
      supabase: localStorage.getItem('supabase.auth.token'),
      iskomarket: localStorage.getItem('iskomarket-auth')
    }
  })
  console.log('Page localStorage tokens:', pageToken)

  await page.fill('input[type="password"]', newPassword)
  // second password input
  const inputs = page.locator('input[type="password"]')
  await inputs.nth(1).fill(newPassword)

  await page.click('text=Set new password')

  // Wait for either success or error message to appear on the page
  const successLocator = page.locator('text=Password updated successfully')
  const errorLocator = page.locator('text=Failed to reset password')

  await Promise.race([
    successLocator.waitFor({ timeout: 8000 }).catch(() => null),
    errorLocator.waitFor({ timeout: 8000 }).catch(() => null),
  ])

  const successVisible = await successLocator.isVisible().catch(() => false)
  if (!successVisible) {
    // Dump page content for debugging
    console.log('Page content after submit:', await page.content())
    // also try to read generic error
    const pageError = await page.locator('text=An unexpected error occurred').isVisible().catch(() => false)
    expect(successVisible).toBeTruthy()
  }

  // Sign out any existing session in anon client
  await anon.auth.signOut()

  // Try signing in with new password
  const { data: afterSignIn, error: afterErr } = await anon.auth.signInWithPassword({ email: testEmail, password: newPassword })
  expect(afterErr).toBeNull()
  expect(afterSignIn?.session).toBeTruthy()

  // Cleanup
  await admin.auth.admin.deleteUser(userId as string)
})