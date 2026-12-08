import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  FolderSync,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Menu,
  Palette,
  QrCode,
  Shield,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  useHeroParallaxVars,
  useIsCompactViewport,
  usePrefersReducedMotion,
  useRevealOnce,
} from '../hooks/useMotion';
import { computeStaggerDelayMs } from '../utils/motionUtils';
import heroEditorialImg from '../assets/images/homepage_hero_editorial_1796365497884.jpg';
import memoriesStillLifeImg from '../assets/images/homepage_memories_stilllife_1796365498570.jpg';
import weddingHeroImg from '../assets/images/wedding_cebu_hero_1796299494343.jpg';
import weddingFloralImg from '../assets/images/wedding_floral_detail_1796299494768.jpg';
import debutPortraitImg from '../assets/images/debut_celebration_portrait_1796299495853.jpg';
import corporateGalaImg from '../assets/images/corporate_gala_editorial_1796299497060.jpg';
import studioPortraitImg from '../assets/images/studio_portrait_minimal_1796299497377.jpg';
import photoboothStripImg from '../assets/images/photobooth_strip_moment_1796299499061.jpg';

const FEATURES = [
  {
    icon: FolderSync,
    title: 'Direct Google Drive Sync',
    body: 'Connect your existing Google Drive folders without re-uploading a single file. Originals remain safely inside your own Drive.',
  },
  {
    icon: Palette,
    title: 'Editorial Presentation',
    body: 'Switch between Editorial, Mosaic, Classic, and uncut 2×6 Photostrip layouts with refined typography and live preview controls.',
  },
  {
    icon: QrCode,
    title: 'Instant Links & QR Print Cards',
    body: 'Share a clean gallery URL or export a print-ready QR tent card for weddings, corporate galas, and live photobooth stations.',
  },
  {
    icon: Sparkles,
    title: 'Your Own Studio Branding',
    body: 'Present every gallery under your studio name, custom wordmark, accent colors, booking link, and signature footer.',
  },
  {
    icon: Download,
    title: 'Original-Quality Downloads',
    body: 'Guests browse smoothly on mobile or desktop, mark favorites, and download full-resolution files or ZIP sets—no app needed.',
  },
  {
    icon: Lock,
    title: 'Flexible Privacy Controls',
    body: 'Publish as an unlisted link for effortless guest sharing, add a server-hashed gallery password, or keep collections owner-only.',
  },
] as const;

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Create your free account',
    body: 'Sign up in seconds with email or Google to open your isolated studio workspace—no approval queue or invitation required.',
  },
  {
    number: '02',
    title: 'Paste your Drive folder link',
    body: 'Set your Google Drive folder to "Anyone with the link → Viewer" and paste the URL. Published galleries automatically sync new uploads.',
  },
  {
    number: '03',
    title: 'Curate & brand your gallery',
    body: 'Organize chapters, choose a cover frame, pick a layout, and match typography and colors to your studio identity.',
  },
  {
    number: '04',
    title: 'Deliver with link or QR',
    body: 'Publish live and send clients a clean gallery link or printable QR card. Guests view and download directly in their browser.',
  },
] as const;

type ShowcaseStyle = 'editorial' | 'mosaic' | 'classic' | 'photostrip';

const STYLE_SHOWCASES: Record<
  ShowcaseStyle,
  {
    label: string;
    tagline: string;
    description: string;
    images: Array<{ src: string; alt: string; span?: string }>;
  }
> = {
  editorial: {
    label: 'Editorial',
    tagline: 'Magazine spreads & unhurried pacing',
    description:
      'Built for weddings, elopements, and fine-art sessions. Combines full-width story plates with balanced portrait diptychs.',
    images: [
      { src: weddingHeroImg, alt: 'Editorial garden wedding couple portrait', span: 'col-span-2 aspect-[16/10]' },
      { src: weddingFloralImg, alt: 'Fine art wedding floral centerpiece', span: 'col-span-1 aspect-[4/5]' },
      { src: memoriesStillLifeImg, alt: 'Cotton rag photographic prints still life', span: 'col-span-1 aspect-[4/5]' },
    ],
  },
  mosaic: {
    label: 'Mosaic',
    tagline: 'Natural-aspect responsive masonry',
    description:
      'Preserves every landscape and vertical composition without cropping—ideal for multi-photographer event coverage.',
    images: [
      { src: corporateGalaImg, alt: 'Corporate gala celebration photography', span: 'col-span-1 aspect-[4/3]' },
      { src: debutPortraitImg, alt: 'Debut celebration portrait in warm light', span: 'col-span-1 aspect-[3/4]' },
      { src: studioPortraitImg, alt: 'Minimal studio portrait session', span: 'col-span-2 aspect-[16/9]' },
    ],
  },
  classic: {
    label: 'Classic',
    tagline: 'Calm, rhythmic studio grid',
    description:
      'Uniform gallery frames with generous breathing room for commercial lookbooks, portrait proofs, and family collections.',
    images: [
      { src: studioPortraitImg, alt: 'Studio portrait proof', span: 'col-span-1 aspect-[4/3]' },
      { src: weddingFloralImg, alt: 'Wedding table setting detail', span: 'col-span-1 aspect-[4/3]' },
      { src: corporateGalaImg, alt: 'Evening banquet toast', span: 'col-span-1 aspect-[4/3]' },
      { src: weddingHeroImg, alt: 'Couple walking through courtyard', span: 'col-span-1 aspect-[4/3]' },
    ],
  },
  photostrip: {
    label: 'Photostrip',
    tagline: 'Uncut vertical 2×6 photobooth strips',
    description:
      'Purpose-built for photobooth operators—displays full vertical strips edge-to-edge alongside instant QR delivery.',
    images: [
      { src: photoboothStripImg, alt: 'Vertical photobooth strip moment', span: 'col-span-1 aspect-[2/3]' },
      { src: debutPortraitImg, alt: 'Event booth portrait', span: 'col-span-1 aspect-[2/3]' },
    ],
  },
};

