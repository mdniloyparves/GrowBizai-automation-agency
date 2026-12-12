import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { profile, isAdmin } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (path: string) => location.pathname === path;

  const navLinks: Array<{
    to: string;
    label: string;
    alwaysVisible: boolean;
    tone: 'red' | 'gold' | 'emerald';
  }> = [
    { to: '/products', label: 'Products', alwaysVisible: true, tone: 'gold' },
    { to: '/', label: 'Home', alwaysVisible: true, tone: 'red' },
    { to: '/pricing', label: 'Prices', alwaysVisible: true, tone: 'gold' },
    { to: '/service', label: 'Service', alwaysVisible: true, tone: 'gold' },
    { to: '/live-translate', label: 'Live Translate', alwaysVisible: false, tone: 'emerald' },
    { to: '/ai-assistant', label: 'AI Assistant', alwaysVisible: false, tone: 'emerald' },
  ];

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#065F46]/95 backdrop-blur-xl border-b border-[#10B981]/40">
      <div className="max-w-7xl mx-auto h-full px-2.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Brand logo + inline primary navigation links beside GrowBizAI */}
        <div className="flex items-center gap-2 sm:gap-6 md:gap-7 min-w-0 flex-1">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 sm:gap-2.5 font-display text-sm sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] rounded"
          >
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-11-15_at_10.39.46_PM_5a72f042.jpeg"
              alt="GrowBizAI logo"
              className="w-6 h-6 sm:w-8 sm:h-8 rounded-md object-cover border border-[#FBBF24]/60 shrink-0"
            />
            <span className="bg-gradient-to-r from-[#FDE68A] via-[#FBBF24] to-[#F59E0B] bg-clip-text text-transparent">
              GrowBizAI
            </span>
          </Link>

          <nav
            className="flex items-center gap-2 sm:gap-5 lg:gap-6 min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            aria-label="Main navigation"
          >
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`${
                  item.alwaysVisible ? 'inline-flex' : 'hidden md:inline-flex'
                } text-[11px] sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 py-1 border-b focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] rounded-sm ${
                  item.tone === 'red'
                    ? isActive(item.to)
                      ? 'text-[#FF4D4D] border-[#FF4D4D]'
                      : 'text-[#FF4D4D] border-transparent hover:text-[#FF7A7A] hover:border-[#FF4D4D]/70'
                    : item.tone === 'gold'
                      ? isActive(item.to)
                        ? 'text-[#FBBF24] border-[#FBBF24]'
                        : 'text-[#FBBF24] border-transparent hover:text-[#FDE68A] hover:border-[#FBBF24]/70'
                      : isActive(item.to)
                        ? 'text-[#FBBF24] border-[#FBBF24]'
                        : 'text-emerald-50 border-transparent hover:text-[#FBBF24] hover:border-[#FBBF24]/60'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Right: Authenticated portal shortcuts & mobile menu toggle */}
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          {profile && (
            <Link
              to="/dashboard"
              className="hidden md:inline-flex text-xs font-medium text-emerald-50 hover:text-[#FBBF24] whitespace-nowrap shrink-0 transition-colors"
            >
              Dashboard
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/admin"
              className="hidden md:inline-flex text-xs font-medium text-[#FBBF24] hover:text-amber-200 whitespace-nowrap shrink-0 transition-colors"
            >
              Super Admin
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-emerald-200/35 text-emerald-50 hover:text-[#FBBF24] hover:border-[#FBBF24]/60 transition-colors shrink-0"
          >
            {mobileOpen ? <X className="w-4 h-4 sm:w-5 sm:h-5" /> : <Menu className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#065F46]/98 backdrop-blur-xl border-b border-[#10B981]/35 px-6 py-4 space-y-2">
          {navLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`block py-2.5 text-sm font-semibold transition-colors ${
                item.tone === 'red'
                  ? 'text-[#FF4D4D] hover:text-[#FF7A7A]'
                  : item.tone === 'gold'
                    ? 'text-[#FBBF24] hover:text-[#FDE68A]'
                    : isActive(item.to)
                      ? 'text-[#FBBF24]'
                      : 'text-emerald-50 hover:text-[#FBBF24]'
              }`}
            >
              {item.label}
            </Link>
          ))}
          {profile && (
            <Link
              to="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-emerald-50 hover:text-[#FBBF24] transition-colors"
            >
              Dashboard
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-[#FBBF24] hover:text-amber-200 transition-colors"
            >
              Super Admin
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
