import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FolderHeart, KeyRound, LayoutDashboard, LogOut, Menu, User, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface ClientWorkspaceHeaderProps {
  onOpenRedeemModal?: () => void;
}

export function ClientWorkspaceHeader({ onOpenRedeemModal }: ClientWorkspaceHeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { publicSiteInfo, isAdmin, signOutAccount } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    setMobileOpen(false);
    await signOutAccount();
    navigate('/');
  };

  const navLinkClass = (path: string) =>
    `text-[13px] transition-colors ${
      location.pathname === path
        ? 'text-[#171717] font-medium'
        : 'text-[#6A625A] hover:text-[#171717]'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-[#F7F6F2]/95 backdrop-blur-md border-b border-[#E4E0DA]">
      <div className="max-w-[1280px] mx-auto px-6 sm:px-10 h-20 flex items-center justify-between gap-6">
        <Link to="/" className="flex flex-col shrink-0">
          <span className="font-editorial text-[25px] leading-none tracking-[-0.02em] text-[#171717]">
            {publicSiteInfo.logoText || 'PaperGallery'}
          </span>
          <span className="mt-1 text-[10px] uppercase tracking-[0.22em] text-[#6A625A]">
            By {publicSiteInfo.businessName || 'Paper Dreams Cebu'}
          </span>
        </Link>

        <nav aria-label="Client workspace" className="hidden md:flex items-center gap-8">
          <Link to="/my-galleries" className={navLinkClass('/my-galleries')}>
            My Galleries
          </Link>
          {onOpenRedeemModal ? (
            <button
              type="button"
              onClick={onOpenRedeemModal}
              className="text-[13px] text-[#6A625A] hover:text-[#171717] transition-colors cursor-pointer"
            >
              Redeem Invitation
            </button>
          ) : (
            <Link to="/invite" className={navLinkClass('/invite')}>
              Redeem Invitation
            </Link>
          )}
          <Link to="/account" className={navLinkClass('/account')}>
            Account Settings
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-4 shrink-0">
          {isAdmin && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 px-4 py-2 text-[12px] font-medium border border-[#171717] text-[#171717] rounded-[4px] hover:bg-[#171717] hover:text-[#F7F6F2] transition-colors"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              Studio Dashboard
            </Link>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-[12px] text-[#6A625A] hover:text-[#171717] border border-[#E4E0DA] rounded-[4px] bg-white/60 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="md:hidden inline-flex items-center justify-center w-11 h-11 border border-[#E4E0DA] rounded-[4px] text-[#171717] cursor-pointer"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#E4E0DA] bg-[#F7F6F2] px-6 py-5 space-y-3">
          <Link
            to="/my-galleries"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 py-2 text-[14px] text-[#171717] border-b border-[#E4E0DA]/70"
          >
            <FolderHeart className="w-4 h-4 text-[#6A625A]" />
            My Galleries
          </Link>
          {onOpenRedeemModal ? (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenRedeemModal();
              }}
              className="w-full flex items-center gap-2.5 py-2 text-[14px] text-[#171717] border-b border-[#E4E0DA]/70 text-left"
            >
              <KeyRound className="w-4 h-4 text-[#6A625A]" />
              Redeem Invitation
            </button>
          ) : (
            <Link
              to="/invite"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 py-2 text-[14px] text-[#171717] border-b border-[#E4E0DA]/70"
            >
              <KeyRound className="w-4 h-4 text-[#6A625A]" />
              Redeem Invitation
            </Link>
          )}
          <Link
            to="/account"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 py-2 text-[14px] text-[#171717] border-b border-[#E4E0DA]/70"
          >
            <User className="w-4 h-4 text-[#6A625A]" />
            Account Settings
          </Link>
          {isAdmin && (
            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 py-2 text-[14px] font-medium text-[#171717] border-b border-[#E4E0DA]/70"
            >
              <LayoutDashboard className="w-4 h-4 text-[#6A625A]" />
              Studio Dashboard
            </Link>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2.5 pt-2 text-[14px] text-[#7A3E48] text-left"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      )}
    </header>
  );
}
