import { getSupabase } from '@/lib/supabaseClient'
import React, { useState, useEffect } from "react";
import { createClient } from '@supabase/supabase-js';
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  GraduationCap,
  Shield,
  CheckCircle,
  AlertCircle,
} from "lucide-react";
import iskoMarketLogo from "figma:asset/3b968d3684aca43d11e97d92782eb8bb2dea6d18.png";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "./ui/card";
import { Badge } from "./ui/badge";
import { toast } from "sonner";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { ImageWithFallback } from "./figma/ImageWithFallback";
import { ThemeToggle } from "./ThemeToggle";
// Note: example/demo accounts removed — using Supabase auth and DB only

interface AuthPageProps {
  onAuthenticated: (userData: any) => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
}

export function AuthPage({
  onAuthenticated,
  isDarkMode,
  onToggleTheme,
}: AuthPageProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);
  const [mode, setMode] = useState<'login'|'register'|'forgot'>('login');
  const [forgotPasswordStep, setForgotPasswordStep] =
    useState(1); // 1: email, 2: code, 3: new password
  const [registrationStep, setRegistrationStep] = useState(1); // 1: form, 2: verification, 3: success

  // Login attempt tracking
  const [loginAttempts, setLoginAttempts] = useState<number>(0);
  const [isLoginLocked, setIsLoginLocked] = useState(false);
  const [lockoutTimer, setLockoutTimer] = useState<number>(0);
  const [
    showPasswordResetSuccess,
    setShowPasswordResetSuccess,
  ] = useState(false);

  // Login form state
  const [loginForm, setLoginForm] = useState({
    email: "",
    password: "",
  });

  // Registration form state
  const [registerForm, setRegisterForm] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  // Forgot password form state
  const [forgotPasswordForm, setForgotPasswordForm] = useState({
    email: "",
    code: "",
    newPassword: "",
    confirmNewPassword: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>(
    {},
  );
  const [lastAuthError, setLastAuthError] = useState<string | null>(null);
  const [sentCode, setSentCode] = useState(""); // Store the generated code for verification (password reset demo)
  const [pendingUserData, setPendingUserData] =
    useState<any>(null); // Store user data pending verification
  const [resendCooldown, setResendCooldown] = useState(0);

  // Admin email list
  const ADMIN_EMAILS = [
    "mariakazandra.bendo@cvsu.edu.ph",
    "hazel.perez@cvsu.edu.ph",
    "pauleenkim.angon@cvsu.edu.ph",
  ];

  // Lockout timer effect
  useEffect(() => {
    if (lockoutTimer > 0) {
      const timer = setTimeout(() => {
        setLockoutTimer(lockoutTimer - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (lockoutTimer === 0 && isLoginLocked) {
      setIsLoginLocked(false);
      setLoginAttempts(0);
    }
  }, [lockoutTimer, isLoginLocked]);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => {
        setResendCooldown(resendCooldown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const validateCvsuEmail = (email: string) => {
    const cvsuDomains = ["@cvsu.edu.ph"];
    return cvsuDomains.some((domain) =>
      email.toLowerCase().endsWith(domain),
    );
  };



  const validatePassword = (password: string) => {
    return (
      password.length >= 8 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /\d/.test(password)
    );
  };

  const isAdminEmail = (email: string) => {
    return ADMIN_EMAILS.some(
      (adminEmail) =>
        adminEmail.toLowerCase() === email.toLowerCase(),
    );
  };


  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isLoginLocked) return;

    setIsLoading(true);
    setErrors({});

    try {
      const newErrors: Record<string, string> = {};

      if (!loginForm.email) {
        newErrors.email = "Email is required";
      } else if (!validateCvsuEmail(loginForm.email)) {
        newErrors.email =
          "Please use your CvSU email address (@cvsu.edu.ph)";
      }

      if (!loginForm.password) {
        newErrors.password = "Password is required";
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        return;
      }

      // First try: Supabase
      try {
        const supabase = getSupabase();

        const { data, error } = await supabase.auth.signInWithPassword({
          email: loginForm.email,
          password: loginForm.password,
        });

        if (error) {
          // Increment attempts
          setLoginAttempts((prev: number) => {
            const attempts = prev + 1;

            if (attempts >= 5) {
              setIsLoginLocked(true);
              setLockoutTimer(300); // 5 minutes
            }

            return attempts;
          });

          const emsg = error.message || '';
          if (emsg.toLowerCase().includes('confirm') || emsg.toLowerCase().includes('verified') || emsg.toLowerCase().includes('email')) {
            setErrors({ general: 'It looks like your email may not be verified. Please check your inbox for the verification link and click it before signing in.' });
            setLastAuthError(JSON.stringify(error, null, 2));
          } else {
            setErrors({ password: emsg });
          }
          return;
        }

        const user = data.user;

        if (!user) {
          setErrors({ general: "Login failed. No user returned." });
          return;
        }

        // Try to fetch the user's profile row to include extra metadata
        try {
          const { data: profile, error: profileFetchError } = await supabase
            .from('users')
            .select('*')
            .eq('id', user.id)
            .single();

          if (profileFetchError) {
            console.warn('Failed to fetch user profile after login:', profileFetchError);
          }

          onAuthenticated({
            id: user.id,
            email: user.email,
            username: profile?.username || user.email?.split("@")[0],
            name: profile?.username || user.email?.split("@")[0],
            isAdmin: profile?.is_admin ?? isAdminEmail(user.email || ""),
            date_registered: profile?.created_at || user.created_at,
          });
        } catch (pfErr) {
          console.warn('Error fetching profile after login:', pfErr);
          onAuthenticated({
            id: user.id,
            email: user.email,
            username: user.email?.split("@")[0],
            name: user.email?.split("@")[0],
            isAdmin: isAdminEmail(user.email || ""),
            date_registered: user.created_at,
          });
        }

        setLoginAttempts(0);
        setIsLoginLocked(false);
        return;
      } catch (supabaseErr) {
        // No longer falling back to local/demo storage — Supabase should be available
        console.warn('Supabase login failed or not reachable', supabaseErr);
        setErrors({ general: 'Authentication service is unavailable. Please check your network or Supabase configuration.' });
        setIsLoading(false);
        return;
      }
    } catch (err) {
      console.error("Login error:", err);
      setErrors({ general: "Unexpected error. Please try again." });
    } finally {
      setIsLoading(false);
    }
  };

const handleRegister = async (e: React.FormEvent) => {
  e.preventDefault();
  setIsLoading(true);
  setErrors({});

  try {
    // ======================
    // STEP 1: VALIDATION
    // ======================
    if (registrationStep === 1) {
      const newErrors: Record<string, string> = {};

      if (!registerForm.username.trim()) {
        newErrors.username = "Username is required";
      } else if (registerForm.username.trim().length > 10) {
        newErrors.username = "Username must be 10 characters or less";
      } else if (!/^[a-zA-Z0-9_]+$/.test(registerForm.username.trim())) {
        newErrors.username =
          "Username can only contain letters, numbers, and underscores";
      }

      const ALLOW_ADMIN_REGISTER = import.meta.env.VITE_ALLOW_ADMIN_REGISTER === 'true';

      if (!registerForm.email) {
        newErrors.email = "Email is required";
      } else if (!validateCvsuEmail(registerForm.email)) {
        newErrors.email =
          "Please use your CvSU email address (@cvsu.edu.ph)";
      } else if (isAdminEmail(registerForm.email) && !ALLOW_ADMIN_REGISTER) {
        newErrors.email =
          "Admin accounts cannot register. Please log in directly.";
      }

      if (!registerForm.password) {
        newErrors.password = "Password is required";
      } else if (!validatePassword(registerForm.password)) {
        newErrors.password =
          "Password must be at least 8 characters with uppercase, lowercase, and number";
      }

      if (registerForm.password !== registerForm.confirmPassword) {
        newErrors.confirmPassword = "Passwords do not match";
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        setIsLoading(false);
        return;
      }

      // Create Supabase Auth user and require email verification.
      try {
        const supabase = getSupabase();

        const emailRedirect = `${import.meta.env.VITE_APP_URL || 'http://localhost:5173'}/auth/callback`;

        const { data: authData, error: authError } = await supabase.auth.signUp({
          email: registerForm.email,
          password: registerForm.password,
          options: { data: { username: registerForm.username.trim() }, emailRedirectTo: emailRedirect },
        });

        console.log('[AuthPage] signUp result', JSON.stringify({ authData, authError }, null, 2));

        if (authError) {
          const msg = authError?.message || '';
          if (msg.includes('duplicate') || msg.includes('already exists')) {
            setErrors({ general: 'An account with this email already exists. Please sign in or reset your password.' });
            setIsLoading(false);
            return;
          } else {
            setErrors({ general: msg || 'Signup failed' });
            setIsLoading(false);
            return;
          }
        }

        // Success: Instruct user to check their email for verification link
        setPendingUserData({ email: registerForm.email, username: registerForm.username.trim() });
        setRegistrationStep(2);
        toast.success('Signup complete. Check your email and click the verification link to activate your account.');
        setIsLoading(false);
        return;
      } catch (err) {
        console.error('Signup error:', err);
        setErrors({ general: 'Signup failed: unable to reach authentication service.' });
        setIsLoading(false);
        return;
      }


    }

  } catch (err) {
    setErrors({
      general: "Registration failed. Please try again.",
    });
  } finally {
    setIsLoading(false);
  }
};


  const handleResendVerificationEmail = async () => {
    // Attempt to resend verification via admin if service role key is configured (server-side key required)
    const SERVICE_ROLE = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
    if (!pendingUserData?.email) {
      setErrors({ general: 'No pending registration found to resend verification.' });
      return;
    }

    if (!SERVICE_ROLE) {
      toast('If you did not receive the email, please check your spam folder or contact support to resend the verification link.');
      return;
    }

    try {
      const admin = createClient(import.meta.env.VITE_SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
      // There is no safe client-side API to re-send verification without service role; this is best effort and only works server-side.
      // Attempt to update the user's email via admin which may trigger a re-send depending on Supabase settings.
      const { data: users } = await admin.auth.admin.listUsers();
      console.log('[AuthPage] admin.listUsers returned count', (users || []).length);
      const user = (users as any).find((u: any) => u.email === pendingUserData.email);
      if (!user) {
        setErrors({ general: 'Unable to find user to resend verification.' });
        return;
      }
      console.log('[AuthPage] found user for resend', user.id, user.email);
      const { error } = await admin.auth.admin.updateUserById(user.id, { email: pendingUserData.email });
      if (error) {
        console.error('[AuthPage] resend updateUserById error', error);
        setErrors({ general: error.message || 'Failed to resend verification email.' });
        return;
      }

      console.log('[AuthPage] resend updateUserById success')
      toast.success('Verification email resent. Check your inbox.');
    } catch (err) {
      console.error('Resend verification error:', err);
      setErrors({ general: 'Failed to resend verification email. Please contact support.' });
    }
  };

  const handleResendPasswordResetCode = async () => {
    if (resendCooldown > 0) return;

    if (!forgotPasswordForm.email) {
      setErrors({ general: 'Please enter an email address to resend the reset link.' });
      return;
    }

    setIsLoading(true);
    try {
      const supabase = getSupabase();
      const redirectTo = `${import.meta.env.VITE_APP_URL || 'http://localhost:5173'}/auth/reset`;
      const { error } = await supabase.auth.resetPasswordForEmail(forgotPasswordForm.email, { redirectTo });
      setResendCooldown(30);
      if (error) {
        setErrors({ general: error.message || 'Failed to resend password reset email.' });
      } else {
        toast.success('Password reset email resent. Please check your inbox.');
      }
    } catch (err) {
      console.error('Resend password reset error:', err);
      setErrors({ general: 'Unable to resend password reset email. Please try again later.' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleProceedToLogin = () => {
    setRegistrationStep(1);
    setMode('login');
    setLoginForm({ email: registerForm.email, password: "" });
    setRegisterForm({
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
    });
    setPendingUserData(null);
    setErrors({});
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrors({});
    try {
      // Validate email
      if (!forgotPasswordForm.email) {
        setErrors({ email: 'Email is required' });
        setIsLoading(false);
        return;
      }

      if (!validateCvsuEmail(forgotPasswordForm.email)) {
        setErrors({ email: 'Please use your CvSU email address (@cvsu.edu.ph)' });
        setIsLoading(false);
        return;
      }

      const supabase = getSupabase();

      // Ensure the email exists in our users table
      const { data: profile, error: profileErr } = await supabase
        .from('users')
        .select('id')
        .eq('email', forgotPasswordForm.email)
        .single();

      if (profileErr || !profile) {
        setErrors({ email: 'No account found with this email address' });
        setIsLoading(false);
        return;
      }

      // Trigger Supabase password reset email
      const redirectTo = `${import.meta.env.VITE_APP_URL || 'http://localhost:5173'}/auth/reset`;
      const { data, error } = await supabase.auth.resetPasswordForEmail(forgotPasswordForm.email, { redirectTo });

      if (error) {
        setErrors({ general: error.message || 'Failed to send password reset email' });
        setIsLoading(false);
        return;
      }

      toast.success('Password reset email sent. Check your inbox.');
      setShowPasswordResetSuccess(true);
      setForgotPasswordStep(3);
    } catch (error) {
      console.error('Forgot password error:', error);
      setErrors({ general: 'An error occurred. Please try again.' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackToLogin = () => {
    setMode('login');
    setForgotPasswordStep(1);
    setForgotPasswordForm({
      email: "",
      code: "",
      newPassword: "",
      confirmNewPassword: "",
    });
    setSentCode("");
    setErrors({});
  };

  return (
    <div className="min-h-screen h-screen relative flex flex-col overflow-y-auto auth-transition">
      {/* Premium Radial Gradient Background - Light & Dark Mode */}
      <div
        className="absolute inset-0"
        style={{
          background: isDarkMode
            ? `linear-gradient(135deg, #0c251b 0%, #092017 100%)`
            : `radial-gradient(circle at center, #E7F4EC 0%, #CDE7D7 100%)`,
        }}
      >
        {/* Film-Grain Texture (Dark Mode Only) */}
        {isDarkMode && (
          <div
            className="absolute inset-0 opacity-[0.03]"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' /%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
              backgroundRepeat: "repeat",
            }}
          />
        )}

        {/* Soft Vignette */}
        <div
          className="absolute inset-0"
          style={{
            background: isDarkMode
              ? `radial-gradient(circle at center, transparent 30%, rgba(0, 0, 0, 0.5) 100%)`
              : `radial-gradient(circle at center, transparent 50%, rgba(0, 100, 0, 0.03) 100%)`,
          }}
        />
      </div>

      {/* Top App Header with Theme Toggle */}
      <div 
        className="w-full relative z-20 flex justify-end"
        style={{
          height: "56px",
          paddingTop: "16px",
          paddingRight: "16px",
          paddingLeft: "0px",
        }}
      >
        <div className="opacity-80 hover:opacity-100 transition-opacity">
          <ThemeToggle
            isDark={isDarkMode}
            onToggle={onToggleTheme}
            size="sm"
          />
        </div>
      </div>

      {/* Centered Content Container */}
      <div className="flex-1 flex items-center justify-center p-4 md:p-6 relative z-10">
        <div
          className="w-full max-w-[400px]"
          data-view-container
        >
        {/* Modern Brand Header - Left-Aligned with Logo */}
        <div
          className="flex items-center justify-center mb-5 animate-in fade-in slide-in-from-bottom-3"
          style={{
            // Explicitly include fill-mode in shorthand to avoid mixing shorthand + non-shorthand warnings
            animation: "fadeInUp 280ms ease-out 0ms 1 normal both",
          }}
        >
          <div className="flex items-center gap-4">
            {/* Logo Container with Soft Glow */}
            <div className="relative flex-shrink-0">
              {/* Soft Glow Behind Logo */}
              {!isDarkMode && (
                <div
                  className="absolute inset-0 opacity-50"
                  style={{
                    filter: "blur(20px)",
                    background:
                      "radial-gradient(circle, rgba(0, 100, 0, 0.15) 0%, transparent 70%)",
                    transform: "scale(1.4)",
                  }}
                />
              )}

              {/* Logo Box */}
              <div
                className="w-14 h-14 md:w-16 md:h-16 rounded-[12px] flex items-center justify-center relative
                  bg-gradient-to-br from-green-50/90 via-green-100/70 to-emerald-50/90 
                  dark:from-green-900/50 dark:via-emerald-900/40 dark:to-green-950/50
                  border border-green-200/50 dark:border-green-700/40
                  overflow-visible backdrop-blur-sm"
                style={{
                  boxShadow: `
                    0 2px 12px rgba(34, 197, 94, 0.12),
                    0 0 0 1px rgba(78, 255, 161, 0.06),
                    inset 0 1px 2px rgba(255, 255, 255, 0.15),
                    inset 0 -1px 3px rgba(0, 0, 0, 0.06)
                  `,
                }}
              >
                {/* Inner Radial Gradient */}
                <div
                  className="absolute inset-0 opacity-75 rounded-[20px]"
                  style={{
                    background:
                      "radial-gradient(circle at center, rgba(78, 255, 161, 0.28) 0%, transparent 70%)",
                  }}
                />

                {/* Logo Image with Enhanced Visibility */}
                <div className="relative">
                  {/* Light Mode: Mint Glow Behind Icon */}
                  {!isDarkMode && (
                    <div
                      className="absolute inset-0 opacity-40"
                      style={{
                        filter: "blur(12px)",
                        background:
                          "radial-gradient(circle, rgba(51, 210, 124, 0.13) 0%, transparent 70%)",
                        transform: "scale(1.2)",
                      }}
                    />
                  )}

                  {/* Dark Mode: Premium Outer Glow with #45F3A6 */}
                  {isDarkMode && (
                    <>
                      <div
                        className="absolute inset-0 opacity-[0.14]"
                        style={{
                          filter: "blur(16px)",
                          background:
                            "radial-gradient(circle, rgba(69, 243, 166, 0.14) 0%, transparent 60%)",
                          transform: "scale(1.5)",
                        }}
                      />

                      {/* Inner Glow Layer */}
                      <div
                        className="absolute inset-0 opacity-[0.14] rounded-full"
                        style={{
                          filter: "blur(10px)",
                          background:
                            "radial-gradient(circle, rgba(69, 243, 166, 0.15) 0%, transparent 50%)",
                          transform: "scale(1.2)",
                        }}
                      />

                      {/* Soft Off-White Glow Behind Icon */}
                      <div
                        className="absolute inset-0 opacity-[0.13]"
                        style={{
                          filter: "blur(10px)",
                          background:
                            "radial-gradient(circle, rgba(247, 246, 242, 0.15) 0%, transparent 50%)",
                          transform: "scale(1.15)",
                        }}
                      />
                    </>
                  )}

                  <img
                    src={iskoMarketLogo}
                    alt="IskoMarket Logo"
                    className="h-8 w-8 md:h-10 md:w-10 object-contain relative z-10"
                    style={{
                      filter: isDarkMode
                        ? "brightness(3.5) saturate(0.1) drop-shadow(0 2px 8px rgba(247, 246, 242, 0.3))"
                        : "brightness(1.15) contrast(1.08) drop-shadow(0 2px 4px rgba(0, 0, 0, 0.08))",
                      opacity: isDarkMode ? "1" : "0.95",
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Brand Text - Left Aligned */}
            <div className="flex flex-col items-start justify-center">
              {/* Title with Premium Glow */}
              <div className="relative">
                <h1
                  style={{
                    fontSize: "28px",
                    fontWeight: 600,
                    fontFamily:
                      "Inter, system-ui, -apple-system, sans-serif",
                    letterSpacing: isDarkMode
                      ? "0.01em"
                      : "0.006em",
                    lineHeight: "1.1",
                    color: isDarkMode ? "#F7F6F2" : "#006400",
                    filter: isDarkMode
                      ? "drop-shadow(0 0 14px rgba(48, 209, 88, 0.07))"
                      : "none",
                  }}
                  className="md:text-[30px]"
                >
                  IskoMarket
                </h1>

                {/* Mint Accent Line */}
                <div
                  className="absolute left-0 -bottom-1 h-[1px] bg-[#32CD32] opacity-40"
                  style={{
                    width: "100%",
                  }}
                />
              </div>

              {/* Subtitle with Enhanced Visibility */}
              <p
                style={{
                  fontSize: "15px",
                  fontWeight: 400,
                  fontFamily:
                    "Inter, system-ui, -apple-system, sans-serif",
                  letterSpacing: isDarkMode
                    ? "0.015em"
                    : "0.015em",
                  lineHeight: "1.4",
                  marginTop: "6px",
                  color: isDarkMode ? "#D9D7D2" : "#006400",
                  opacity: isDarkMode ? 1 : 0.85,
                  filter: isDarkMode
                    ? "drop-shadow(0 0 8px rgba(48, 209, 88, 0.04))"
                    : "none",
                }}
                className="md:text-[16px]"
              >
                Cavite State University – Main Campus
              </p>
            </div>
          </div>
        </div>

        <Card
          className="shadow-lg relative overflow-visible"
          style={{
            borderRadius: "20px",
            backgroundColor: isDarkMode ? "rgba(15, 45, 29, 0.7)" : "#F7F9F4",
            border: isDarkMode
              ? "1px solid rgba(20, 184, 166, 0.15)"
              : "1px solid rgba(0, 100, 0, 0.12)",
            boxShadow: isDarkMode
              ? "0 0 0 1px rgba(20, 184, 166, 0.1), 0 0 30px rgba(20, 184, 166, 0.2), 0 8px 32px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.05)"
              : "0 2px 12px rgba(0, 100, 0, 0.06)",
            backdropFilter: isDarkMode ? "blur(16px)" : "none",
          }}
        >
          <CardContent className="px-7 pb-8 pt-8">
            {/* Auth Mode Buttons - Hidden on registration step 3 */}
            {mode !== 'forgot' && !(mode === 'register' && registrationStep === 3) && (
                <div className="flex space-x-2 mb-[18px]">
                  <Button
                    variant={
                      mode === 'login'
                        ? "default"
                        : "outline"
                    }
                    onClick={() => setMode('login')}
                    className="flex-1 transition-all duration-300 hover:-translate-y-0.5"
                    style={
                      mode === 'login'
                        ? {
                            background: isDarkMode
                              ? "linear-gradient(135deg, #0c8f4a 0%, #067232 100%)"
                              : "#007A24",
                            color: "#ffffff",
                            border: "none",
                            height: "44px",
                            borderRadius: "22px",
                            fontSize: "14px",
                            fontWeight: 500,
                            boxShadow: isDarkMode
                              ? "0 0 20px rgba(12, 143, 74, 0.4), 0 4px 12px rgba(0, 0, 0, 0.3)"
                              : "0 2px 8px rgba(0, 122, 36, 0.2)",
                          }
                        : {
                            backgroundColor: "transparent",
                            color: isDarkMode
                              ? "#B9EFB9"
                              : "#006400",
                            border: isDarkMode
                              ? "1px solid rgba(20, 184, 166, 0.2)"
                              : "1px solid #8FBF91",
                            height: "44px",
                            borderRadius: "22px",
                            fontSize: "14px",
                            fontWeight: 500,
                          }
                    }
                  >
                    Sign In
                  </Button>
                  <Button
                    variant={
                      mode === 'register'
                        ? "default"
                        : "outline"
                    }
                    onClick={() => setMode('register')}
                    className="flex-1 transition-all duration-300 hover:-translate-y-0.5"
                    style={
                      mode === 'register'
                        ? {
                            background: isDarkMode
                              ? "linear-gradient(135deg, #0c8f4a 0%, #067232 100%)"
                              : "#007A24",
                            color: "#ffffff",
                            border: "none",
                            height: "44px",
                            borderRadius: "22px",
                            fontSize: "14px",
                            fontWeight: 500,
                            boxShadow: isDarkMode
                              ? "0 0 20px rgba(12, 143, 74, 0.4), 0 4px 12px rgba(0, 0, 0, 0.3)"
                              : "0 2px 8px rgba(0, 122, 36, 0.2)",
                          }
                        : {
                            backgroundColor: "transparent",
                            color: isDarkMode
                              ? "#B9EFB9"
                              : "#006400",
                            border: isDarkMode
                              ? "1px solid rgba(20, 184, 166, 0.2)"
                              : "1px solid #8FBF91",
                            height: "44px",
                            borderRadius: "22px",
                            fontSize: "14px",
                            fontWeight: 500,
                          }
                    }
                  >
                    Register
                  </Button>
                </div>
              )}

            {/* Login Form */}
            {mode === 'login' && (
              <div className="space-y-3">
                <form
                  onSubmit={handleLogin}
                  className="space-y-3"
                >
                  <div>
                    <label
                      className="block mb-2"
                      style={{
                        fontSize: "13px",
                        fontWeight: 500,
                        color: isDarkMode
                          ? "#B9EFB9"
                          : "#006400",
                      }}
                    >
                      CvSU Email Address
                    </label>
                    <div className="relative">
                      <Mail
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4"
                        style={{
                          color: isDarkMode
                            ? "rgba(255, 255, 255, 0.3)"
                            : "#8FBF91",
                        }}
                      />
                      <Input
                        type="email"
                        placeholder="your.name@cvsu.edu.ph"
                        value={loginForm.email}
                        onChange={(e) => {
                          setLoginForm((prev) => ({
                            ...prev,
                            email: e.target.value,
                          }));
                        }}
                        className="pl-10 pr-3.5 transition-all duration-300"
                        style={{
                          backgroundColor: isDarkMode
                            ? "rgba(255, 255, 255, 0.06)"
                            : "#ffffff",
                          border: isDarkMode
                            ? "1px solid rgba(20, 184, 166, 0.2)"
                            : "1px solid #8FBF91",
                          borderRadius: "12px",
                          color: isDarkMode
                            ? "#D8F6D8"
                            : "#006400",
                          fontSize: "14px",
                          height: "46px",
                          boxShadow: isDarkMode
                            ? "inset 0 2px 4px rgba(0, 0, 0, 0.3)"
                            : "inset 0 1px 2px rgba(0, 0, 0, 0.05)",
                        }}
                        onFocus={(e) => {
                          if (isDarkMode) {
                            e.target.style.boxShadow = "inset 0 2px 4px rgba(0, 0, 0, 0.3), 0 0 0 3px rgba(20, 184, 166, 0.15), 0 0 20px rgba(20, 184, 166, 0.2)";
                            e.target.style.borderColor = "rgba(20, 184, 166, 0.4)";
                          }
                        }}
                        onBlur={(e) => {
                          if (isDarkMode) {
                            e.target.style.boxShadow = "inset 0 2px 4px rgba(0, 0, 0, 0.3)";
                            e.target.style.borderColor = "rgba(20, 184, 166, 0.2)";
                          }
                        }}
                      />
                    </div>
                    {errors.email && (
                      <div className="flex items-center space-x-1 mt-1.5 text-sm text-red-600">
                        <AlertCircle className="h-3.5 w-3.5" />
                        <span>{errors.email}</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      className="block mb-2"
                      style={{
                        fontSize: "13px",
                        fontWeight: 500,
                        color: isDarkMode
                          ? "#B9EFB9"
                          : "#006400",
                      }}
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4"
                        style={{
                          color: isDarkMode
                            ? "rgba(255, 255, 255, 0.3)"
                            : "#8FBF91",
                        }}
                      />
                      <Input
                        type={
                          showPassword ? "text" : "password"
                        }
                        placeholder="Enter your password"
                        value={loginForm.password}
                        onChange={(e) => {
                          setLoginForm((prev) => ({
                            ...prev,
                            password: e.target.value,
                          }));
                        }}
                        className="pl-10 pr-10 transition-all duration-300"
                        style={{
                          backgroundColor: isDarkMode
                            ? "rgba(255, 255, 255, 0.06)"
                            : "#ffffff",
                          border: isDarkMode
                            ? "1px solid rgba(20, 184, 166, 0.2)"
                            : "1px solid #8FBF91",
                          borderRadius: "12px",
                          color: isDarkMode
                            ? "#D8F6D8"
                            : "#006400",
                          fontSize: "14px",
                          height: "46px",
                          boxShadow: isDarkMode
                            ? "inset 0 2px 4px rgba(0, 0, 0, 0.3)"
                            : "inset 0 1px 2px rgba(0, 0, 0, 0.05)",
                        }}
                        onFocus={(e) => {
                          if (isDarkMode) {
                            e.target.style.boxShadow = "inset 0 2px 4px rgba(0, 0, 0, 0.3), 0 0 0 3px rgba(20, 184, 166, 0.15), 0 0 20px rgba(20, 184, 166, 0.2)";
                            e.target.style.borderColor = "rgba(20, 184, 166, 0.4)";
                          }
                        }}
                        onBlur={(e) => {
                          if (isDarkMode) {
                            e.target.style.boxShadow = "inset 0 2px 4px rgba(0, 0, 0, 0.3)";
                            e.target.style.borderColor = "rgba(20, 184, 166, 0.2)";
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowPassword(!showPassword)
                        }
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 transition-all duration-300 hover:scale-110"
                        style={{
                          color: isDarkMode
                            ? "rgba(20, 184, 166, 0.6)"
                            : "#8FBF91",
                          filter: isDarkMode && showPassword
                            ? "drop-shadow(0 0 8px rgba(20, 184, 166, 0.5))"
                            : "none",
                        }}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <div className="flex items-center space-x-1 mt-1.5 text-sm text-red-600">
                        <AlertCircle className="h-3.5 w-3.5" />
                        <span>{errors.password}</span>
                      </div>
                    )}
                  </div>

                  {/* Login attempts warning */}
                  {isLoginLocked && (
                    <div className="text-sm text-destructive bg-destructive/10 p-3 rounded border border-destructive/20">
                      <div className="flex items-center space-x-1 mb-2">
                        <AlertCircle className="h-4 w-4" />
                        <span className="font-medium">
                          Account Temporarily Locked
                        </span>
                      </div>
                      <p className="text-xs">
                        Please wait {lockoutTimer} seconds or
                        reset your password to continue.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setErrors({});
                        }}
                        className="text-xs text-primary mt-2 block cursor-pointer"
                      >
                        → Reset Password Now
                      </button>
                    </div>
                  )}

                  {errors.general && !isLoginLocked && (
                    <div className="text-sm text-destructive bg-destructive/10 p-3 rounded">
                      <div className="flex items-center space-x-1 mb-2">
                        <AlertCircle className="h-4 w-4" />
                        <span>{errors.general}</span>
                      </div>
                      {errors.general.includes(
                        "Account not found",
                      ) && (
                        <div className="text-xs text-muted-foreground mt-1">
                          Don't have an account? Click the{" "}
                          <strong>Register</strong> button above
                          to create one.
                        </div>
                      )}
                    </div>
                  )}

                  <Button
                    type="submit"
                    className="w-full mt-1 transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.02]"
                    disabled={isLoading || isLoginLocked}
                    style={{
                      background:
                        isLoading || isLoginLocked
                          ? isDarkMode
                            ? "#0C662A"
                            : "#A7C9A7"
                          : isDarkMode
                            ? "linear-gradient(135deg, #0c8f4a 0%, #067232 100%)"
                            : "#007A24",
                      color: "#ffffff",
                      border: "none",
                      fontSize: "14px",
                      fontWeight: 500,
                      height: "44px",
                      borderRadius: "22px",
                      boxShadow:
                        isLoading || isLoginLocked
                          ? "none"
                          : isDarkMode
                            ? "0 0 25px rgba(12, 143, 74, 0.5), 0 4px 16px rgba(0, 0, 0, 0.3)"
                            : "0 2px 8px rgba(0, 122, 36, 0.2)",
                    }}
                  >
                    {isLoading
                      ? "Signing In..."
                      : isLoginLocked
                        ? `Locked (${lockoutTimer}s)`
                        : "Sign In to IskoMarket"}
                  </Button>

                  <div className="text-center mt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setErrors({});
                      }}
                      className="relative transition-all duration-300 cursor-pointer hover:-translate-y-[1px] group"
                      style={{
                        fontFamily:
                          "Inter, system-ui, -apple-system, sans-serif",
                        fontSize: "14px",
                        fontWeight: 500,
                        color: isDarkMode
                          ? "#B9EFB9"
                          : "#007A24",
                        filter: isDarkMode
                          ? "drop-shadow(0 0 14px rgba(46, 204, 113, 0.08))"
                          : "none",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = isDarkMode
                          ? "#D8F6D8"
                          : "#006400";
                        const underline = e.currentTarget.querySelector('.hover-underline') as HTMLElement;
                        if (underline) {
                          underline.style.width = "100%";
                        }
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = isDarkMode
                          ? "#B9EFB9"
                          : "#007A24";
                        const underline = e.currentTarget.querySelector('.hover-underline') as HTMLElement;
                        if (underline) {
                          underline.style.width = "0%";
                        }
                      }}
                    >
                      Forgot your password?
                      <span 
                        className="hover-underline absolute bottom-0 left-0 h-[2px] bg-current transition-all duration-300"
                        style={{ width: "0%" }}
                      />
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Forgot Password Form */}
            {mode === 'forgot' && (
              <div className="space-y-3">
                <div className="text-center mb-3">
                  <h3 className="text-lg font-medium mb-2">
                    Reset Your Password
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {forgotPasswordStep === 1 &&
                      "Enter your CvSU email address to receive a password reset link"}
                    {forgotPasswordStep === 2 &&
                      "Follow the instructions in the email to reset your password"}
                    {forgotPasswordStep === 3 &&
                      "Create a new password for your account"}
                  </p>
                </div>

                <form
                  onSubmit={handleForgotPassword}
                  className="space-y-3"
                >
                  {forgotPasswordStep === 1 && (
                    <div>
                      <label className="block text-sm mb-2">
                        CvSU Email Address
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          type="email"
                          placeholder="your.name@cvsu.edu.ph"
                          value={forgotPasswordForm.email}
                          onChange={(e) =>
                            setForgotPasswordForm((prev) => ({
                              ...prev,
                              email: e.target.value,
                            }))
                          }
                          className="pl-10"
                        />
                      </div>
                      {errors.email && (
                        <div className="flex items-center space-x-1 mt-1 text-sm text-red-600">
                          <AlertCircle className="h-3 w-3" />
                          <span>{errors.email}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {forgotPasswordStep === 2 && (
                    <div className="bg-muted/50 p-3 rounded text-sm space-y-2">
                      <p className="text-muted-foreground">
                        We've sent a password reset email to:
                      </p>
                      <p className="font-medium">
                        {forgotPasswordForm.email}
                      </p>
                      <p className="text-xs text-muted-foreground pt-1">
                        Please check your inbox and follow the instructions to reset your password.
                      </p>
                    </div>
                  )}

                  {forgotPasswordStep === 3 && (
                    <>
                      <div>
                        <div className="bg-green-50 p-4 rounded">
                          <div className="text-sm">
                            A password reset email has been sent. Please check your inbox and follow the instructions to complete the reset.
                          </div>
                        </div>

                        <div className="mt-2 text-right">
                          <Button
                            onClick={() => {
                              setMode('login');
                              setForgotPasswordStep(1);
                              setForgotPasswordForm({ email: '', code: '', newPassword: '', confirmNewPassword: '' });
                              setSentCode('');
                            }}
                          >
                            Return to Sign In
                          </Button>
                        </div>
                      </div>
                    </>
                  )}
                </form>
              </div>
            )}

            {/* Registration Form */}
            {mode === "register" && (
                <div className="space-y-3">
                  {registrationStep === 1 && (
                    <div
                      className="text-center text-sm text-muted-foreground mb-3"
                      style={{ display: "none" }}
                    >
                      {/* Description removed per user request */}
                    </div>
                  )}
                  {registrationStep === 2 && (
                    <div className="text-center mb-3">
                      <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
                        <Mail className="h-6 w-6 text-primary" />
                      </div>
                      <h3 className="text-lg font-medium mb-2">
                        Verify your email
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        Check your inbox and click the verification link we just sent to activate your account.
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">
                        Verification sent to: <span className="font-medium">{pendingUserData?.email || registerForm.email}</span>
                      </p>
                      <div className="mt-3 flex justify-center">
                        <Button onClick={handleResendVerificationEmail}>Resend verification email</Button>
                      </div>
                    </div>
                  )}
                  {registrationStep === 3 && (
                    <div className="text-center py-8">
                      <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
                        <CheckCircle className="h-10 w-10 text-primary" />
                      </div>
                      <h3 className="text-2xl mb-3">
                        Email Verified!
                      </h3>
                      <p className="text-sm text-muted-foreground mb-6">
                        Your account has been successfully
                        created. You can now proceed to login.
                      </p>
                    </div>
                  )}
                  <form
                    onSubmit={handleRegister}
                    className="space-y-3"
                  >
                    {/* Step 1: Registration Form */}
                    {registrationStep === 1 && (
                      <>
                        {/* Username Field */}
                        <div>
                          <label className="block text-sm mb-2">
                            Username
                          </label>
                          <div className="relative">
                            <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                            <Input
                              placeholder="iskostudent"
                              value={registerForm.username}
                              onChange={(e) => {
                                const value =
                                  e.target.value.slice(0, 10); // Limit to 10 characters
                                setRegisterForm((prev) => ({
                                  ...prev,
                                  username: value,
                                }));
                              }}
                              maxLength={10}
                              className="pl-10 pr-14"
                            />
                            <div className="absolute right-3 top-3 text-xs text-muted-foreground pointer-events-none">
                              {registerForm.username.length}/10
                            </div>
                          </div>
                          {errors.username && (
                            <div className="flex items-center space-x-1 mt-1 text-xs text-red-600">
                              <AlertCircle className="h-3 w-3" />
                              <span>{errors.username}</span>
                            </div>
                          )}
                        </div>

                        {/* Email */}
                        <div>
                          <label className="block text-sm mb-2">
                            CvSU Email Address
                          </label>
                          <div className="relative">
                            <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                            <Input
                              type="email"
                              placeholder="your.name@cvsu.edu.ph"
                              value={registerForm.email}
                              onChange={(e) =>
                                setRegisterForm((prev) => ({
                                  ...prev,
                                  email: e.target.value,
                                }))
                              }
                              className="pl-10"
                            />
                          </div>
                          {/* Show contextual helper when admin email registration is allowed via env */}
                          { (isAdminEmail(registerForm.email) && import.meta.env.VITE_ALLOW_ADMIN_REGISTER === 'true') && (
                            <div className="mt-1 text-sm text-amber-600">
                              Note: Admin email allowed for registration (test mode).
                            </div>
                          )}
                          {errors.email && (
                            <div className="flex items-center space-x-1 mt-1 text-sm text-red-600">
                              <AlertCircle className="h-3 w-3" />
                              <span>{errors.email}</span>
                            </div>
                          )}
                        </div>

                        {/* Password */}
                        <div>
                          <label className="block text-sm mb-2">
                            Password
                          </label>
                          <div className="relative">
                            <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                            <Input
                              type={
                                showPassword
                                  ? "text"
                                  : "password"
                              }
                              placeholder="Create a strong password"
                              value={registerForm.password}
                              onChange={(e) =>
                                setRegisterForm((prev) => ({
                                  ...prev,
                                  password: e.target.value,
                                }))
                              }
                              className="pl-10 pr-10"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setShowPassword(!showPassword)
                              }
                              className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                            >
                              {showPassword ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                          {errors.password && (
                            <div className="flex items-center space-x-1 mt-1 text-sm text-red-600">
                              <AlertCircle className="h-3 w-3" />
                              <span>{errors.password}</span>
                            </div>
                          )}
                        </div>

                        {/* Confirm Password */}
                        <div>
                          <label className="block text-sm mb-2">
                            Confirm Password
                          </label>
                          <div className="relative">
                            <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                            <Input
                              type={
                                showConfirmPassword
                                  ? "text"
                                  : "password"
                              }
                              placeholder="Confirm your password"
                              value={
                                registerForm.confirmPassword
                              }
                              onChange={(e) =>
                                setRegisterForm((prev) => ({
                                  ...prev,
                                  confirmPassword:
                                    e.target.value,
                                }))
                              }
                              className="pl-10 pr-10"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setShowConfirmPassword(
                                  !showConfirmPassword,
                                )
                              }
                              className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                            >
                              {showConfirmPassword ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                          {errors.confirmPassword && (
                            <div className="flex items-center space-x-1 mt-1 text-sm text-red-600">
                              <AlertCircle className="h-3 w-3" />
                              <span>
                                {errors.confirmPassword}
                              </span>
                            </div>
                          )}
                        </div>
                      </>
                    )}

                    {/* Step 2: Email verification instructions */}
                    {registrationStep === 2 && (
                      <>
                        <div className="text-center">
                          {errors.general && (
                            <div className="flex items-center justify-center mb-2 text-sm text-destructive bg-destructive/10 p-2 rounded">
                              <AlertCircle className="h-4 w-4" />
                              <span className="ml-2">{errors.general}</span>
                            </div>
                          )}
                          <div className="mb-3">
                            <Button
                              type="button"
                              onClick={async () => {
                                // Trigger the verification check and finalize registration programmatically
                                await handleRegister({ preventDefault: () => {} } as unknown as React.FormEvent);
                              }}
                              className="w-full"
                              disabled={isLoading}
                              style={{ height: 44, borderRadius: 22 }}
                            >
                              {isLoading ? 'Verifying...' : 'I Verified'}
                            </Button>
                          </div>

                          <button
                            type="button"
                            onClick={handleResendVerificationEmail}
                            disabled={isLoading || resendCooldown > 0}
                            className="text-sm text-primary hover:text-accent-foreground disabled:text-muted-foreground disabled:no-underline"
                          >
                            {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : <span>Didn't receive the email? <span className="underline">Resend</span></span>}
                          </button>
                        </div>
                      </>
                    )}

                    {errors.general && (
                      <div className="flex items-center space-x-1 text-sm text-destructive bg-destructive/10 p-3 rounded">
                        <AlertCircle className="h-4 w-4" />
                        <span>{errors.general}</span>
                      </div>
                    )}
                    {lastAuthError && (
                      <details className="mt-2 text-xs text-muted-foreground">
                        <summary className="cursor-pointer">Show error details</summary>
                        <pre className="whitespace-pre-wrap text-xs mt-1 p-2 bg-muted/10 rounded">{lastAuthError}</pre>
                      </details>
                    )}

                    {/* Submit Button - Changes based on step */}
                    {registrationStep === 1 && (
                      <Button
                        type="submit"
                        className="w-full mt-1 transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.02]"
                        disabled={isLoading}
                        style={{
                          background: isLoading
                            ? isDarkMode
                              ? "#0C662A"
                              : "#A7C9A7"
                            : isDarkMode
                              ? "linear-gradient(135deg, #0c8f4a 0%, #067232 100%)"
                              : "#007A24",
                          color: "#ffffff",
                          border: "none",
                          fontSize: "14px",
                          fontWeight: 500,
                          height: "44px",
                          borderRadius: "22px",
                          boxShadow: isLoading
                            ? "none"
                            : isDarkMode
                              ? "0 0 25px rgba(12, 143, 74, 0.5), 0 4px 16px rgba(0, 0, 0, 0.3)"
                              : "0 2px 8px rgba(0, 122, 36, 0.2)",
                        }}
                      >
                        {isLoading
                          ? "Processing..."
                          : "Register"}
                      </Button>
                    )}



                    {registrationStep === 2 && (
                      <div className="flex space-x-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setRegistrationStep(1);
                            setRegisterForm((prev) => ({
                              ...prev,
                            }));
                            setErrors({});
                            setPendingUserData(null);
                          }}
                          className="flex-1"
                          disabled={isLoading}
                          style={{
                            height: "44px",
                            borderRadius: "22px",
                            fontSize: "14px",
                            fontWeight: 500,
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          onClick={handleProceedToLogin}
                          className="flex-1"
                          disabled={isLoading}
                          style={{
                            backgroundColor: isLoading
                              ? isDarkMode
                                ? "#0C662A"
                                : "#A7C9A7"
                              : isDarkMode
                                ? "#0E7A33"
                                : "#007A24",
                            color: "#ffffff",
                            border: "none",
                            fontSize: "14px",
                            fontWeight: 500,
                            height: "44px",
                            borderRadius: "22px",
                          }}
                        >
                          Proceed to Login
                        </Button>
                      </div>
                    )}

                    {registrationStep === 3 && (
                      <div className="space-y-4">
                        <Button
                          type="button"
                          onClick={handleProceedToLogin}
                          className="w-full"
                          style={{
                            backgroundColor: isDarkMode
                              ? "#0E7A33"
                              : "#007A24",
                            color: "#ffffff",
                            border: "none",
                            fontSize: "14px",
                            fontWeight: 500,
                            height: "44px",
                            borderRadius: "22px",
                          }}
                        >
                          Proceed to Login
                        </Button>
                      </div>
                    )}
                  </form>
                </div>
              )}
          </CardContent>
        </Card>

        {/* Password Reset Success Modal */}
        <Dialog
          open={showPasswordResetSuccess}
          onOpenChange={setShowPasswordResetSuccess}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="h-8 w-8 text-primary" />
              </div>
              <DialogTitle className="text-center text-xl">
                Password Updated Successfully
              </DialogTitle>
              <DialogDescription className="text-center pt-2">
                Your password has been successfully updated. You
                will be redirected to the login page in a
                moment.
              </DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>
        </div>
      </div>
    </div>
  );
}