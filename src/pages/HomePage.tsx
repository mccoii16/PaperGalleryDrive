import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { usePrefersReducedMotion } from '../hooks/useMotion';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { Navbar } from '../components/home/Navbar';
import { HeroSection } from '../components/home/HeroSection';
import { HowItWorks } from '../components/home/HowItWorks';
import { GalleryStyleShowcase } from '../components/home/GalleryStyleShowcase';
import { FeatureShowcase } from '../components/home/FeatureShowcase';
import { UseCases } from '../components/home/UseCases';
import { PricingSection } from '../components/PricingSection';
import { FAQSection } from '../components/home/FAQSection';
import { FinalCTA } from '../components/home/FinalCTA';
import { Footer } from '../components/home/Footer';
import {
  getPublicBetaBannerText,
  getPublicTermsAccessCopy,
  resolvePublicBetaMode,
  resolveShowPublicPricing,
} from '../config/publicSiteFlags';

export function HomePage({ legalModal }: { legalModal?: 'privacy' | 'terms' }) {
  const { currentUser, publicSiteInfo } = useApp();
  const navigate = useNavigate();
  const closeLegal = () => navigate('/', { replace: true });
  const legalCloseRef = useRef<HTMLButtonElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useAccessibleDialog(Boolean(legalModal), closeLegal, legalCloseRef);

  useEffect(() => {
    document.title = legalModal
      ? (legalModal === 'privacy' ? 'Privacy Policy · Piclaya' : 'Terms of Service · Piclaya')
      : 'Piclaya — Turn Google Drive Folders Into Photo Galleries';
  }, [legalModal]);

  const isSignedIn = Boolean(currentUser);
  const supportEmail = publicSiteInfo.supportEmail || '';
  const featuredSlug = publicSiteInfo.featuredSampleGallerySlug || 'cebu-garden-wedding';
  const demoGalleryPath = `/g/${encodeURIComponent(featuredSlug)}`;
  const sampleGalleries = publicSiteInfo.sampleGalleries || [];
  const publicBetaEnabled = resolvePublicBetaMode(publicSiteInfo.earlyAccessEnabled);
  const showPublicPricing = resolveShowPublicPricing(publicSiteInfo.earlyAccessEnabled);
  const betaBannerText = getPublicBetaBannerText(publicSiteInfo.earlyAccessBannerText);

  return (
    <div id="top" className="min-h-screen bg-[#FAF9FF] text-[#111114] overflow-x-clip">
      <Navbar />

      <main>
        <HeroSection
          isSignedIn={isSignedIn}
          reducedMotion={reducedMotion}
          demoGalleryPath={demoGalleryPath}
          publicBetaEnabled={publicBetaEnabled}
          betaBannerText={betaBannerText}
        />
        <HowItWorks reducedMotion={reducedMotion} />
        <GalleryStyleShowcase
          reducedMotion={reducedMotion}
          demoGalleryPath={demoGalleryPath}
          sampleGalleries={sampleGalleries}
        />
        <FeatureShowcase />
        <UseCases />
        <PricingSection
          reducedMotion={reducedMotion}
          isSignedIn={isSignedIn}
          showPublicPricing={showPublicPricing}
        />
        <FAQSection reducedMotion={reducedMotion} showPublicPricing={showPublicPricing} />
        <FinalCTA isSignedIn={isSignedIn} demoGalleryPath={demoGalleryPath} />
      </main>

      <Footer
        supportEmail={supportEmail}
        demoGalleryPath={demoGalleryPath}
        showPublicPricing={showPublicPricing}
      />

      {/* Accessible Legal Modal */}
      {legalModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101014]/60 backdrop-blur-xs"
          onClick={closeLegal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white border border-[#E7E5EF] shadow-2xl p-6 sm:p-8 text-[#111114]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#7020F8]">
                  Piclaya Legal
                </p>
                <h2
                  id="legal-modal-title"
                  className="mt-1 text-[22px] font-bold tracking-[-0.025em] text-[#111114]"
                >
                  {legalModal === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
                </h2>
              </div>
              <button
                ref={legalCloseRef}
                type="button"
                onClick={closeLegal}
                aria-label="Close legal dialog"
                className="w-9 h-9 rounded-lg border border-[#E7E5EF] text-[#53535F] hover:text-[#111114] hover:border-[#111114]/30 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3.5 text-[14px] leading-[1.68] text-[#53535F]">
              {legalModal === 'privacy' ? (
                <>
                  <p>
                    Piclaya connects to Google Drive folders you explicitly link so your clients can
                    view and download photographs without duplicate storage uploads. Your original
                    files stay in your Google Drive account.
                  </p>
                  <p>
                    We store only your account details, gallery design settings, chapter metadata,
                    and client favorite selections needed to render your galleries. Gallery
                    passwords are stored using one-way server-side cryptographic hashes.
                  </p>
                  {supportEmail && (
                    <p>
                      For data or account deletion requests, email{' '}
                      <a
                        href={`mailto:${supportEmail}`}
                        className="text-[#7020F8] font-medium underline underline-offset-4"
                      >
                        {supportEmail}
                      </a>
                      .
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p>
                    By using Piclaya, you confirm that you have the right to publish and share the
                    photographs inside any Google Drive folder you connect.
                  </p>
                  <p>
                    You retain full ownership of your photography at all times. You may unpublish,
                    archive, password-protect, or disconnect any gallery from your dashboard at any
                    time.
                  </p>
                  <p>{getPublicTermsAccessCopy(showPublicPricing)}</p>
                </>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={closeLegal}
                className="min-h-[40px] px-5 py-2 rounded-[10px] bg-[#111114] text-white text-[13.5px] font-semibold hover:bg-[#23232A] transition-colors cursor-pointer"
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
