import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Download,
  FolderHeart,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Menu,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { sanitizeExternalUrl } from '../utils/galleryUtils';
import heroEditorialImg from '../assets/images/homepage_hero_editorial_1796365497884.jpg';
import memoriesStillLifeImg from '../assets/images/homepage_memories_stilllife_1796365498570.jpg';

const BENEFITS = [
  {
    icon: Lock,
    title: 'Private by design',
    body: 'Every gallery is protected behind personal client accounts and explicit invitations. Never indexed, never public.',
  },
  {
    icon: Sparkles,
    title: 'Original quality',
    body: 'Photographs are preserved in their original studio resolution—ready for fine art framing, albums, and archival keeping.',
  },
  {
    icon: FolderHeart,
    title: 'Effortless browsing',
    body: 'Thoughtfully paced editorial layouts crafted to feel serene and responsive on phones, tablets, and large screens.',
  },
  {
    icon: Download,
    title: 'Instant downloads',
    body: 'Save favorite individual photographs or download curated sets in full resolution without installing any application.',
  },
  {
    icon: ShieldCheck,
    title: 'Always organized',
    body: 'Ceremonies, portraits, receptions, and photobooth moments curated into clear chapters for effortless revisiting.',
  },
  {
    icon: KeyRound,
    title: 'Crafted with care',
    body: 'An uncluttered, ad-free space hosted exclusively by Paper Dreams Cebu—so every visit belongs purely to your story.',
  },
] as const;

const STEPS = [
  {
    number: '01',
    title: 'Receive your invitation',
    body: 'Your event host or Paper Dreams Cebu shares a personal gallery invitation link, access code, or assigns your email address.',
  },
  {
    number: '02',
    title: 'Sign in or create an account',
    body: 'Sign in with email or Google to open your private PaperGallery workspace directly in your browser—no app download needed.',
  },
  {
    number: '03',
    title: 'Relive your memories',
    body: 'Browse curated event chapters, select favorites for prints, and download original-quality photographs whenever you wish.',
  },
] as const;