const FAQ_ITEMS = [
  {
    q: 'Do my photographs stay in my own Google Drive?',
    a: 'Yes. Simply share your event folder as "Anyone with the link → Viewer" (or share it privately with our read-only connector). Your original high-resolution files remain in your own Drive and are never re-uploaded to third-party storage.',
  },
  {
    q: 'Do my clients or event guests need to create an account?',
    a: 'No. Guests visiting an Unlisted or Password-Protected gallery can browse, favorite, and download photographs directly in their mobile or desktop browser without registering or installing an app.',
  },
  {
    q: 'Do newly uploaded photos appear automatically after publishing?',
    a: 'Yes. Once your gallery is published, PaperGallery automatically syncs newly added photographs from your linked Google Drive folder—ideal for live weddings, corporate events, and photobooths. Connected folders also remain bound to your workspace so other users cannot import them.',
  },
  {
    q: 'Can I protect sensitive client galleries with a password?',
    a: 'Yes. Every gallery supports three access modes: Unlisted Link, Password-Protected (with server-side scrypt password hashing), and Private (Owner Only) for works in progress.',
  },
  {
    q: 'What does Early Access include?',
    a: 'During Early Access, registered photographers and studios receive full access to every feature—unlimited galleries, Google Drive sync, all four layouts, custom studio branding, QR print cards, and analytics—at no cost and with no credit card required.',
  },
] as const;

