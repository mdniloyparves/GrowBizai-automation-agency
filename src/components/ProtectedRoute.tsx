import type { ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
  children: ReactNode;
  requireAdmin?: boolean;
}

export function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
  const { profile, authReady, isAdmin, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (!authReady) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-6">
        <div className="w-full max-w-md space-y-3">
          <div className="h-5 w-40 bg-white/5 rounded animate-pulse" />
          <div className="h-24 w-full glass-card rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && !isAdmin) {
    const handleSwitchAccount = async () => {
      await signOut();
      navigate('/login', { state: { from: location.pathname }, replace: true });
    };

    return (
      <div className="max-w-2xl mx-auto px-6 py-24 text-center">
        <div className="glass-card rounded-xl p-8">
          <h1 className="font-display text-2xl font-bold text-white">Administrator Access Required</h1>
          <p className="mt-3 text-sm text-[#94A3B8] leading-relaxed">
            Your signed-in account ({profile.email}) carries the Client role. Super Admin permissions
            are required to manage products, pricing plans, subscriptions, and agency leads.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void handleSwitchAccount()}
              className="px-4 py-2 text-xs font-semibold btn-primary-glow rounded-lg"
            >
              Switch Google Account
            </button>
            <Link
              to="/dashboard"
              className="px-4 py-2 text-xs font-medium btn-secondary-glass rounded-lg"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
