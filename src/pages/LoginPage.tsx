import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const {
    profile,
    authReady,
    isAdmin,
    isMockAuth,
    authError,
    signInWithGoogle,
    mockSignIn,
    clearAuthError,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [signingIn, setSigningIn] = useState(false);

  const requestedFrom = (location.state as { from?: string } | null)?.from;
  const redirectTarget =
    requestedFrom && (requestedFrom !== '/admin' || isAdmin)
      ? requestedFrom
      : isAdmin
        ? '/admin'
        : '/dashboard';

  useEffect(() => {
    if (authReady && profile) {
      navigate(redirectTarget, { replace: true });
    }
  }, [authReady, profile, navigate, redirectTarget]);

  const handleGoogleLogin = async () => {
    clearAuthError();
    setSigningIn(true);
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
      setSigningIn(false);
    }
  };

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
          <p className="text-xs font-medium text-cyan-300 mb-2">Client Portal &amp; Studio Access</p>
          <h1 className="font-display text-2xl font-bold text-white tracking-tight">
            Sign in to <span className="text-metallic">GrowBizAI</span>
          </h1>
          <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
            Access your active SaaS subscriptions, renewal schedules, and direct application launch
            links.
          </p>
        </div>

        <div className="p-4 rounded-lg bg-[#051028]/75 border border-slate-800/80 mb-6 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            Protected by Google Firebase Authentication. Your account automatically creates a Client
            Portal workspace on first sign-in.
          </p>
        </div>

        {authError && (
          <div className="mb-5 p-3 rounded-lg bg-rose-950/30 border border-rose-900/60 text-xs text-rose-300">
            {authError}
          </div>
        )}

        {!isMockAuth ? (
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleGoogleLogin()}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold btn-primary-glow disabled:opacity-50 rounded-lg"
          >
            {signingIn ? 'Authenticating...' : 'Continue with Google'}
          </button>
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