export function HomePage() {
  const navigate = useNavigate();
  const { currentUser, userProfile, isSuperAdmin, authReady, publicSiteInfo, signOutAccount } =
    useApp();

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [activeStyle, setActiveStyle] = useState<ShowcaseStyle>('editorial');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  const heroRef = useRef<HTMLElement | null>(null);
  const workflowRef = useRef<HTMLElement | null>(null);

  const reducedMotion = usePrefersReducedMotion();
  const isCompactViewport = useIsCompactViewport();
  useHeroParallaxVars(heroRef, reducedMotion, isCompactViewport);
  const workflowVisible = useRevealOnce(workflowRef, reducedMotion);

  useEffect(() => {
    document.title = `${publicSiteInfo.appName || 'PaperGallery'} — Beautiful Galleries from Google Drive`;
  }, [publicSiteInfo.appName]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const appName = publicSiteInfo.appName || 'PaperGallery';
  const supportEmail = publicSiteInfo.supportEmail || 'hello@papergallery.app';
  const earlyAccessBanner =
    publicSiteInfo.earlyAccessBannerText || 'Free access to all features during early access.';

  const handleSignOut = async () => {
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    await signOutAccount();
    navigate('/');
  };

  const currentShowcase = STYLE_SHOWCASES[activeStyle];

  const heroRevealStyle = (stepIdx: number): React.CSSProperties | undefined => {
    if (reducedMotion) return undefined;
    const delay = computeStaggerDelayMs(stepIdx, {
      stepMs: 60,
      durationMs: 280,
      maxSequenceMs: 460,
      reducedMotion,
    });
    return { animationDelay: `${delay}ms` };
  };

  const heroRevealClass = reducedMotion ? '' : 'pg-hero-reveal';

  return (
    <div className="min-h-screen bg-[#F3ECDF] text-[#142D2B] selection:bg-[#195451] selection:text-[#FFFAF6] overflow-x-clip">
      {/* Top Navigation — 30% Deep Teal Structural Band */}
      <header
        className={`sticky top-0 z-40 transition-shadow duration-200 bg-[#195451] text-[#FFFAF6] border-b border-[#FFFAF6]/14 ${
          scrolled ? 'shadow-md shadow-[#142D2B]/15' : ''
        }`}
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-10 h-16 sm:h-[72px] flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <Link
            to="/"
            className="font-editorial text-[26px] leading-none tracking-[-0.015em] text-[#FFFAF6] whitespace-nowrap shrink-0 focus-visible:outline-[#FFFAF6]"
          >
            {appName}
          </Link>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-[14px] font-medium text-[#FFFAF6]/85"
          >
            <a
              href="#how-it-works"
              className="hover:text-[#FFFAF6] underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-[#FFFAF6]"
            >
              How It Works
            </a>
            <a
              href="#styles"
              className="hover:text-[#FFFAF6] underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-[#FFFAF6]"
            >
              Gallery Styles
            </a>
            <a
              href="#features"
              className="hover:text-[#FFFAF6] underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-[#FFFAF6]"
            >
              Features
            </a>
            <a
              href="#faq"
              className="hover:text-[#FFFAF6] underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-[#FFFAF6]"
            >
              FAQ
            </a>
          </nav>

          {/* Zone 3: Right Auth / Primary Action */}
          <div className="hidden md:flex items-center gap-4 shrink-0">
            {!authReady ? (
              <div className="h-9 w-36 bg-[#FFFAF6]/15 rounded-full" aria-hidden="true" />
            ) : currentUser ? (
              <>
                {isSuperAdmin && (
                  <Link
                    to="/super-admin"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium border border-[#FFFAF6]/30 text-[#FFFAF6] rounded-full hover:bg-[#FFFAF6]/10 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-[#FFFAF6]"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Super Admin
                  </Link>
                )}
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 px-5 py-2 text-[13px] font-medium bg-[#B84634] text-[#FFFAF6] rounded-full hover:bg-[#9E3929] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-[#FFFAF6]"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  Dashboard
                </Link>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((o) => !o)}
                    className="inline-flex items-center gap-2 px-3 py-2 text-[13px] text-[#FFFAF6]/90 hover:text-[#FFFAF6] border border-[#FFFAF6]/25 rounded-full hover:bg-[#FFFAF6]/10 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-[#FFFAF6]"
                    aria-expanded={accountMenuOpen}
                    aria-haspopup="menu"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span className="max-w-[110px] truncate">
                      {userProfile?.fullName || currentUser.displayName || 'Account'}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                  </button>
                  {accountMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setAccountMenuOpen(false)}
                      />
                      <div
                        role="menu"
                        className="absolute right-0 mt-2 w-56 bg-[#FAF6EE] text-[#142D2B] border border-[#142D2B]/14 rounded-xl shadow-lg py-1.5 z-20"
                      >
                        <div className="px-4 py-2.5 border-b border-[#142D2B]/12">
                          <p className="text-[13px] font-medium text-[#142D2B] truncate">
                            {userProfile?.fullName || currentUser.displayName || 'Creator Account'}
                          </p>
                          <p className="text-[12px] text-[#3B5754] truncate mt-0.5">
                            {currentUser.email}
                          </p>
                        </div>
                        <Link
                          to="/dashboard"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-[#142D2B] hover:bg-[#F3ECDF] transition-colors duration-150"
                        >
                          <LayoutDashboard className="w-3.5 h-3.5 text-[#195451]" />
                          Studio Dashboard
                        </Link>
                        <Link
                          to="/account"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-[#142D2B] hover:bg-[#F3ECDF] transition-colors duration-150"
                        >
                          <User className="w-3.5 h-3.5 text-[#195451]" />
                          Account Settings
                        </Link>
                        <div className="border-t border-[#142D2B]/12 mt-1 pt-1">
                          <button
                            type="button"
                            onClick={handleSignOut}
                            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-[#9E3929] hover:bg-[#F3ECDF] transition-colors duration-150 cursor-pointer text-left"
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
                  className="text-[14px] font-medium text-[#FFFAF6]/90 hover:text-[#FFFAF6] transition-colors duration-150 px-2 py-1.5 whitespace-nowrap shrink-0 focus-visible:outline-[#FFFAF6]"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-medium bg-[#B84634] text-[#FFFAF6] rounded-full hover:bg-[#9E3929] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-[#FFFAF6]"
                >
                  Start Free
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-full border border-[#FFFAF6]/25 text-[#FFFAF6] hover:bg-[#FFFAF6]/10 transition-colors duration-150 cursor-pointer focus-visible:outline-[#FFFAF6]"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#FFFAF6]/15 bg-[#195451] text-[#FFFAF6] px-6 py-6 space-y-5">
            <nav className="flex flex-col space-y-3 text-[15px]">
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 border-b border-[#FFFAF6]/12"
              >
                How It Works
              </a>
              <a
                href="#styles"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 border-b border-[#FFFAF6]/12"
              >
                Gallery Styles
              </a>
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 border-b border-[#FFFAF6]/12"
              >
                Features
              </a>
              <a
                href="#faq"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 border-b border-[#FFFAF6]/12"
              >
                FAQ
              </a>
            </nav>

            <div className="pt-2 flex flex-col gap-3">
              {currentUser ? (
                <>
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full text-center px-5 py-3 text-[14px] font-medium bg-[#B84634] text-[#FFFAF6] rounded-full"
                  >
                    Open Dashboard
                  </Link>
                  {isSuperAdmin && (
                    <Link
                      to="/super-admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full text-center px-5 py-3 text-[14px] font-medium border border-[#FFFAF6]/35 text-[#FFFAF6] rounded-full"
                    >
                      Super Admin Console
                    </Link>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <Link
                      to="/account"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-[13px] text-[#E3DDD3] underline underline-offset-4"
                    >
                      Account Settings
                    </Link>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="text-[13px] text-[#FFFAF6] font-medium cursor-pointer"
                    >
                      Sign Out
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full text-center px-5 py-3 text-[14px] font-medium bg-[#B84634] text-[#FFFAF6] rounded-full"
                  >
                    Create your first gallery
                  </Link>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full text-center px-4 py-2.5 text-[14px] font-medium border border-[#FFFAF6]/30 text-[#FFFAF6] rounded-full"
                  >
                    Sign In
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Centered Hero Section with Faint Orbit Pattern & Layered Gallery Preview */}
        <section
          ref={heroRef}
          data-testid="homepage-hero"
          className="relative bg-[#F3ECDF] pt-14 pb-20 sm:pt-20 sm:pb-28 overflow-hidden"
        >
          {/* Faint Concentric Orbit Pattern (subtle scroll parallax, capped at 24px) */}
          <div
            aria-hidden="true"
            data-testid="hero-orbit"
            className="pointer-events-none absolute inset-x-0 -top-24 flex justify-center select-none will-change-transform"
            style={{ transform: 'translate3d(0, var(--pg-orbit-y, 0px), 0)' }}
          >
            <svg
              viewBox="0 0 1120 760"
              fill="none"
              className="w-[980px] sm:w-[1160px] max-w-none h-auto text-[#195451]"
            >
              <circle cx="560" cy="360" r="190" stroke="currentColor" strokeOpacity="0.09" strokeWidth="1" />
              <circle
                cx="560"
                cy="360"
                r="295"
                stroke="currentColor"
                strokeOpacity="0.08"
                strokeWidth="1"
                strokeDasharray="4 8"
              />
              <circle cx="560" cy="360" r="410" stroke="currentColor" strokeOpacity="0.065" strokeWidth="1" />
              <circle cx="560" cy="360" r="520" stroke="currentColor" strokeOpacity="0.045" strokeWidth="1" />
              <ellipse
                cx="560"
                cy="360"
                rx="485"
                ry="190"
                transform="rotate(-11 560 360)"
                stroke="currentColor"
                strokeOpacity="0.06"
                strokeWidth="1"
              />
              <circle cx="290" cy="240" r="3" fill="#B84634" fillOpacity="0.32" />
              <circle cx="855" cy="282" r="3.5" fill="#195451" fillOpacity="0.22" />
              <circle cx="784" cy="512" r="2.5" fill="#B84634" fillOpacity="0.26" />
            </svg>
          </div>

          <div className="relative z-10 max-w-[1200px] mx-auto px-5 sm:px-10">
            {/* Centered Hero Copy — Staggered 60ms Fade + 10px Rise (< 500ms total) */}
            <div className="max-w-[760px] mx-auto text-center">
              <p
                style={heroRevealStyle(0)}
                className={`${heroRevealClass} text-[13px] font-medium tracking-[0.04em] text-[#195451] mb-5`}
              >
                Google Drive photography galleries
              </p>

              <h1
                style={heroRevealStyle(1)}
                className={`${heroRevealClass} font-sans-display text-[40px] sm:text-[58px] lg:text-[66px] font-semibold leading-[1.06] tracking-[-0.03em] text-[#142D2B]`}
              >
                Deliver every story with{' '}
                <span className="font-serif-accent text-[46px] sm:text-[66px] lg:text-[74px] leading-[0.98] text-[#195451] font-normal">
                  effortless
                </span>{' '}
                editorial grace.
              </h1>

              <p
                style={heroRevealStyle(2)}
                className={`${heroRevealClass} mt-6 text-[16px] sm:text-[18px] leading-[1.65] text-[#3B5754] max-w-[580px] mx-auto`}
              >
                Turn any Google Drive folder into a quiet, branded client gallery in minutes.
                Built for photographers, wedding studios, and photobooth teams—with live auto-sync,
                instant QR cards, and original-resolution downloads.
              </p>

              <div
                style={heroRevealStyle(3)}
                className={`${heroRevealClass} mt-9 flex flex-wrap items-center justify-center gap-3.5`}
              >
                <Link
                  to={currentUser ? '/dashboard' : '/register'}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 text-[15px] font-medium bg-[#B84634] text-[#FFFAF6] rounded-full hover:bg-[#9E3929] shadow-sm transition-colors duration-200 whitespace-nowrap"
                >
                  {currentUser ? 'Open your dashboard' : 'Create your first gallery'}
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  to="/g/cebu-garden-wedding"
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-[15px] font-medium border border-[#195451]/30 bg-[#FAF6EE]/80 text-[#142D2B] rounded-full hover:border-[#195451] hover:bg-[#FAF6EE] transition-colors duration-200 whitespace-nowrap"
                >
                  View sample gallery
                </Link>
              </div>

              <p className="mt-6 text-[13px] text-[#3B5754]">{earlyAccessBanner}</p>
            </div>

            {/* Layered Gallery Preview — Main Frame Steady, Flanking Cards Drift Subtly */}
            <div className="relative mt-14 sm:mt-16 max-w-[1160px] mx-auto">
              {/* Left Floating Accent Card (Desktop parallax, simplified/hidden below xl so it never overlaps text) */}
              <aside
                aria-hidden="true"
                data-testid="hero-floating-left"
                className="hidden xl:block absolute left-0 top-16 z-20 w-[184px] bg-[#FAF6EE] border border-[#142D2B]/14 rounded-xl p-2.5 shadow-md shadow-[#142D2B]/8 will-change-transform"
                style={{ transform: 'translate3d(0, var(--pg-card-left-y, 0px), 0)' }}
              >
                <div className="aspect-[4/5] w-full overflow-hidden rounded-lg bg-[#E8DFCE]">
                  <img
                    src={weddingFloralImg}
                    alt="Fine-art floral centerpiece detail"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="mt-2.5 px-1 flex items-center justify-between text-[11px] text-[#3B5754]">
                  <span className="font-medium text-[#142D2B]">Auto-sync</span>
                  <span>Drive Viewer</span>
                </div>
              </aside>

              {/* Right Floating Accent Card (Desktop parallax at contrasting speed) */}
              <aside
                aria-hidden="true"
                data-testid="hero-floating-right"
                className="hidden xl:block absolute right-0 bottom-10 z-20 w-[190px] bg-[#195451] text-[#FFFAF6] border border-[#FFFAF6]/15 rounded-xl p-2.5 shadow-md shadow-[#142D2B]/14 will-change-transform"
                style={{ transform: 'translate3d(0, var(--pg-card-right-y, 0px), 0)' }}
              >
                <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#13413E]">
                  <img
                    src={debutPortraitImg}
                    alt="Evening portrait preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="mt-2.5 px-1 space-y-0.5">
                  <p className="text-[12px] font-medium text-[#FFFAF6]">Instant QR &amp; link</p>
                  <p className="text-[11px] text-[#E3DDD3]">Original files · No app</p>
                </div>
              </aside>

              {/* Steady Main Layered Gallery Preview */}
              <div
                data-testid="hero-main-preview"
                className="relative z-10 mx-auto max-w-[790px] bg-[#FAF6EE] border border-[#142D2B]/14 rounded-2xl shadow-lg shadow-[#142D2B]/8 overflow-hidden"
              >
                {/* Mini Client Gallery Top Bar */}
                <div className="bg-[#195451] text-[#FFFAF6] px-5 py-3 flex items-center justify-between gap-4 border-b border-[#FFFAF6]/12">
                  <span className="font-editorial text-[18px] tracking-tight text-[#FFFAF6]">
                    Paper Dreams Studio
                  </span>
                  <div className="flex items-center gap-4 text-[12px] text-[#E3DDD3]">
                    <span className="hidden sm:inline">Favorites (6)</span>
                    <span>Share</span>
                  </div>
                </div>

                {/* Mini Split Cover Inside Preview */}
                <div className="grid grid-cols-1 md:grid-cols-12 items-stretch border-b border-[#142D2B]/10">
                  <div className="md:col-span-5 p-6 sm:p-8 flex flex-col justify-center bg-[#F3ECDF]">
                    <p className="text-[12px] text-[#3B5754]">November 18, 2026 · Mactan, Cebu</p>
                    <p className="mt-2 font-editorial italic text-[30px] sm:text-[34px] leading-[1.05] text-[#142D2B]">
                      Isabella &amp; Mateo
                    </p>
                    <p className="mt-2.5 text-[13px] leading-relaxed text-[#3B5754]">
                      Garden ceremony and candlelit reception, synced directly from Google Drive.
                    </p>
                    <div className="mt-5 flex items-center gap-3">
                      <Link
                        to="/g/cebu-garden-wedding"
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-[12px] font-medium bg-[#B84634] text-[#FFFAF6] rounded-full hover:bg-[#9E3929] transition-colors duration-200 whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download collection
                      </Link>
                    </div>
                  </div>
                  <div className="md:col-span-7 min-h-[220px] sm:min-h-[280px] bg-[#E8DFCE] overflow-hidden">
                    <img
                      src={heroEditorialImg}
                      alt="Editorial couple portrait displayed inside the PaperGallery split cover"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>

                {/* Mini Chapter Strip & Quiet Thumbnail Strip */}
                <div className="px-5 py-3 bg-[#FAF6EE] border-b border-[#142D2B]/10 flex items-center justify-between gap-4 text-[12px]">
                  <div className="flex items-center gap-2 overflow-x-auto">
                    <span className="px-3 py-1 rounded-full bg-[#195451] text-[#FFFAF6] font-medium whitespace-nowrap">
                      All Photos
                    </span>
                    <span className="px-3 py-1 text-[#3B5754] whitespace-nowrap">Ceremony</span>
                    <span className="px-3 py-1 text-[#3B5754] whitespace-nowrap">Portraits</span>
                    <span className="px-3 py-1 text-[#3B5754] whitespace-nowrap">Reception</span>
                  </div>
                  <span className="hidden sm:inline text-[#3B5754] tabular-nums whitespace-nowrap">
                    48 originals
                  </span>
                </div>

                <div className="p-4 sm:p-5 bg-[#F3ECDF]/75 grid grid-cols-3 gap-3 sm:gap-4">
                  <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#E8DFCE]">
                    <img
                      src={weddingHeroImg}
                      alt="Garden wedding portrait"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#E8DFCE]">
                    <img
                      src={memoriesStillLifeImg}
                      alt="Printed gallery keepsakes"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#E8DFCE]">
                    <img
                      src={corporateGalaImg}
                      alt="Candlelit evening reception"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow Section — Deep Teal Band with Reveal-Once Stagger */}
        <section
          id="how-it-works"
          ref={workflowRef}
          data-testid="workflow-section"
          className="bg-[#195451] text-[#FFFAF6] py-20 sm:py-28 border-t border-[#FFFAF6]/12"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-10">
            <div
              className="max-w-2xl mb-14 transition-[opacity,transform] duration-300 ease-out"
              style={
                reducedMotion || workflowVisible
                  ? { opacity: 1, transform: 'translate3d(0, 0, 0)' }
                  : { opacity: 0, transform: 'translate3d(0, 12px, 0)' }
              }
            >
              <p className="text-[13px] font-medium tracking-[0.04em] text-[#E3DDD3] mb-3">
                How it works
              </p>
              <h2 className="font-sans-display text-[32px] sm:text-[44px] font-semibold leading-[1.1] tracking-[-0.025em] text-[#FFFAF6]">
                From Google Drive folder to{' '}
                <span className="font-serif-accent text-[38px] sm:text-[50px] font-normal text-[#F3ECDF]">
                  live client gallery
                </span>{' '}
                in minutes.
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 border-t border-[#FFFAF6]/18">
              {WORKFLOW_STEPS.map((step, idx) => (
                <article
                  key={step.number}
                  data-testid={`workflow-card-${step.number}`}
                  className={`pt-8 pb-4 transition-[opacity,transform] duration-300 ease-out ${
                    idx > 0 ? 'sm:border-t-0 lg:border-l border-[#FFFAF6]/16 lg:pl-8' : ''
                  } ${idx < WORKFLOW_STEPS.length - 1 ? 'lg:pr-8' : ''}`}
                  style={
                    reducedMotion || workflowVisible
                      ? {
                          opacity: 1,
                          transform: 'translate3d(0, 0, 0)',
                          transitionDelay: reducedMotion ? '0ms' : `${idx * 65}ms`,
                        }
                      : {
                          opacity: 0,
                          transform: 'translate3d(0, 12px, 0)',
                        }
                  }
                >
                  <span className="font-editorial italic text-[38px] leading-none text-[#F3ECDF]/70 block mb-5 tabular-nums">
                    {step.number}.
                  </span>
                  <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-[#FFFAF6] mb-2.5">
                    {step.title}
                  </h3>
                  <p className="text-[14px] leading-[1.7] text-[#E3DDD3]">{step.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Gallery Styles Showcase — Warm Cream Canvas */}
        <section id="styles" className="bg-[#F3ECDF] py-20 sm:py-28 border-t border-[#142D2B]/10">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-start">
              <div className="lg:col-span-5 space-y-5">
                <p className="text-[13px] font-medium tracking-[0.04em] text-[#195451]">
                  Curated layout systems
                </p>
                <h2 className="font-sans-display text-[32px] sm:text-[42px] font-semibold leading-[1.1] tracking-[-0.025em] text-[#142D2B]">
                  Four editorial layouts for{' '}
                  <span className="font-serif-accent text-[38px] sm:text-[48px] text-[#195451] font-normal">
                    every
                  </span>{' '}
                  occasion.
                </h2>
                <p className="text-[15px] leading-[1.7] text-[#3B5754]">
                  {currentShowcase.description}
                </p>

                <div
                  role="tablist"
                  aria-label="Gallery style previews"
                  className="grid grid-cols-2 gap-2.5 pt-2"
                >
                  {(Object.keys(STYLE_SHOWCASES) as ShowcaseStyle[]).map((styleKey) => {
                    const active = activeStyle === styleKey;
                    return (
                      <button
                        key={styleKey}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveStyle(styleKey)}
                        className={`px-4 py-3 text-left border rounded-xl transition-colors duration-200 cursor-pointer ${
                          active
                            ? 'bg-[#195451] text-[#FFFAF6] border-[#195451] shadow-xs'
                            : 'bg-[#FAF6EE] border-[#142D2B]/14 text-[#142D2B] hover:border-[#195451]/50'
                        }`}
                      >
                        <span className="block text-[14px] font-semibold">
                          {STYLE_SHOWCASES[styleKey].label}
                        </span>
                        <span
                          className={`block text-[12px] mt-0.5 ${
                            active ? 'text-[#E3DDD3]' : 'text-[#3B5754]'
                          }`}
                        >
                          {STYLE_SHOWCASES[styleKey].tagline}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2">
                  <Link
                    to="/g/cebu-garden-wedding"
                    className="inline-flex items-center gap-2 text-[14px] font-medium text-[#9E3929] underline underline-offset-4 hover:text-[#142D2B] transition-colors duration-150"
                  >
                    Explore the live sample gallery
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              {/* Right Visual Plate Preview */}
              <div className="lg:col-span-7">
                <div className="border border-[#142D2B]/14 bg-[#FAF6EE] p-4 sm:p-6 rounded-2xl shadow-sm">
                  <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#142D2B]/12 text-[12px] text-[#3B5754]">
                    <span className="font-medium text-[#142D2B]">
                      {currentShowcase.label} Layout Preview
                    </span>
                    <span>Responsive · Light &amp; Dark</span>
                  </div>
                  <div
                    key={activeStyle}
                    className={`grid grid-cols-2 gap-3 sm:gap-4 ${reducedMotion ? '' : 'pg-grid-switch'}`}
                  >
                    {currentShowcase.images.map((img, i) => (
                      <div
                        key={`${activeStyle}-${i}`}
                        className={`${img.span || 'col-span-1 aspect-[4/3]'} overflow-hidden rounded-lg bg-[#E8DFCE]`}
                      >
                        <img
                          src={img.src}
                          alt={img.alt}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-center"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section — Soft Warm Cream Surface */}
        <section id="features" className="bg-[#FAF6EE] py-20 sm:py-28 border-t border-[#142D2B]/10">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
              <div className="max-w-xl">
                <p className="text-[13px] font-medium tracking-[0.04em] text-[#195451] mb-3">
                  Studio-grade platform
                </p>
                <h2 className="font-sans-display text-[32px] sm:text-[42px] font-semibold leading-[1.1] tracking-[-0.025em] text-[#142D2B]">
                  Everything you need to deliver like a{' '}
                  <span className="font-serif-accent text-[38px] sm:text-[48px] text-[#195451] font-normal">
                    luxury
                  </span>{' '}
                  studio.
                </h2>
              </div>
              <p className="text-[15px] leading-[1.65] text-[#3B5754] max-w-sm">
                Keep your familiar Google Drive workflow while upgrading every client delivery into
                a calm, fast, mobile-first editorial experience.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#142D2B]/12">
              {FEATURES.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="p-7 sm:p-9 border-r border-b border-[#142D2B]/12 bg-[#FAF6EE] hover:bg-[#F3ECDF]/75 transition-colors duration-200"
                  >
                    <Icon className="w-5 h-5 text-[#195451] mb-5" strokeWidth={1.6} />
                    <h3 className="text-[16px] font-semibold text-[#142D2B] mb-2.5">
                      {item.title}
                    </h3>
                    <p className="text-[14px] leading-[1.7] text-[#3B5754]">{item.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Early Access Section — Warm Cream Canvas */}
        <section className="bg-[#F3ECDF] py-20 sm:py-24 border-t border-[#142D2B]/10">
          <div className="max-w-[1080px] mx-auto px-5 sm:px-10">
            <div className="bg-[#FAF6EE] border border-[#142D2B]/14 p-8 sm:p-12 rounded-2xl shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 space-y-4">
                <p className="text-[13px] font-medium tracking-[0.04em] text-[#9E3929]">
                  Early access
                </p>
                <h2 className="font-sans-display text-[30px] sm:text-[40px] font-semibold leading-[1.1] tracking-[-0.02em] text-[#142D2B]">
                  Full studio access,{' '}
                  <span className="font-serif-accent text-[36px] sm:text-[46px] text-[#195451] font-normal">
                    free
                  </span>{' '}
                  during early access.
                </h2>
                <p className="text-[15px] leading-[1.7] text-[#3B5754]">
                  Create your isolated photography workspace today with zero payment details
                  required. Every layout, branding control, QR print card, and analytics metric is
                  open while we grow alongside early studios.
                </p>
              </div>

              <div className="lg:col-span-5 space-y-5 lg:border-l lg:border-[#142D2B]/12 lg:pl-10">
                <ul className="space-y-2.5 text-[14px] text-[#142D2B]">
                  {[
                    'Isolated personal workspace & studio branding',
                    'Direct Google Drive Viewer-link sync & auto-updates',
                    'Editorial, Mosaic, Classic & 2×6 Photostrip layouts',
                    'Unlisted links, password protection & printable QR cards',
                    'Client favorites, visits & original-file downloads',
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#B84634] shrink-0 mt-1" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  to={currentUser ? '/dashboard' : '/register'}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 text-[14px] font-medium bg-[#B84634] text-[#FFFAF6] rounded-full hover:bg-[#9E3929] transition-colors duration-200"
                >
                  {currentUser ? 'Go to dashboard' : 'Create your first gallery'}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Section — Soft Cream Surface */}
        <section id="faq" className="bg-[#FAF6EE] py-20 sm:py-24 border-t border-[#142D2B]/10">
          <div className="max-w-[900px] mx-auto px-5 sm:px-10">
            <div className="mb-12">
              <p className="text-[13px] font-medium tracking-[0.04em] text-[#195451] mb-3">
                Frequently asked questions
              </p>
              <h2 className="font-sans-display text-[30px] sm:text-[40px] font-semibold leading-[1.1] tracking-[-0.02em] text-[#142D2B]">
                Thoughtful answers before you start.
              </h2>
            </div>

            <div className="border-t border-[#142D2B]/14 divide-y divide-[#142D2B]/14">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="py-5">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between gap-4 text-left cursor-pointer py-1"
                    >
                      <span className="text-[16px] font-medium text-[#142D2B]">{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#195451] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-3 text-[15px] leading-[1.7] text-[#3B5754] pr-8">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final Deep Teal CTA Band */}
        <section className="bg-[#195451] text-[#FFFAF6] py-20 sm:py-24 border-t border-[#FFFAF6]/12">
          <div className="max-w-[1000px] mx-auto px-5 sm:px-10 text-center space-y-5">
            <p className="text-[13px] font-medium tracking-[0.04em] text-[#E3DDD3]">
              Start in minutes
            </p>
            <h2 className="font-sans-display text-[34px] sm:text-[50px] font-semibold leading-[1.08] tracking-[-0.025em] text-[#FFFAF6] max-w-2xl mx-auto">
              Your photographs deserve a{' '}
              <span className="font-serif-accent text-[42px] sm:text-[58px] font-normal text-[#F3ECDF]">
                timeless
              </span>{' '}
              home.
            </h2>
            <p className="text-[15px] sm:text-[16px] leading-[1.7] text-[#E3DDD3] max-w-lg mx-auto">
              Register your studio account, connect your first Google Drive folder, and deliver an
              unforgettable client gallery today.
            </p>
            <div className="pt-4 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                to={currentUser ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 px-8 py-3.5 text-[15px] font-medium bg-[#B84634] text-[#FFFAF6] rounded-full hover:bg-[#9E3929] transition-colors duration-200 focus-visible:outline-[#FFFAF6]"
              >
                {currentUser ? 'Open dashboard' : 'Create your first gallery'}
                <ArrowRight className="w-4 h-4" />
              </Link>
              {!currentUser && (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-[15px] font-medium border border-[#FFFAF6]/35 text-[#FFFAF6] rounded-full hover:border-[#FFFAF6] hover:bg-[#FFFAF6]/10 transition-colors duration-200 focus-visible:outline-[#FFFAF6]"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Architectural Deep Teal Footer */}
      <footer className="border-t border-[#FFFAF6]/16 bg-[#13413E] text-[#E3DDD3]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-10 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-[#FFFAF6]/14">
            <div className="md:col-span-5">
              <p className="font-editorial text-[28px] leading-none text-[#FFFAF6]">{appName}</p>
              <p className="mt-3 text-[14px] leading-relaxed text-[#E3DDD3] max-w-sm">
                {publicSiteInfo.brandingTagline ||
                  'Editorial photography galleries powered directly by your Google Drive.'}
              </p>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-[14px]">
              <p className="text-[12px] font-semibold tracking-[0.04em] text-[#FFFAF6] mb-3">
                Product
              </p>
              <div>
                <a href="#how-it-works" className="hover:text-[#FFFAF6] transition-colors duration-150">
                  How It Works
                </a>
              </div>
              <div>
                <a href="#styles" className="hover:text-[#FFFAF6] transition-colors duration-150">
                  Gallery Styles
                </a>
              </div>
              <div>
                <a href="#features" className="hover:text-[#FFFAF6] transition-colors duration-150">
                  Features
                </a>
              </div>
              <div>
                <Link
                  to="/g/cebu-garden-wedding"
                  className="hover:text-[#FFFAF6] transition-colors duration-150"
                >
                  Sample Gallery
                </Link>
              </div>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-[14px]">
              <p className="text-[12px] font-semibold tracking-[0.04em] text-[#FFFAF6] mb-3">
                Support &amp; Legal
              </p>
              <div>
                <a
                  href={`mailto:${supportEmail}`}
                  className="inline-flex items-center gap-2 hover:text-[#FFFAF6] transition-colors duration-150"
                >
                  <Mail className="w-4 h-4 text-[#E3DDD3]" />
                  {supportEmail}
                </a>
              </div>
              <div className="flex items-center gap-5 pt-2 text-[13px]">
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="hover:text-[#FFFAF6] underline underline-offset-4 cursor-pointer"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="hover:text-[#FFFAF6] underline underline-offset-4 cursor-pointer"
                >
                  Terms of Service
                </button>
              </div>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[13px] text-[#E3DDD3]/85">
            <p>
              © {new Date().getFullYear()} {appName}. All rights reserved.
            </p>
            <p>Self-service photography delivery for modern studios.</p>
          </div>
        </div>
      </footer>

      {/* Privacy Policy / Terms Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 bg-[#142D2B]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
        >
          <div className="bg-[#F3ECDF] text-[#142D2B] border border-[#142D2B]/16 rounded-2xl max-w-xl w-full max-h-[85vh] flex flex-col shadow-xl">
            <div className="px-6 py-5 border-b border-[#142D2B]/14 flex items-center justify-between">
              <div>
                <p className="text-[12px] font-medium text-[#9E3929]">{appName} Legal Summary</p>
                <h2 id="legal-modal-title" className="font-editorial text-3xl mt-0.5 text-[#142D2B]">
                  {legalModal === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#3B5754] hover:text-[#142D2B] hover:bg-[#142D2B]/8 cursor-pointer transition-colors duration-150"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 overflow-y-auto space-y-4 text-[14px] leading-relaxed text-[#3B5754]">
              {legalModal === 'privacy' ? (
                <>
                  <p>
                    {appName} stores only the account profile, studio branding preferences, and
                    gallery metadata required to authenticate creators and present galleries from
                    your connected Google Drive folders.
                  </p>
                  <p>
                    Every creator workspace is strictly isolated by user ID. Original photography
                    files remain in your Google Drive and are accessed read-only.
                  </p>
                  <p>
                    For privacy questions or account deletion requests, email{' '}
                    <a href={`mailto:${supportEmail}`} className="underline text-[#142D2B]">
                      {supportEmail}
                    </a>
                    .
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Creators are responsible for ensuring they hold the rights and permissions to
                    connect Google Drive folders and publish photographs to their clients via{' '}
                    {appName}.
                  </p>
                  <p>
                    Unlisted gallery links may be opened by anyone possessing the link or QR code.
                    Use Password-Protected or Private access modes for sensitive client collections.
                  </p>
                  <p>
                    Questions about platform policies can be directed to{' '}
                    <a href={`mailto:${supportEmail}`} className="underline text-[#142D2B]">
                      {supportEmail}
                    </a>
                    .
                  </p>
                </>
              )}
            </div>
            <div className="px-6 py-4 border-t border-[#142D2B]/14 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-6 py-2.5 text-[13px] font-medium bg-[#195451] text-[#FFFAF6] rounded-full hover:bg-[#13413E] transition-colors duration-150 cursor-pointer"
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
