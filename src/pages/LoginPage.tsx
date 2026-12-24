import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

type AuthMode = 'SIGN_IN' | 'SIGN_UP';

export function LoginPage() {
  const {
    user,
    profile,
    authReady,
    emailVerified,
    isAdmin,
    isMockAuth,
    authError,
    signInWithGoogle,
    signUpWithEmail,
    signInWithEmail,
    resendVerificationEmail,
    reloadUserVerification,
    mockSignIn,
    signOut,
    clearAuthError,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState<AuthMode>('SIGN_IN');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSigningIn, setGoogleSigningIn] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [checkingVerify, setCheckingVerify] = useState(false);

  const requestedFrom = (location.state as { from?: string } | null)?.from;
  const redirectTarget =
    requestedFrom && (requestedFrom !== '/admin' || isAdmin)
      ? requestedFrom
      : isAdmin
        ? '/admin'
        : '/dashboard';

  useEffect(() => {
    if (authReady && profile && emailVerified) {
      navigate(redirectTarget, { replace: true });
    }
  }, [authReady, profile, emailVerified, navigate, redirectTarget]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setLocalError(null);
    setVerifyNotice(null);
    clearAuthError();
  };

  const handleGoogleLogin = async () => {
    clearAuthError();
    setLocalError(null);
    setVerifyNotice(null);
    setGoogleSigningIn(true);
    try {
      const signedProfile = await signInWithGoogle();
      if (signedProfile) {
        const dest =
          requestedFrom && (requestedFrom !== '/admin' || signedProfile.role === 'ADMIN')
            ? requestedFrom
            : signedProfile.role === 'ADMIN'
              ? '/admin'
              : '/dashboard';
        navigate(dest, { replace: true });
      }
    } finally {
      setGoogleSigningIn(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setLocalError(null);
    setVerifyNotice(null);

    if (mode === 'SIGN_UP') {
      if (fullName.trim().length < 2) {
        setLocalError('Please enter your full name.');
        return;
      }
      if (password.length < 6) {
        setLocalError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }

      setSubmitting(true);
      try {
        const result = await signUpWithEmail({
          name: fullName,
          email,
          password,
        });
        if (result.ok) {
          setPassword('');
          setConfirmPassword('');
          setVerifyNotice(
            result.verificationSent
              ? `Verification email sent to ${result.email}. Please check your Inbox and Spam/Junk folder, click the link, then click "I've Verified My Email" below.`
              : `Your account was created for ${result.email}. Click "Resend Verification Email" below to receive your verification link.`,
          );
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const signedProfile = await signInWithEmail(email, password);
      if (signedProfile && !isMockAuth) {
        setVerifyNotice(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setResending(true);
    setLocalError(null);
    try {
      const res = await resendVerificationEmail();
      if (res.ok) {
        setVerifyNotice(res.message);
      } else {
        setLocalError(res.message);
      }
    } finally {
      setResending(false);
    }
  };

  const handleCheckVerification = async () => {
    setCheckingVerify(true);
    setLocalError(null);
    try {
      const verified = await reloadUserVerification();
      if (verified) {
        navigate(redirectTarget, { replace: true });
      } else {
        setLocalError(
          'Your email is not verified yet. Open the link from Firebase in your Inbox or Spam folder, then try again.',
        );
      }
    } finally {
      setCheckingVerify(false);
    }
  };

  const awaitingEmailVerification = Boolean(authReady && user && profile && !emailVerified);
  const displayedError = localError || authError;

  return (
    <div className="relative overflow-hidden min-h-[75vh] flex items-center justify-center px-6 py-16">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute top-1/4 left-1/3 w-[440px] h-[440px] rounded-full bg-[#4F46E5]/[0.12] blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/3 w-[360px] h-[360px] rounded-full bg-[#7C3AED]/[0.12] blur-[120px]" />
      </div>

      <div className="w-full max-w-md glass-card rounded-xl p-8">
        <div className="mb-6">
          <img
            src="/assets/aistudio/WhatsApp_Image_2026-11-15_at_10.39.46_PM_5a72f042.jpeg"
            alt="GrowBizAI logo"
            className="w-12 h-12 rounded-lg object-cover border border-slate-700/70 mb-4"
          />
          <p className="text-xs font-medium text-cyan-300 mb-2">
            Client Portal &amp; Studio Access
          </p>
          <h1 className="font-display text-2xl font-bold text-white tracking-tight">
            {awaitingEmailVerification ? (
              <>
                Verify your <span className="text-metallic">Email</span>
              </>
            ) : mode === 'SIGN_UP' ? (
              <>
                Create your <span className="text-metallic">GrowBizAI</span> account
              </>
            ) : (
              <>
                Sign in to <span className="text-metallic">GrowBizAI</span>
              </>
            )}
          </h1>
          <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
            {awaitingEmailVerification
              ? 'We sent a verification link so you can confirm your address and unlock your workspace.'
              : 'Access your active SaaS subscriptions, renewal schedules, and direct application launch links.'}
          </p>
        </div>

        {displayedError && (
          <div className="mb-5 p-3 rounded-lg bg-rose-950/30 border border-rose-900/60 text-xs text-rose-300">
            {displayedError}
          </div>
        )}

        {awaitingEmailVerification ? (
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-[#051028]/75 border border-cyan-500/35 space-y-2">
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs leading-relaxed">
                  <p className="text-white font-medium">
                    Verification link sent to <span className="font-mono">{user?.email}</span>
                  </p>
                  <p className="text-[#94A3B8]">
                    {verifyNotice ||
                      'Check your Inbox and Spam/Junk folder, click the verification link, then confirm below.'}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={checkingVerify}
              onClick={() => void handleCheckVerification()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold btn-primary-glow disabled:opacity-50 rounded-lg"
            >
              <CheckCircle2 className="w-4 h-4" />
              {checkingVerify ? 'Checking Status...' : "I've Verified My Email"}
            </button>

            <button
              type="button"
              disabled={resending}
              onClick={() => void handleResendVerification()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium btn-secondary-glass disabled:opacity-50 rounded-lg"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
              {resending ? 'Resending Email...' : 'Resend Verification Email'}
            </button>

            <button
              type="button"
              onClick={() => void signOut()}
              className="w-full text-xs text-[#94A3B8] hover:text-white py-1.5 transition-colors"
            >
              Sign out / Use a different email
            </button>
          </div>
        ) : !isMockAuth ? (
          <div className="space-y-5">
            {/* Segmented Auth Mode Switch */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#051028]/80 border border-slate-800/80">
              <button
                type="button"
                onClick={() => switchMode('SIGN_IN')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'SIGN_IN'
                    ? 'btn-primary-glow'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('SIGN_UP')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'SIGN_UP'
                    ? 'btn-primary-glow'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3.5">
              {mode === 'SIGN_UP' && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'SIGN_UP' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'SIGN_UP' ? 'Minimum 6 characters' : 'Enter your password'}
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm input-obsidian rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'SIGN_UP' && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full px-3.5 py-2.5 text-sm input-obsidian rounded-lg"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || googleSigningIn}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold btn-primary-glow disabled:opacity-50 rounded-lg"
              >
                {submitting
                  ? mode === 'SIGN_UP'
                    ? 'Creating Account & Sending Verification...'
                    : 'Signing In...'
                  : mode === 'SIGN_UP'
                    ? 'Create Account & Verify Email'
                    : 'Sign In with Email'}
              </button>
            </form>

            <div className="flex items-center gap-3 text-[11px] text-[#94A3B8]">
              <span className="h-px flex-1 bg-slate-800/80" />
              <span>or</span>
              <span className="h-px flex-1 bg-slate-800/80" />
            </div>

            <button
              type="button"
              disabled={googleSigningIn || submitting}
              onClick={() => void handleGoogleLogin()}
              className="w-full flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-medium btn-secondary-glass disabled:opacity-50 rounded-lg"
            >
              {googleSigningIn ? 'Authenticating...' : 'Continue with Google'}
            </button>

            <div className="p-3.5 rounded-lg bg-[#051028]/75 border border-slate-800/80 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                Protected by Firebase Authentication. New email sign-ups immediately receive a
                verification link—check Inbox and Spam/Junk folders.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded-lg p-3">
              Firebase keys are not set in this environment. Running in local fallback mode.
            </p>
            <button
              type="button"
              onClick={() => void mockSignIn('CLIENT')}
              className="w-full px-4 py-2.5 text-sm font-semibold btn-primary-glow rounded-lg"
            >
              Sign In as Demo Client
            </button>
            <button
              type="button"
              onClick={() => void mockSignIn('ADMIN')}
              className="w-full px-4 py-2.5 text-sm font-medium btn-secondary-glass rounded-lg"
            >
              Sign In as Demo Super Admin
            </button>
          </div>
        )}

        <div className="mt-6 pt-5 border-t border-slate-800/70 flex items-center justify-between text-xs text-[#94A3B8]">
          <Link to="/privacy-policy" className="hover:text-cyan-300 transition-colors">
            Privacy Policy
          </Link>
          <Link to="/terms-and-conditions" className="hover:text-cyan-300 transition-colors">
            Terms &amp; Conditions
          </Link>
        </div>
      </div>
    </div>
  );
}