export function HomePage() {
  const navigate = useNavigate();
  const { currentUser, userProfile, isAdmin, authReady, publicSiteInfo, signOutAccount } = useApp();

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [quickCode, setQuickCode] = useState('');
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const facebookHref = sanitizeExternalUrl(publicSiteInfo.facebookUrl);
  const messengerHref = sanitizeExternalUrl(publicSiteInfo.messengerUrl);
  const websiteHref = sanitizeExternalUrl(publicSiteInfo.websiteUrl);
  const contactEmail = publicSiteInfo.contactEmail || 'hello@paperdreamscebu.com';

  const handleQuickInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickCode.trim();
    if (!cleaned) {
      navigate('/invite');
      return;
    }
    const urlMatch = cleaned.match(/\/invite\/([A-Za-z0-9_-]+)/i);
    if (urlMatch?.[1]) {
      navigate(`/invite/${encodeURIComponent(urlMatch[1])}`);
      return;
    }
    navigate(`/invite?code=${encodeURIComponent(cleaned)}`);
  };

  const handleSignOut = async () => {
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    await signOutAccount();
    navigate('/');
  };

  const primaryAccessPath = currentUser ? '/my-galleries' : '/login';

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#171717] selection:bg-[#D9B7C0]/45 selection:text-[#171717]">
      {/* Sticky Architectural Header (3-zone editorial layout) */}
      <header
        className={`sticky top-0 z-40 transition-colors duration-300 ${
          scrolled
            ? 'bg-[#F7F6F2]/95 backdrop-blur-md border-b border-[#E4E0DA]'
            : 'bg-[#F7F6F2] border-b border-transparent'
        }`}
      >
        <div className="max-w-[1360px] mx-auto px-6 sm:px-10 h-20 flex items-center justify-between gap-6">
          {/* Left: Wordmark + Secondary Lockup */}
          <Link to="/" className="group flex flex-col shrink-0">
            <span className="font-editorial text-[26px] leading-none tracking-[-0.02em] text-[#171717]">
              {publicSiteInfo.logoText || 'PaperGallery'}
            </span>
            <span className="mt-1 text-[10px] uppercase tracking-[0.22em] text-[#6A625A] group-hover:text-[#171717] transition-colors">
              By {publicSiteInfo.businessName || 'Paper Dreams Cebu'}
            </span>
          </Link>

          {/* Center: Minimal Navigation Links */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-9 text-[13px] tracking-[0.02em] text-[#4E4842]">
            <a href="#about" className="hover:text-[#171717] transition-colors">
              About
            </a>
            <a href="#how-it-works" className="hover:text-[#171717] transition-colors">
              How It Works
            </a>
            <a href="#help" className="hover:text-[#171717] transition-colors">
              Help
            </a>
          </nav>

          {/* Right: Authentication / Workspace Actions */}
          <div className="hidden md:flex items-center gap-5 shrink-0">
            {!authReady ? (
              <div className="h-9 w-36 bg-[#E4E0DA]/60 rounded-[4px]" aria-hidden="true" />
            ) : currentUser ? (
              <>
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium border border-[#171717] text-[#171717] rounded-[4px] hover:bg-[#171717] hover:text-[#F7F6F2] transition-colors"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    Studio Dashboard
                  </Link>
                )}
                <Link
                  to="/my-galleries"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] transition-colors"
                >
                  My Galleries
                </Link>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((o) => !o)}
                    className="inline-flex items-center gap-2 px-3 py-2 text-[13px] text-[#4E4842] hover:text-[#171717] border border-[#E4E0DA] rounded-[4px] bg-white/60 transition-colors cursor-pointer"
                    aria-expanded={accountMenuOpen}
                    aria-haspopup="menu"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span className="max-w-[120px] truncate">
                      {userProfile?.fullName || currentUser.displayName || 'Account'}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                  </button>
                  {accountMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setAccountMenuOpen(false)}
                      />
                      <div
                        role="menu"
                        className="absolute right-0 mt-2 w-56 bg-[#F7F6F2] border border-[#E4E0DA] rounded-[4px] shadow-lg py-1.5 z-20"
                      >
                        <div className="px-4 py-2.5 border-b border-[#E4E0DA]">
                          <p className="text-[12px] font-medium text-[#171717] truncate">
                            {userProfile?.fullName || currentUser.displayName || 'Client Account'}
                          </p>
                          <p className="text-[11px] text-[#6A625A] truncate mt-0.5">
                            {currentUser.email}
                          </p>
                        </div>
                        <Link
                          to="/my-galleries"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-[#171717] hover:bg-[#EFECE6]"
                        >
                          <FolderHeart className="w-3.5 h-3.5 text-[#6A625A]" />
                          My Galleries
                        </Link>
                        <Link
                          to="/invite"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-[#171717] hover:bg-[#EFECE6]"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-[#6A625A]" />
                          Redeem Invitation
                        </Link>
                        <Link
                          to="/account"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-[#171717] hover:bg-[#EFECE6]"
                        >
                          <User className="w-3.5 h-3.5 text-[#6A625A]" />
                          Account Settings
                        </Link>
                        <div className="border-t border-[#E4E0DA] mt-1 pt-1">
                          <button
                            type="button"
                            onClick={handleSignOut}
                            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-[#7A3E48] hover:bg-[#EFECE6] cursor-pointer text-left"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            Sign Out
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-[13px] font-medium text-[#4E4842] hover:text-[#171717] transition-colors px-2 py-2"
                >
                  Sign In
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] transition-colors"
                >
                  Access My Gallery
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 border border-[#E4E0DA] rounded-[4px] text-[#171717] cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E4E0DA] bg-[#F7F6F2] px-6 py-6 space-y-5">
            <nav className="flex flex-col space-y-3 text-[15px] text-[#171717]">
              <a
                href="#about"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 border-b border-[#E4E0DA]/70"
              >
                About
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 border-b border-[#E4E0DA]/70"
              >
                How It Works
              </a>
              <a
                href="#help"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 border-b border-[#E4E0DA]/70"
              >
                Help
              </a>
            </nav>

            <div className="pt-2 flex flex-col gap-3">
              {currentUser ? (
                <>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full text-center px-5 py-3 text-[14px] font-medium border border-[#171717] text-[#171717] rounded-[4px]"
                    >
                      Studio Dashboard
                    </Link>
                  )}
                  <Link
                    to="/my-galleries"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full text-center px-5 py-3 text-[14px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px]"
                  >
                    My Galleries
                  </Link>
                  <div className="flex items-center justify-between pt-1">
                    <Link
                      to="/account"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-[13px] text-[#4E4842] underline underline-offset-4"
                    >
                      Account Settings
                    </Link>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="text-[13px] text-[#7A3E48] font-medium"
                    >
                      Sign Out
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full text-center px-5 py-3 text-[14px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px]"
                  >
                    Access My Gallery
                  </Link>
                  <div className="grid grid-cols-2 gap-3">
                    <Link
                      to="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-center px-4 py-2.5 text-[13px] font-medium border border-[#E4E0DA] text-[#171717] rounded-[4px]"
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-center px-4 py-2.5 text-[13px] font-medium border border-[#E4E0DA] text-[#171717] rounded-[4px]"
                    >
                      Create Account
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Hero Section — Editorial Split Composition */}
        <section className="max-w-[1360px] mx-auto px-6 sm:px-10 pt-8 pb-20 lg:pt-12 lg:pb-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
            {/* Left Editorial Column */}
            <div className="lg:col-span-6 xl:col-span-6 flex flex-col justify-center">
              <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-[#6A625A] mb-6">
                YOUR PRIVATE PHOTO EXPERIENCE
              </p>

              <h1 className="font-editorial text-[50px] sm:text-[64px] xl:text-[74px] font-normal leading-[0.98] tracking-[-0.025em] text-[#171717]">
                Beautiful moments.
                <br />
                <span className="italic font-normal">Timeless</span> memories.
              </h1>

              <p className="mt-7 text-[15px] sm:text-[16px] leading-[1.75] text-[#4E4842] max-w-[490px]">
                A private space to relive, collect, and download your most meaningful moments.
                Beautifully captured and delivered by Paper Dreams Cebu.
              </p>

              <div className="mt-10 flex flex-wrap items-center gap-4">
                <Link
                  to={primaryAccessPath}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 text-[13px] font-medium tracking-[0.03em] bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] transition-colors"
                >
                  Access My Gallery
                  <ArrowRight className="w-4 h-4" />
                </Link>

                {currentUser ? (
                  <Link
                    to="/invite"
                    className="inline-flex items-center gap-2 px-6 py-3.5 text-[13px] font-medium tracking-[0.03em] border border-[#B5A89B] text-[#171717] rounded-[4px] hover:border-[#171717] transition-colors"
                  >
                    Redeem Invitation
                  </Link>
                ) : (
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 px-6 py-3.5 text-[13px] font-medium tracking-[0.03em] border border-[#B5A89B] text-[#171717] rounded-[4px] hover:border-[#171717] transition-colors"
                  >
                    Create an Account
                  </Link>
                )}
              </div>

              <div className="mt-12 pt-6 border-t border-[#E4E0DA] max-w-[490px]">
                <p className="text-[12px] tracking-[0.02em] text-[#6A625A] flex items-center gap-2.5">
                  <span className="inline-block w-5 h-[1px] bg-[#D9B7C0] shrink-0" aria-hidden="true" />
                  Private galleries. Original-quality photographs. Your memories, always yours.
                </p>
              </div>
            </div>

            {/* Right Photographic Plate */}
            <div className="lg:col-span-6 xl:col-span-6">
              <div className="relative lg:pl-6">
                <figure className="relative bg-[#EFECE6] p-3 sm:p-4 border border-[#E4E0DA] rounded-[4px]">
                  <div className="overflow-hidden aspect-[4/5] sm:aspect-[4/4.6] lg:aspect-[4/4.7] max-h-[640px] w-full bg-[#E4E0DA]">
                    <img
                      src={heroEditorialImg}
                      alt="Editorial portrait of a couple walking through a sunlit limestone courtyard in Cebu"
                      className="w-full h-full object-cover object-center transition-transform duration-700 hover:scale-[1.015]"
                    />
                  </div>
                  <figcaption className="mt-3.5 flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-[#6A625A]">
                    <span>Paper Dreams Cebu — Archival Edition</span>
                    <span className="text-[#9A8E82]">Cebu, Philippines</span>
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </section>

        {/* Section A — A Better Way to Relive Your Memories */}
        <section
          id="about"
          className="border-t border-[#E4E0DA] bg-[#F7F6F2] py-24 lg:py-32"
        >
          <div className="max-w-[1360px] mx-auto px-6 sm:px-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
              <div className="lg:col-span-7 order-2 lg:order-1">
                <div className="border border-[#E4E0DA] bg-[#EFECE6] p-3 sm:p-4 rounded-[4px]">
                  <div className="overflow-hidden aspect-[4/3] w-full bg-[#E4E0DA]">
                    <img
                      src={memoriesStillLifeImg}
                      alt="Fine art cotton-rag photographs resting beside a linen keepsake box on travertine stone"
                      loading="lazy"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 order-1 lg:order-2">
                <p className="text-[11px] uppercase tracking-[0.24em] text-[#6A625A] mb-5">
                  PRIVATE GALLERY DELIVERY
                </p>
                <h2 className="font-editorial text-[38px] sm:text-[48px] font-normal leading-[1.06] tracking-[-0.02em] text-[#171717]">
                  A better way to relive your memories.
                </h2>
                <div className="w-12 h-[1px] bg-[#D9B7C0] my-7" aria-hidden="true" />
                <p className="text-[15px] leading-[1.8] text-[#4E4842]">
                  Meaningful photographs deserve more than a crowded file folder or compressed
                  messaging attachments. PaperGallery transforms each celebration into a quiet,
                  editorial viewing room—designed around the photography itself.
                </p>
                <p className="mt-5 text-[15px] leading-[1.8] text-[#4E4842]">
                  Every collection is private to invited clients and guests, delivered in original
                  studio resolution, and accessible directly from any phone or computer without
                  installing an application.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section B — How It Works (01 / 02 / 03) */}
        <section
          id="how-it-works"
          className="border-t border-[#E4E0DA] bg-[#EFECE6]/55 py-24 lg:py-32"
        >
          <div className="max-w-[1360px] mx-auto px-6 sm:px-10">
            <div className="max-w-xl mb-16">
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#6A625A] mb-4">
                HOW IT WORKS
              </p>
              <h2 className="font-editorial text-[38px] sm:text-[48px] font-normal leading-[1.08] tracking-[-0.02em] text-[#171717]">
                From invitation to keepsake in three quiet steps.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-0 border-t border-[#E4E0DA]">
              {STEPS.map((step, idx) => (
                <div
                  key={step.number}
                  className={`pt-10 pb-8 md:pb-4 ${
                    idx > 0 ? 'border-t md:border-t-0 md:border-l border-[#E4E0DA] md:pl-10' : ''
                  } ${idx < STEPS.length - 1 ? 'md:pr-10' : ''}`}
                >
                  <span className="font-editorial text-[42px] leading-none text-[#B5A89B] block mb-6 tabular-nums">
                    {step.number}
                  </span>
                  <h3 className="text-[17px] font-medium tracking-[-0.01em] text-[#171717] mb-3">
                    {step.title}
                  </h3>
                  <p className="text-[14px] leading-[1.75] text-[#4E4842]">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section C — Designed Around Your Memories */}
        <section className="border-t border-[#E4E0DA] bg-[#F7F6F2] py-24 lg:py-32">
          <div className="max-w-[1360px] mx-auto px-6 sm:px-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-16">
              <div className="max-w-xl">
                <p className="text-[11px] uppercase tracking-[0.24em] text-[#6A625A] mb-4">
                  THE PAPER GALLERY STANDARD
                </p>
                <h2 className="font-editorial text-[38px] sm:text-[48px] font-normal leading-[1.08] tracking-[-0.02em] text-[#171717]">
                  Designed around your memories.
                </h2>
              </div>
              <p className="text-[14px] leading-[1.7] text-[#6A625A] max-w-sm">
                Restrained typography, enduring privacy, and archival downloads tailored for weddings,
                celebrations, and studio portraits.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#E4E0DA]">
              {BENEFITS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="p-8 sm:p-10 border-r border-b border-[#E4E0DA] bg-[#F7F6F2] hover:bg-[#EFECE6]/45 transition-colors"
                  >
                    <Icon className="w-5 h-5 text-[#6A625A] mb-6" strokeWidth={1.4} />
                    <h3 className="text-[16px] font-medium text-[#171717] mb-3">{item.title}</h3>
                    <p className="text-[14px] leading-[1.75] text-[#4E4842]">{item.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section D — Your Memories Await (Refined Dark Editorial Band + Quick Invite Redeem) */}
        <section id="help" className="bg-[#171717] text-[#F7F6F2] py-24 lg:py-28">
          <div className="max-w-[1360px] mx-auto px-6 sm:px-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <div className="lg:col-span-7">
                <p className="text-[11px] uppercase tracking-[0.24em] text-[#B5A89B] mb-5">
                  PRIVATE CLIENT ACCESS
                </p>
                <h2 className="font-editorial text-[44px] sm:text-[58px] font-normal leading-[1.04] tracking-[-0.02em] text-[#F7F6F2]">
                  Your memories await.
                </h2>
                <p className="mt-5 text-[15px] leading-[1.75] text-[#C8C1B8] max-w-lg">
                  Sign in to view your assigned galleries, create a client account before redeeming
                  an event invitation, or enter your gallery access code directly.
                </p>
                <div className="mt-9 flex flex-wrap items-center gap-4">
                  <Link
                    to={currentUser ? '/my-galleries' : '/login'}
                    className="inline-flex items-center gap-2 px-7 py-3.5 text-[13px] font-medium bg-[#F7F6F2] text-[#171717] rounded-[4px] hover:bg-[#E4E0DA] transition-colors"
                  >
                    {currentUser ? 'Open My Galleries' : 'Sign In'}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  {!currentUser && (
                    <Link
                      to="/register"
                      className="inline-flex items-center gap-2 px-6 py-3.5 text-[13px] font-medium border border-[#B5A89B]/60 text-[#F7F6F2] rounded-[4px] hover:border-[#F7F6F2] transition-colors"
                    >
                      Create an Account
                    </Link>
                  )}
                  <Link
                    to="/invite"
                    className="inline-flex items-center gap-2 px-4 py-3.5 text-[13px] text-[#D9B7C0] hover:text-[#F7F6F2] underline underline-offset-4 transition-colors"
                  >
                    Redeem Gallery Invitation
                  </Link>
                </div>
              </div>

              {/* Discreet Invitation Code Card */}
              <div className="lg:col-span-5">
                <form
                  onSubmit={handleQuickInviteSubmit}
                  className="border border-white/15 bg-white/[0.03] p-7 sm:p-8 rounded-[4px]"
                >
                  <p className="text-[11px] uppercase tracking-[0.22em] text-[#D9B7C0] mb-2">
                    HAVE AN INVITATION CODE OR LINK?
                  </p>
                  <p className="text-[13px] leading-relaxed text-[#C8C1B8] mb-5">
                    Enter the access code printed on your event card or paste your invitation link
                    from Paper Dreams Cebu.
                  </p>
                  <label htmlFor="quick-invite-input" className="sr-only">
                    Gallery invitation link or access code
                  </label>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      id="quick-invite-input"
                      type="text"
                      value={quickCode}
                      onChange={(e) => setQuickCode(e.target.value)}
                      placeholder="XXXX-XXXX-XXXX or invite link"
                      className="flex-1 bg-[#1F1E1C] border border-white/15 text-[#F7F6F2] placeholder:text-[#8E867E] px-4 py-3 text-[13px] rounded-[4px] focus:outline-none focus:border-[#D9B7C0]"
                    />
                    <button
                      type="submit"
                      className="px-5 py-3 text-[13px] font-medium bg-[#D9B7C0] text-[#171717] rounded-[4px] hover:bg-[#E7CCD3] transition-colors shrink-0 cursor-pointer"
                    >
                      Continue
                    </button>
                  </div>
                  <p className="mt-4 text-[12px] text-[#9A9188]">
                    Need assistance finding your gallery? Email{' '}
                    <a
                      href={`mailto:${contactEmail}`}
                      className="text-[#F7F6F2] underline underline-offset-4 hover:text-[#D9B7C0]"
                    >
                      {contactEmail}
                    </a>
                    .
                  </p>
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Section E — Architectural Footer */}
      <footer className="border-t border-[#E4E0DA] bg-[#F7F6F2] text-[#4E4842]">
        <div className="max-w-[1360px] mx-auto px-6 sm:px-10 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#E4E0DA]">
            <div className="md:col-span-5">
              <p className="font-editorial text-[26px] leading-none text-[#171717]">
                {publicSiteInfo.logoText || 'PaperGallery'}
              </p>
              <p className="mt-1.5 text-[11px] uppercase tracking-[0.22em] text-[#6A625A]">
                {publicSiteInfo.businessName || 'Paper Dreams Cebu'}
              </p>
              <p className="mt-4 text-[13px] leading-relaxed text-[#6A625A] max-w-sm">
                {publicSiteInfo.footerMessage ||
                  'Beautiful moments, captured by Paper Dreams Cebu.'}
              </p>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-[13px]">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#171717] font-medium mb-3">
                Explore
              </p>
              <div>
                <a href="#about" className="hover:text-[#171717] transition-colors">
                  About
                </a>
              </div>
              <div>
                <a href="#how-it-works" className="hover:text-[#171717] transition-colors">
                  How It Works
                </a>
              </div>
              <div>
                <a href="#help" className="hover:text-[#171717] transition-colors">
                  Help and Support
                </a>
              </div>
              <div>
                <Link to="/invite" className="hover:text-[#171717] transition-colors">
                  Redeem Invitation
                </Link>
              </div>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-[13px]">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#171717] font-medium mb-3">
                Connect & Policies
              </p>
              <div>
                <a
                  href={`mailto:${contactEmail}`}
                  className="inline-flex items-center gap-2 hover:text-[#171717] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-[#6A625A]" />
                  {contactEmail}
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-5 pt-1">
                {facebookHref && (
                  <a
                    href={facebookHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#171717] underline underline-offset-4 transition-colors"
                  >
                    Facebook
                  </a>
                )}
                {messengerHref && (
                  <a
                    href={messengerHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#171717] underline underline-offset-4 transition-colors"
                  >
                    Messenger
                  </a>
                )}
                {websiteHref && (
                  <a
                    href={websiteHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#171717] underline underline-offset-4 transition-colors"
                  >
                    Studio Website
                  </a>
                )}
              </div>
              <div className="flex items-center gap-5 pt-2 text-[12px] text-[#6A625A]">
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="hover:text-[#171717] underline underline-offset-4 cursor-pointer"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="hover:text-[#171717] underline underline-offset-4 cursor-pointer"
                >
                  Terms of Use
                </button>
              </div>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12px] text-[#6A625A]">
            <p>© {new Date().getFullYear()} {publicSiteInfo.businessName || 'Paper Dreams Cebu'}. All rights reserved.</p>
            <p>Private photography delivery for clients and invited guests.</p>
          </div>
        </div>
      </footer>

      {/* Privacy Policy / Terms of Use Draft Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
        >
          <div className="bg-[#F7F6F2] text-[#171717] border border-[#E4E0DA] rounded-[4px] max-w-xl w-full max-h-[85vh] flex flex-col shadow-xl">
            <div className="px-6 py-5 border-b border-[#E4E0DA] flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#7A3E48]">
                  Draft — Pending Studio Legal Review
                </p>
                <h2 id="legal-modal-title" className="font-editorial text-2xl mt-0.5">
                  {legalModal === 'privacy' ? 'Privacy Policy' : 'Terms of Use'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="p-2 text-[#6A625A] hover:text-[#171717] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 overflow-y-auto space-y-4 text-[13px] leading-relaxed text-[#4E4842]">
              {legalModal === 'privacy' ? (
                <>
                  <p>
                    PaperGallery by Paper Dreams Cebu collects only the account details required to
                    authenticate clients and deliver private event galleries (your name, email
                    address, verification status, and authorized gallery memberships).
                  </p>
                  <p>
                    Private event galleries are never publicly indexed, sold, or shared outside
                    explicitly authorized accounts and invitations managed by Paper Dreams Cebu.
                  </p>
                  <p>
                    To request account deletion or gallery removal, contact{' '}
                    <a href={`mailto:${contactEmail}`} className="underline text-[#171717]">
                      {contactEmail}
                    </a>
                    .
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Access to PaperGallery event collections is granted solely to invited clients
                    and guests for personal viewing, favoriting, and authorized downloads.
                  </p>
                  <p>
                    Invitation links and access codes are intended for their designated recipients.
                    Paper Dreams Cebu reserves the right to revoke invitations or expire galleries in
                    accordance with client service agreements.
                  </p>
                  <p>
                    For commercial licensing inquiries or gallery extensions, please contact{' '}
                    <a href={`mailto:${contactEmail}`} className="underline text-[#171717]">
                      {contactEmail}
                    </a>
                    .
                  </p>
                </>
              )}
            </div>
            <div className="px-6 py-4 border-t border-[#E4E0DA] flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-5 py-2 text-[13px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
