import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PiclayaLogo } from '../PiclayaLogo';

export function AuthHeader() {
  return (
    <header className="w-full bg-white border-b border-[#E7E5EF] shrink-0">
      <div className="w-full max-w-[1600px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link
          to="/"
          aria-label="Piclaya home"
          className="inline-flex items-center min-h-[44px] shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-[#7020F8] focus-visible:outline-offset-2"
        >
          <PiclayaLogo variant="full" tone="light" size="md" />
        </Link>

        <Link
          to="/"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -mr-2 text-[14px] font-medium text-[#53535F] hover:text-[#111114] transition-colors duration-200 whitespace-nowrap shrink-0 rounded-lg"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
          <span>Back to home</span>
        </Link>
      </div>
    </header>
  );
}
