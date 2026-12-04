import React, { useEffect, useState } from 'react';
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

  useEffect(() => {
    document.title = `${publicSiteInfo.appName || 'PaperGallery'} — Beautiful Galleries from Google Drive`;
  }, [publicSiteInfo.appName]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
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

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#171717] selection:bg-[#D9B7C0]/45 selection:text-[#171717]">
      {/* Sticky Architectural Navigation */}
      <header
        className={`sticky top-0 z-40 transition-colors duration-300 ${
          scrolled
            ? 'bg-[#F7F6F2]/95 backdrop-blur-md border-b border-[#E4E0DA]'
            : 'bg-[#F7F6F2] border-b border-transparent'
        }`}
      >
        <div className="max-w-[1360px] mx-auto px-6 sm:px-10 h-20 flex items-center justify-between gap-6">
          {/* Brand Wordmark */}
          <Link to="/" className="group flex flex-col shrink-0">
            <span className="font-editorial text-[26px] leading-none tracking-[-0.02em] text-[#171717]">
              {appName}
            </span>
            <span className="mt-1 text-[10px] uppercase tracking-[0.22em] text-[#6A625A] group-hover:text-[#171717] transition-colors">
              Drive-Powered Galleries
            </span>
          </Link>

          {/* Center Navigation */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-8 text-[13px] tracking-[0.02em] text-[#4E4842]"
          >
            <a href="#features" className="hover:text-[#171717] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#171717] transition-colors">
              How It Works
            </a>
            <a href="#styles" className="hover:text-[#171717] transition-colors">
              Gallery Styles
            </a>
            <a href="#faq" className="hover:text-[#171717] transition-colors">
              FAQ
            </a>
          </nav>

          {/* Right Auth / Workspace Actions */}
          <div className="hidden md:flex items-center gap-4 shrink-0">
            {!authReady ? (
              <div className="h-9 w-36 bg-[#E4E0DA]/60 rounded-[4px]" aria-hidden="true" />
            ) : currentUser ? (
              <>
                {isSuperAdmin && (
                  <Link
                    to="/super-admin"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-medium border border-[#B5A89B] text-[#171717] rounded-[4px] hover:border-[#171717] transition-colors"
                  >
                    <Shield className="w-3.5 h-3.5 text-[#7A3E48]" />
                    Super Admin
                  </Link>
                )}
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] transition-colors"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  Dashboard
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
                            {userProfile?.fullName || currentUser.displayName || 'Creator Account'}
                          </p>
                          <p className="text-[11px] text-[#6A625A] truncate mt-0.5">
                            {currentUser.email}
                          </p>
                        </div>
                        <Link
                          to="/dashboard"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] text-[#171717] hover:bg-[#EFECE6]"
                        >
                          <LayoutDashboard className="w-3.5 h-3.5 text-[#6A625A]" />
                          Studio Dashboard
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
                  to="/register"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] transition-colors"
                >
                  Get Started Free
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
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 border-b border-[#E4E0DA]/70"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 border-b border-[#E4E0DA]/70"
              >
                How It Works
              </a>
              <a
                href="#styles"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 border-b border-[#E4E0DA]/70"
              >
                Gallery Styles
              </a>
              <a
                href="#faq"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 border-b border-[#E4E0DA]/70"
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
                    className="w-full text-center px-5 py-3 text-[14px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px]"
                  >
                    Open Dashboard
                  </Link>
                  {isSuperAdmin && (
                    <Link
                      to="/super-admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full text-center px-5 py-3 text-[14px] font-medium border border-[#171717] text-[#171717] rounded-[4px]"
                    >
                      Super Admin Console
                    </Link>
                  )}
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
                      className="text-[13px] text-[#7A3E48] font-medium cursor-pointer"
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
                    className="w-full text-center px-5 py-3 text-[14px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px]"
                  >
                    Start Creating for Free
                  </Link>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full text-center px-4 py-2.5 text-[13px] font-medium border border-[#E4E0DA] text-[#171717] rounded-[4px]"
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
        {/* Hero Section — Editorial Split SaaS Composition */}
        <section className="max-w-[1360px] mx-auto px-6 sm:px-10 pt-8 pb-20 lg:pt-12 lg:pb-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-[#6A625A] mb-6">
                GOOGLE DRIVE PHOTOGRAPHY GALLERIES
              </p>

              <h1 className="font-editorial text-[50px] sm:text-[64px] xl:text-[74px] font-normal leading-[0.98] tracking-[-0.025em] text-[#171717]">
                Beautiful galleries.
                <br />
                <span className="italic font-normal">Effortless</span> delivery.
              </h1>

              <p className="mt-7 text-[15px] sm:text-[16px] leading-[1.75] text-[#4E4842] max-w-[510px]">
                Turn any Google Drive folder into a refined, branded client gallery in minutes.
                Built for photographers, wedding studios, and photobooth teams—with instant QR
                sharing, original-resolution downloads, and zero file re-uploading.
              </p>

              <div className="mt-10 flex flex-wrap items-center gap-4">
                <Link
                  to={currentUser ? '/dashboard' : '/register'}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 text-[13px] font-medium tracking-[0.03em] bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] transition-colors"
                >
                  {currentUser ? 'Open Your Dashboard' : 'Start Creating for Free'}
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  to="/g/cebu-garden-wedding"
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-[13px] font-medium tracking-[0.03em] border border-[#B5A89B] text-[#171717] rounded-[4px] hover:border-[#171717] transition-colors"
                >
                  View Sample Gallery
                </Link>
              </div>

              <div className="mt-12 pt-6 border-t border-[#E4E0DA] max-w-[510px]">
                <p className="text-[12px] tracking-[0.02em] text-[#6A625A] flex items-center gap-2.5">
                  <span className="inline-block w-5 h-[1px] bg-[#D9B7C0] shrink-0" aria-hidden="true" />
                  {earlyAccessBanner}
                </p>
              </div>
            </div>

            {/* Right Photographic Plate */}
            <div className="lg:col-span-6">
              <div className="relative lg:pl-6">
                <figure className="relative bg-[#EFECE6] p-3 sm:p-4 border border-[#E4E0DA] rounded-[4px]">
                  <div className="overflow-hidden aspect-[4/5] sm:aspect-[4/4.6] lg:aspect-[4/4.7] max-h-[640px] w-full bg-[#E4E0DA]">
                    <img
                      src={heroEditorialImg}
                      alt="Editorial couple portrait displayed in a warm sunlight courtyard"
                      className="w-full h-full object-cover object-center transition-transform duration-700 hover:scale-[1.015]"
                    />
                  </div>
                  <figcaption className="mt-3.5 flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-[#6A625A]">
                    <span>Synced directly from Google Drive</span>
                    <span className="text-[#9A8E82]">Original Resolution</span>
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </section>

        {/* Section 1 — Built for Photographers & Event Studios (Features) */}
        <section id="features" className="border-t border-[#E4E0DA] bg-[#F7F6F2] py-24 lg:py-32">
          <div className="max-w-[1360px] mx-auto px-6 sm:px-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-16">
              <div className="max-w-xl">
                <p className="text-[11px] uppercase tracking-[0.24em] text-[#6A625A] mb-4">
                  STUDIO-GRADE PLATFORM
                </p>
                <h2 className="font-editorial text-[38px] sm:text-[48px] font-normal leading-[1.08] tracking-[-0.02em] text-[#171717]">
                  Everything you need to deliver like a luxury studio.
                </h2>
              </div>
              <p className="text-[14px] leading-[1.7] text-[#6A625A] max-w-sm">
                Keep your familiar Google Drive workflow while upgrading every client delivery into
                a calm, fast, mobile-first editorial experience.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#E4E0DA]">
              {FEATURES.map((item) => {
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

        {/* Section 2 — How It Works (4 Steps) */}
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
                From Google Drive folder to live client gallery in minutes.
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-0 border-t border-[#E4E0DA]">
              {WORKFLOW_STEPS.map((step, idx) => (
                <div
                  key={step.number}
                  className={`pt-10 pb-8 lg:pb-4 ${
                    idx > 0 ? 'border-t sm:border-t-0 lg:border-l border-[#E4E0DA] lg:pl-8' : ''
                  } ${idx < WORKFLOW_STEPS.length - 1 ? 'lg:pr-8' : ''}`}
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

        {/* Section 3 — Interactive Gallery Styles Showcase */}
        <section id="styles" className="border-t border-[#E4E0DA] bg-[#F7F6F2] py-24 lg:py-32">
          <div className="max-w-[1360px] mx-auto px-6 sm:px-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
              <div className="lg:col-span-5 space-y-6">
                <p className="text-[11px] uppercase tracking-[0.24em] text-[#6A625A]">
                  CURATED LAYOUT SYSTEMS
                </p>
                <h2 className="font-editorial text-[38px] sm:text-[48px] font-normal leading-[1.06] tracking-[-0.02em] text-[#171717]">
                  Four editorial layouts for every kind of event.
                </h2>
                <p className="text-[15px] leading-[1.8] text-[#4E4842]">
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
                        className={`px-4 py-3 text-left border rounded-[4px] transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#171717] text-[#F7F6F2] border-[#171717]'
                            : 'bg-white border-[#E4E0DA] text-[#171717] hover:border-[#B5A89B]'
                        }`}
                      >
                        <span className="block text-[13px] font-medium">
                          {STYLE_SHOWCASES[styleKey].label}
                        </span>
                        <span
                          className={`block text-[11px] mt-0.5 ${
                            active ? 'text-[#C8C1B8]' : 'text-[#6A625A]'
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
                    className="inline-flex items-center gap-2 text-[13px] font-medium text-[#171717] underline underline-offset-4 hover:text-[#7A3E48] transition-colors"
                  >
                    Explore an interactive live sample gallery
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {/* Right Visual Plate Preview */}
              <div className="lg:col-span-7">
                <div className="border border-[#E4E0DA] bg-[#EFECE6] p-4 sm:p-6 rounded-[4px]">
                  <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#E4E0DA] text-[11px] uppercase tracking-[0.2em] text-[#6A625A]">
                    <span>{currentShowcase.label} Layout Preview</span>
                    <span>Responsive · Light &amp; Dark</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    {currentShowcase.images.map((img, i) => (
                      <div
                        key={`${activeStyle}-${i}`}
                        className={`${img.span || 'col-span-1 aspect-[4/3]'} overflow-hidden bg-[#E4E0DA]`}
                      >
                        <img
                          src={img.src}
                          alt={img.alt}
                          loading="lazy"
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

        {/* Section 4 — Early Access */}
        <section className="border-t border-[#E4E0DA] bg-[#EFECE6]/55 py-24 lg:py-28">
          <div className="max-w-[1100px] mx-auto px-6 sm:px-10">
            <div className="bg-[#F7F6F2] border border-[#E4E0DA] p-8 sm:p-12 lg:p-14 rounded-[4px] grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 space-y-4">
                <p className="text-[11px] uppercase tracking-[0.24em] text-[#7A3E48]">
                  EARLY ACCESS
                </p>
                <h2 className="font-editorial text-[36px] sm:text-[46px] font-normal leading-[1.08] text-[#171717]">
                  Full studio access, free during early access.
                </h2>
                <p className="text-[14px] leading-[1.75] text-[#4E4842]">
                  Create your isolated photography workspace today with zero payment details
                  required. Every layout, branding control, QR print card, and analytics metric is
                  open while we grow alongside early studios.
                </p>
              </div>

              <div className="lg:col-span-5 space-y-5 lg:border-l lg:border-[#E4E0DA] lg:pl-10">
                <ul className="space-y-2.5 text-[13px] text-[#4E4842]">
                  {[
                    'Isolated personal workspace & studio branding',
                    'Direct Google Drive folder verification & sync',
                    'Editorial, Mosaic, Classic & 2×6 Photostrip layouts',
                    'Unlisted links, password protection & printable QR cards',
                    'Client favorites, visits & original-file downloads',
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#7A3E48] shrink-0 mt-0.5" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  to={currentUser ? '/dashboard' : '/register'}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 text-[13px] font-medium bg-[#171717] text-[#F7F6F2] rounded-[4px] hover:bg-[#2B2927] transition-colors"
                >
                  {currentUser ? 'Go to Dashboard' : 'Create Your Free Account'}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5 — Frequently Asked Questions */}
        <section id="faq" className="border-t border-[#E4E0DA] bg-[#F7F6F2] py-24 lg:py-28">
          <div className="max-w-[960px] mx-auto px-6 sm:px-10">
            <div className="mb-12">
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#6A625A] mb-3">
                FREQUENTLY ASKED QUESTIONS
              </p>
              <h2 className="font-editorial text-[38px] sm:text-[46px] font-normal leading-[1.08] text-[#171717]">
                Thoughtful answers before you start.
              </h2>
            </div>

            <div className="border-t border-[#E4E0DA] divide-y divide-[#E4E0DA]">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="py-5">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-[#171717]">{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#6A625A] shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-3 text-[14px] leading-[1.75] text-[#4E4842] pr-8">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 6 — Final Editorial Dark CTA */}
        <section className="bg-[#171717] text-[#F7F6F2] py-24 lg:py-28">
          <div className="max-w-[1160px] mx-auto px-6 sm:px-10 text-center space-y-6">
            <p className="text-[11px] uppercase tracking-[0.26em] text-[#B5A89B]">
              START IN MINUTES
            </p>
            <h2 className="font-editorial text-[44px] sm:text-[60px] font-normal leading-[1.04] tracking-[-0.02em] text-[#F7F6F2] max-w-2xl mx-auto">
              Your photographs deserve a beautiful home.
            </h2>
            <p className="text-[15px] leading-[1.75] text-[#C8C1B8] max-w-lg mx-auto">
              Register your studio account, connect your first Google Drive folder, and share an
              unforgettable client gallery today.
            </p>
            <div className="pt-4 flex flex-wrap items-center justify-center gap-4">
              <Link
                to={currentUser ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 px-8 py-3.5 text-[13px] font-medium bg-[#F7F6F2] text-[#171717] rounded-[4px] hover:bg-[#E4E0DA] transition-colors"
              >
                {currentUser ? 'Open Dashboard' : 'Start Creating for Free'}
                <ArrowRight className="w-4 h-4" />
              </Link>
              {!currentUser && (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-[13px] font-medium border border-[#B5A89B]/60 text-[#F7F6F2] rounded-[4px] hover:border-[#F7F6F2] transition-colors"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Architectural Footer */}
      <footer className="border-t border-[#E4E0DA] bg-[#F7F6F2] text-[#4E4842]">
        <div className="max-w-[1360px] mx-auto px-6 sm:px-10 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#E4E0DA]">
            <div className="md:col-span-5">
              <p className="font-editorial text-[26px] leading-none text-[#171717]">{appName}</p>
              <p className="mt-1.5 text-[11px] uppercase tracking-[0.22em] text-[#6A625A]">
                Google Drive Photography Galleries
              </p>
              <p className="mt-4 text-[13px] leading-relaxed text-[#6A625A] max-w-sm">
                {publicSiteInfo.brandingTagline ||
                  'Editorial photography galleries powered directly by your Google Drive.'}
              </p>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-[13px]">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#171717] font-medium mb-3">
                Product
              </p>
              <div>
                <a href="#features" className="hover:text-[#171717] transition-colors">
                  Features
                </a>
              </div>
              <div>
                <a href="#how-it-works" className="hover:text-[#171717] transition-colors">
                  How It Works
                </a>
              </div>
              <div>
                <a href="#styles" className="hover:text-[#171717] transition-colors">
                  Gallery Styles
                </a>
              </div>
              <div>
                <Link to="/g/cebu-garden-wedding" className="hover:text-[#171717] transition-colors">
                  Sample Gallery
                </Link>
              </div>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-[13px]">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#171717] font-medium mb-3">
                Support &amp; Legal
              </p>
              <div>
                <a
                  href={`mailto:${supportEmail}`}
                  className="inline-flex items-center gap-2 hover:text-[#171717] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-[#6A625A]" />
                  {supportEmail}
                </a>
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
                  Terms of Service
                </button>
              </div>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12px] text-[#6A625A]">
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
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
        >
          <div className="bg-[#F7F6F2] text-[#171717] border border-[#E4E0DA] rounded-[4px] max-w-xl w-full max-h-[85vh] flex flex-col shadow-xl">
            <div className="px-6 py-5 border-b border-[#E4E0DA] flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#7A3E48]">
                  {appName} Legal Summary
                </p>
                <h2 id="legal-modal-title" className="font-editorial text-2xl mt-0.5">
                  {legalModal === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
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
                    {appName} stores only the account profile, studio branding preferences, and
                    gallery metadata required to authenticate creators and present galleries from
                    your authorized Google Drive folders.
                  </p>
                  <p>
                    Every creator workspace is strictly isolated by user ID. Original photography
                    files remain in your Google Drive and are accessed read-only after folder
                    ownership verification.
                  </p>
                  <p>
                    For privacy questions or account deletion requests, email{' '}
                    <a href={`mailto:${supportEmail}`} className="underline text-[#171717]">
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
                    <a href={`mailto:${supportEmail}`} className="underline text-[#171717]">
                      {supportEmail}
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
