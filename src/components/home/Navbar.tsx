import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PiclayaLogo } from '../PiclayaLogo';
import {
  getPublicPricingNavLabel,
  resolveShowPublicPricing,
} from '../../config/publicSiteFlags';

export function Navbar() {
  const navigate = useNavigate();
  const { currentUser, userProfile, isSuperAdmin, authReady, publicSiteInfo, signOutAccount } =
    useApp();

  const showPublicPricing = resolveShowPublicPricing(publicSiteInfo.earlyAccessEnabled);
  const navLinks = [
    { label: 'How it works', href: '#how-it-works' },
    { label: 'Gallery preview', href: '#gallery-styles' },
    { label: 'Features', href: '#features' },
    { label: getPublicPricingNavLabel(showPublicPricing), href: '#pricing' },
    { label: 'FAQ', href: '#faq' },
  ];

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen && !accountMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen, accountMenuOpen]);

  const handleSignOut = async () => {
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    await signOutAccount();
    navigate('/');
  };

  return (
    <header className="fixed top-0 inset-x-0 z-40 pointer-events-none">
      <div
        className={`mx-auto transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          scrolled
            ? 'max-w-[1140px] px-3 sm:px-5 pt-3'
            : 'max-w-[1320px] px-5 sm:px-8 pt-0'
        }`}
      >
        <div
          data-testid="navbar-shell"
          data-scrolled={scrolled ? 'true' : 'false'}
          className={`pointer-events-auto flex items-center justify-between gap-6 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            scrolled
              ? 'h-[60px] px-4 sm:px-5 rounded-2xl bg-white/86 backdrop-blur-md border border-[#E7E5EF] shadow-[0_8px_30px_rgba(17,17,20,0.06)]'
              : 'h-[76px] px-0 rounded-none bg-transparent border border-transparent shadow-none'
          }`}
        >
          {/* Left: Piclaya Brand Logo */}
          <Link
            to="/"
            aria-label="Piclaya home"
            className="inline-flex items-center hover:opacity-90 transition-opacity shrink-0"
          >
            <PiclayaLogo variant="full" tone="light" size={scrolled ? 'sm' : 'md'} />
          </Link>

          {/* Center: Minimal SaaS Navigation Links */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-7 xl:gap-8 text-[14.5px] font-medium text-[#53535F]"
          >
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="hover:text-[#111114] transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right: Desktop Auth Actions */}
          <div className="hidden lg:flex items-center gap-5 shrink-0">
            {!authReady ? (
              <div className="w-36 h-10 rounded-[10px] bg-[#E7E5EF]/60 animate-pulse" />
            ) : currentUser ? (
              <>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 h-10 px-4 text-[13.5px] font-semibold bg-[#111114] text-white rounded-[10px] hover:bg-[#26262D] transition-colors duration-150 whitespace-nowrap shrink-0"
                >
                  <span>Dashboard</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((o) => !o)}
                    aria-expanded={accountMenuOpen}
                    aria-haspopup="menu"
                    className="inline-flex items-center gap-2 h-10 px-3 rounded-[10px] border border-[#E7E5EF] bg-white text-[13.5px] font-medium text-[#111114] hover:border-[#7020F8]/45 transition-colors duration-150 whitespace-nowrap cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5 text-[#7020F8]" aria-hidden="true" />
                    <span className="max-w-[110px] truncate">
                      {userProfile?.fullName || currentUser.email?.split('@')[0] || 'Account'}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#747480]" aria-hidden="true" />
                  </button>

                  {accountMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setAccountMenuOpen(false)}
                      />
                      <div
                        role="menu"
                        className="absolute right-0 mt-2 w-60 rounded-xl bg-white text-[#111114] border border-[#E7E5EF] shadow-[0_16px_44px_rgba(17,17,20,0.12)] py-1.5 z-50"
                      >
                        <div className="px-4 py-2.5 border-b border-[#E7E5EF]">
                          <p className="text-xs font-semibold text-[#111114] truncate">
                            {userProfile?.fullName || 'Photographer'}
                          </p>
                          <p className="text-[11px] text-[#747480] truncate">{currentUser.email}</p>
                        </div>
                        <Link
                          role="menuitem"
                          to="/dashboard"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-[#111114] hover:bg-[#FAF9FF]"
                        >
                          <LayoutDashboard className="w-3.5 h-3.5 text-[#7020F8]" />
                          Dashboard
                        </Link>
                        {isSuperAdmin && (
                          <Link
                            role="menuitem"
                            to="/super-admin"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-[#7020F8] hover:bg-[#FAF9FF]"
                          >
                            <Shield className="w-3.5 h-3.5" />
                            Super Admin Console
                          </Link>
                        )}
                        <Link
                          role="menuitem"
                          to="/account"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-[#111114] hover:bg-[#FAF9FF]"
                        >
                          <User className="w-3.5 h-3.5 text-[#747480]" />
                          Account Settings
                        </Link>
                        <button
                          role="menuitem"
                          type="button"
                          onClick={handleSignOut}
                          className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-[#DC2626] hover:bg-[#FAF9FF] border-t border-[#E7E5EF] mt-1 cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          Sign Out
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-[14.5px] font-medium text-[#111114] hover:text-[#7020F8] transition-colors duration-150 whitespace-nowrap shrink-0"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 h-10 px-4 text-[14px] font-semibold bg-[#111114] text-white rounded-[10px] hover:bg-[#27272E] transition-colors duration-150 whitespace-nowrap shrink-0"
                >
                  <span>Start free</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile Controls: Start free + Minimal Hamburger */}
          <div className="flex lg:hidden items-center gap-2.5 shrink-0">
            <Link
              to={currentUser ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-1 h-9 px-3.5 text-[13px] font-semibold bg-[#111114] text-white rounded-[9px] hover:bg-[#27272E] transition-colors whitespace-nowrap"
            >
              <span>{currentUser ? 'Dashboard' : 'Start free'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="w-10 h-10 rounded-[10px] border border-[#E7E5EF] bg-white/90 text-[#111114] flex items-center justify-center cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4.5 h-4.5" /> : <Menu className="w-4.5 h-4.5" />}
            </button>
          </div>
        </div>

        {/* Mobile Expandable Menu */}
        <div
          aria-hidden={!mobileMenuOpen}
          className={`lg:hidden pointer-events-auto grid transition-[grid-template-rows,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            mobileMenuOpen ? 'grid-rows-[1fr] opacity-100 mt-2' : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'
          }`}
        >
          <div className="overflow-hidden">
            <div className="rounded-2xl bg-white border border-[#E7E5EF] shadow-[0_20px_48px_rgba(17,17,20,0.12)] px-5 py-5 space-y-4">
              <nav aria-label="Mobile" className="flex flex-col text-[15px] font-medium">
                {navLinks.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-3 border-b border-[#E7E5EF] text-[#111114] hover:text-[#7020F8] transition-colors"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>

              <div className="pt-1 flex flex-col gap-2.5">
                {currentUser ? (
                  <>
                    <Link
                      to="/dashboard"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-[14px] font-semibold bg-[#7020F8] text-white rounded-[10px]"
                    >
                      <span>Open Dashboard</span>
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                    {isSuperAdmin && (
                      <Link
                        to="/super-admin"
                        onClick={() => setMobileMenuOpen(false)}
                        className="w-full min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 text-[14px] font-medium border border-[#E7E5EF] text-[#7020F8] rounded-[10px]"
                      >
                        Super Admin Console
                      </Link>
                    )}
                    <div className="flex items-center justify-between pt-1 text-[13px]">
                      <Link
                        to="/account"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-[#53535F] hover:text-[#111114]"
                      >
                        Account Settings
                      </Link>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="text-[#DC2626] font-medium cursor-pointer"
                      >
                        Sign out
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <Link
                      to="/register"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-[14px] font-semibold bg-[#7020F8] text-white rounded-[10px]"
                    >
                      <span>Create a gallery</span>
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 text-[14px] font-medium border border-[#E7E5EF] text-[#111114] rounded-[10px]"
                    >
                      Sign in
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
