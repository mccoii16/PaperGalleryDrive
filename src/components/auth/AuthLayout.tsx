import React from 'react';
import { AuthHeader } from './AuthHeader';
import { AuthGalleryPreview } from './AuthGalleryPreview';

export interface AuthLayoutProps {
  title: string;
  description: string;
  children: React.ReactNode;
}

export function AuthLayout({ title, description, children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-white text-[#111114] flex flex-col overflow-x-clip">
      <AuthHeader />

      <main className="flex-1 w-full max-w-[1600px] mx-auto flex flex-col min-[900px]:flex-row">
        {/* Left Authentication Form Section (~42% on desktop) */}
        <section
          aria-labelledby="auth-page-heading"
          className="w-full min-[900px]:w-[42%] flex flex-col justify-center px-5 sm:px-8 min-[900px]:px-10 xl:px-14 py-7 sm:py-9 min-[900px]:py-8"
        >
          <div className="pc-auth-form-in w-full max-w-[460px] mx-auto">
            <h1
              id="auth-page-heading"
              className="text-[30px] sm:text-[34px] font-bold tracking-[-0.04em] leading-[1.12] text-[#111114]"
            >
              {title}
            </h1>
            <p className="mt-2 text-[15px] sm:text-[15.5px] leading-[1.55] text-[#53535F]">
              {description}
            </p>

            <div className="mt-6">{children}</div>
          </div>
        </section>

        {/* Right Product Showcase Section (~58% on desktop, hidden below 900px) */}
        <div className="hidden min-[900px]:flex min-[900px]:w-[58%] items-center p-5 lg:p-6 xl:p-7">
          <AuthGalleryPreview />
        </div>
      </main>
    </div>
  );
}
