import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MOTION_EASE, SPRING_SNAPPY } from './MotionGraphics';

export function Navbar() {
  const { profile, isAdmin } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (path: string) => location.pathname === path;

  const navLinks: Array<{
    to: string;
    label: string;
    tone: 'red' | 'gold' | 'emerald';
  }> = [
    { to: '/', label: 'Home', tone: 'red' },
    { to: '/products', label: 'Products', tone: 'gold' },
    { to: '/pricing', label: 'Prices', tone: 'gold' },
    { to: '/service', label: 'Service', tone: 'gold' },
    { to: '/live-translate', label: 'Live Translate', tone: 'emerald' },
    { to: '/ai-assistant', label: 'AI Assistant', tone: 'emerald' },
  ];

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#065F46]/95 backdrop-blur-xl border-b border-[#10B981]/40">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Zone 1: Brand */}
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] rounded"
        >
          <motion.img
            whileHover={{ scale: 1.06, rotate: -2 }}
            transition={SPRING_SNAPPY}
            src="/assets/aistudio/WhatsApp_Image_2026-11-15_at_10.39.46_PM_5a72f042.jpeg"
            alt="GrowBizAI logo"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-md object-cover border border-[#FBBF24]/60 shrink-0"
          />
          <span className="bg-gradient-to-r from-[#FDE68A] via-[#FBBF24] to-[#F59E0B] bg-clip-text text-transparent">
            GrowBizAI
          </span>
        </Link>

        {/* Zone 2: Primary Desktop Navigation */}
        <nav
          className="hidden md:flex items-center gap-5 lg:gap-7"
          aria-label="Main navigation"
        >
          {navLinks.map((item) => {
            const active = isActive(item.to);
            const underlineColor =
              item.tone === 'red' ? 'bg-[#FF4D4D]' : 'bg-[#FBBF24]';
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] rounded-sm ${
                  item.tone === 'red'
                    ? 'text-[#FF4D4D] hover:text-[#FF7A7A]'
                    : item.tone === 'gold'
                      ? active
                        ? 'text-[#FBBF24]'
                        : 'text-[#FBBF24] hover:text-[#FDE68A]'
                      : active
                        ? 'text-[#FBBF24]'
                        : 'text-emerald-50 hover:text-[#FBBF24]'
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <motion.span
                    layoutId="navbar-active-indicator"
                    transition={SPRING_SNAPPY}
                    aria-hidden="true"
                    className={`absolute left-0 right-0 -bottom-[1px] h-[2px] rounded-full ${underlineColor}`}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Auth / Trial CTAs + Mobile Drawer Trigger */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {profile ? (
            <>
              <Link
                to="/dashboard"
                className="hidden md:inline-flex items-center px-3.5 py-2 text-xs font-semibold rounded-lg border border-emerald-200/30 text-emerald-50 hover:text-[#FBBF24] hover:border-[#FBBF24]/60 whitespace-nowrap shrink-0 transition-colors"
              >
                Dashboard
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="hidden md:inline-flex items-center px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#FBBF24]/15 border border-[#FBBF24]/45 text-[#FBBF24] hover:bg-[#FBBF24]/25 whitespace-nowrap shrink-0 transition-colors"
                >
                  Super Admin
                </Link>
              )}
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden md:inline-flex items-center px-3 py-2 text-xs font-semibold text-emerald-50 hover:text-[#FBBF24] whitespace-nowrap shrink-0 transition-colors"
              >
                Sign In
              </Link>
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }} transition={{ duration: 0.14 }}>
                <Link
                  to="/pricing"
                  className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap shrink-0"
                >
                  <span>Start Free Trial</span>
                  <ArrowRight className="w-3.5 h-3.5 hidden sm:inline shrink-0" />
                </Link>
              </motion.div>
            </>
          )}

          {profile && (
            <Link
              to="/dashboard"
              className="md:hidden inline-flex items-center px-3 py-2 min-h-[40px] text-xs font-semibold btn-gold-glow rounded-lg whitespace-nowrap shrink-0"
            >
              Portal
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-emerald-200/35 text-emerald-50 hover:text-[#FBBF24] hover:border-[#FBBF24]/60 transition-colors shrink-0"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: MOTION_EASE }}
            className="md:hidden bg-[#065F46]/98 backdrop-blur-xl border-b border-[#10B981]/35 px-4 py-4 space-y-1 shadow-xl"
          >
            {navLinks.map((item, idx) => (
              <motion.div
                key={item.to}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.18, delay: idx * 0.03, ease: MOTION_EASE }}
              >
                <Link
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center min-h-[44px] px-3 rounded-lg text-sm font-semibold transition-colors ${
                    isActive(item.to) ? 'bg-white/10' : 'hover:bg-white/5'
                  } ${
                    item.tone === 'red'
                      ? 'text-[#FF4D4D]'
                      : item.tone === 'gold'
                        ? 'text-[#FBBF24]'
                        : isActive(item.to)
                          ? 'text-[#FBBF24]'
                          : 'text-emerald-50'
                  }`}
                >
                  {item.label}
                </Link>
              </motion.div>
            ))}

            <div className="pt-3 mt-2 border-t border-[#10B981]/30 space-y-2">
              {profile ? (
                <>
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center min-h-[44px] px-3 rounded-lg text-sm font-semibold text-emerald-50 hover:text-[#FBBF24] hover:bg-white/5 transition-colors"
                  >
                    Client Dashboard
                  </Link>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center min-h-[44px] px-3 rounded-lg text-sm font-semibold text-[#FBBF24] hover:bg-white/5 transition-colors"
                    >
                      Super Admin Console
                    </Link>
                  )}
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-center min-h-[44px] px-3 rounded-lg border border-emerald-200/35 text-sm font-semibold text-emerald-50 hover:text-[#FBBF24] transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/pricing"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-lg btn-gold-glow text-sm font-semibold"
                  >
                    Start Free Trial
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

