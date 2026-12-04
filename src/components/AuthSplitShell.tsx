import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';
import authEditorialImg from '../assets/images/auth_split_editorial_1796365500622.jpg';

interface AuthSplitShellProps {
  eyebrow?: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthSplitShell({
  eyebrow = 'PRIVATE CLIENT PORTAL',
  title,
  subtitle,
  children,
  footer,
}: AuthSplitShellProps) {
  const { publicSiteInfo } = useApp();

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#171717] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Form Column */}
      <div className="lg:col-span-6 xl:col-span-6 flex flex-col justify-between px-6 sm:px-12 py-6 sm:py-8">
        <div className="flex items-center justify-between">
          <Link to="/" className="group flex flex-col">
            <span className="font-editorial text-[25px] leading-none tracking-[-0.02em] text-[#171717]">
              {publicSiteInfo.logoText || 'PaperGallery'}
            </span>
            <span className="mt-1 text-[10px] uppercase tracking-[0.22em] text-[#6A625A]">
              By {publicSiteInfo.businessName || 'Paper Dreams Cebu'}
            </span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[12px] text-[#6A625A] hover:text-[#171717] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Home
          </Link>
        </div>

        <div className="w-full max-w-[420px] mx-auto my-6 sm:my-8">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#6A625A] mb-2.5">{eyebrow}</p>
          <h1 className="font-editorial text-[36px] sm:text-[42px] font-normal leading-[1.06] tracking-[-0.02em] text-[#171717]">
            {title}
          </h1>
          <p className="mt-2.5 text-[14px] leading-relaxed text-[#4E4842]">{subtitle}</p>

          <div className="mt-6">{children}</div>

          {footer && <div className="mt-6 pt-5 border-t border-[#E4E0DA]">{footer}</div>}
        </div>

        <p className="text-[11px] text-[#6A625A]">
          Private galleries. Original-quality photographs. Your memories, always yours.
        </p>
      </div>

      {/* Right Full-Bleed Editorial Photo Panel (Desktop Only, Sticky Viewport Height) */}
      <div className="hidden lg:block lg:col-span-6 xl:col-span-6 lg:sticky lg:top-0 lg:h-screen relative bg-[#171717] overflow-hidden">
        <img
          src={authEditorialImg}
          alt="Monochrome editorial celebration photograph by Paper Dreams Cebu"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/15" />
        <div className="relative h-full flex flex-col justify-end p-12 xl:p-16 text-[#F7F6F2]">
          <div className="w-10 h-[1px] bg-[#D9B7C0] mb-5" aria-hidden="true" />
          <p className="font-editorial text-[30px] leading-[1.2] max-w-md font-normal">
            Every photograph, preserved privately in original studio quality.
          </p>
          <p className="mt-3 text-[11px] uppercase tracking-[0.22em] text-[#D4CEC6]">
            {publicSiteInfo.businessName || 'Paper Dreams Cebu'}
          </p>
        </div>
      </div>
    </div>
  );
}
