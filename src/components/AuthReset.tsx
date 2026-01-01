import React, { useEffect, useState } from 'react'
import { getSupabase } from '@/lib/supabaseClient'
import { Card, CardContent } from './ui/card'
import { Input } from './ui/input'
import { Button } from './ui/button'
import { AlertCircle, CheckCircle, Lock } from 'lucide-react'
import { toast } from 'sonner'

interface AuthResetProps {
  isDarkMode?: boolean
  onToggleTheme?: () => void
}

export function AuthReset({ isDarkMode }: AuthResetProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [success, setSuccess] = useState(false)
  const [hasSessionUser, setHasSessionUser] = useState<boolean | null>(null)

  useEffect(() => {
    // run async checks inside an inner async fn to avoid `await` in non-async callbacks
    const run = async () => {
      // Check for a test bypass (only enabled via env + url param)
      const ALLOW_E2E_BYPASS = import.meta.env.VITE_ALLOW_E2E_TESTS === 'true'
      const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
      if (ALLOW_E2E_BYPASS && urlParams?.get('e2e') === 'true') {
        // If running in E2E mode, optionally accept tokens via query params to seed the client session
        const access_token = urlParams.get('access_token')
        const refresh_token = urlParams.get('refresh_token')
        const supabase = getSupabase()

        if (access_token && refresh_token) {
          console.log('[AuthReset] E2E tokens present, setting session')
          // set session explicitly for the client so updateUser works during tests
          try {
            const r = await supabase.auth.setSession({ access_token, refresh_token })
            console.log('[AuthReset] E2E setSession result', JSON.stringify(r, null, 2))
            if (r.error) {
              console.error('[AuthReset] E2E setSession failed', r.error)
              setHasSessionUser(false)
            } else {
              console.log('[AuthReset] E2E setSession success', { user: r.data?.user })
              setHasSessionUser(true)
            }
          } catch (e) {
            console.error('[AuthReset] E2E setSession exception', e)
            setHasSessionUser(false)
          }
        } else {
          console.log('[AuthReset] E2E mode: tokens missing')
          // No tokens provided: still allow the form to render but mark session missing
          setHasSessionUser(false)
        }

        return
      }

      // Check whether the Supabase session from the reset link populated the client
      const supabase = getSupabase()
      try {
        const { data, error } = await supabase.auth.getUser()
        if (error || !data?.user) {
          setHasSessionUser(false)
        } else {
          setHasSessionUser(true)
        }
      } catch (e) {
        setHasSessionUser(false)
      }
    }

    run()
  }, [])

  const validatePassword = (pwd: string) => {
    return pwd.length >= 8 && /[A-Z]/.test(pwd) && /[a-z]/.test(pwd) && /\d/.test(pwd)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({})

    if (!password) {
      setErrors({ password: 'Password is required' })
      return
    }
    if (!validatePassword(password)) {
      setErrors({ password: 'Password must be at least 8 characters and include uppercase, lowercase, and a number' })
      return
    }
    if (password !== confirmPassword) {
      setErrors({ confirm: 'Passwords do not match' })
      return
    }

    setIsLoading(true)
    try {
      const supabase = getSupabase()
      const r = await supabase.auth.updateUser({ password })
      console.log('[AuthReset] updateUser result', JSON.stringify(r, null, 2))
      if (r.error) {
        setErrors({ general: r.error.message || 'Failed to reset password' })
        setIsLoading(false)
        return
      }

      // double-check client user state after updateUser
      try {
        const u = await supabase.auth.getUser()
        console.log('[AuthReset] getUser after update', JSON.stringify(u, null, 2))
      } catch (e) {
        console.warn('[AuthReset] getUser after update failed', e)
      }

      setSuccess(true)
      toast.success('Password updated successfully. You can now sign in with your new password.')
      // Redirect to sign in after short delay
      setTimeout(() => {
        window.location.href = '/'
      }, 1500)
    } catch (err) {
      console.error('Reset error:', err)
      setErrors({ general: 'An unexpected error occurred. Please try again.' })
      setIsLoading(false)
    }
  }

  if (hasSessionUser === null) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div>Checking reset session…</div>
      </div>
    )
  }

  if (hasSessionUser === false) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent>
            <div className="text-center">
              <div className="mb-3 text-lg font-medium">Invalid or expired reset link</div>
              <div className="text-sm text-muted-foreground">We couldn't verify a valid password reset session from the link. Please request a new password reset email and try again.</div>
              <div className="mt-4">
                <Button onClick={() => window.location.href = '/'}>Back to Sign In</Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <Card className="max-w-md w-full">
        <CardContent>
          <div className="text-center mb-4">
            <div className="text-lg font-medium">Set a new password</div>
            <div className="text-sm text-muted-foreground">Enter a secure password to complete the reset.</div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-sm mb-2">New password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10"
                />
              </div>
              {errors.password && (
                <div className="flex items-center space-x-1 mt-1 text-sm text-red-600">
                  <AlertCircle className="h-3 w-3" />
                  <span>{errors.password}</span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm mb-2">Confirm password</label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              {errors.confirm && (
                <div className="flex items-center space-x-1 mt-1 text-sm text-red-600">
                  <AlertCircle className="h-3 w-3" />
                  <span>{errors.confirm}</span>
                </div>
              )}
            </div>

            {errors.general && (
              <div className="text-sm text-destructive bg-destructive/10 p-3 rounded">{errors.general}</div>
            )}

            <Button type="submit" disabled={isLoading} className="w-full">
              {isLoading ? 'Updating…' : 'Set new password'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
