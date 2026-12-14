import React from 'react';
import { Link } from 'react-router-dom';
import { PiclayaLogo } from '../PiclayaLogo';
import { getPublicPricingNavLabel, SHOW_PUBLIC_PRICING } from '../../config/publicSiteFlags';

interface FooterProps {
  supportEmail?: string;
  demoGalleryPath?: string;
  showPublicPricing?: boolean;
}

export function Footer({
  supportEmail,
  demoGalleryPath = '/g/cebu-garden-wedding',
  showPublicPricing = SHOW_PUBLIC_PRICING,
}: FooterProps) {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      data-testid="homepage-footer"
      className="bg-white text-[#111114] border-t border-[#E7E5EF] pt-16 pb-12 px-5 sm:px-8"
    >
      <div className="max-w-[1220px] mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#E7E5EF]">
          {/* Brand Column */}
          <div className="md:col-span-5 max-w-sm">
            <Link to="/" className="inline-flex items-center">
              <PiclayaLogo variant="full" tone="light" size="md" />
            </Link>
            <p className="mt-4 text-[14px] leading-[1.65] text-[#53535F]">
              Turn Google Drive folders into professional photo galleries.
            </p>
          </div>

          {/* Product Column */}
          <div className="md:col-span-2">
            <h3 className="text-[13px] font-semibold text-[#111114]">Product</h3>
            <ul className="mt-4 space-y-2.5 text-[14px] text-[#53535F]">
              <li>
                <a href="#how-it-works" className="hover:text-[#111114] transition-colors">
                  How it works
                </a>
              </li>
              <li>
                <a href="#gallery-styles" className="hover:text-[#111114] transition-colors">
                  Gallery preview
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-[#111114] transition-colors">
                  Features
                </a>
              </li>
              <li>
                <a href="#pricing" className="hover:text-[#111114] transition-colors">
                  {getPublicPricingNavLabel(showPublicPricing)}
                </a>
              </li>
            </ul>
          </div>

          {/* Resources Column */}
          <div className="md:col-span-3">
            <h3 className="text-[13px] font-semibold text-[#111114]">Resources</h3>
            <ul className="mt-4 space-y-2.5 text-[14px] text-[#53535F]">
              <li>
                <a
                  href={demoGalleryPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#111114] transition-colors"
                >
                  Sample gallery
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-[#111114] transition-colors">
                  FAQ
                </a>
              </li>
              {supportEmail && (
                <li>
                  <a
                    href={`mailto:${supportEmail}`}
                    className="hover:text-[#111114] transition-colors"
                  >
                    Contact
                  </a>
                </li>
              )}
            </ul>
          </div>

          {/* Legal Column */}
          <div className="md:col-span-2">
            <h3 className="text-[13px] font-semibold text-[#111114]">Legal</h3>
            <ul className="mt-4 space-y-2.5 text-[14px] text-[#53535F]">
              <li>
                <Link
                  to="/privacy"
                  className="hover:text-[#111114] transition-colors cursor-pointer"
                >
                  Privacy policy
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className="hover:text-[#111114] transition-colors cursor-pointer"
                >
                  Terms of service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright Row */}
        <div className="pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-[#747480]">
          <p>© {currentYear} Piclaya. All rights reserved.</p>
          <p>Powered by your own Google Drive folders.</p>
        </div>
      </div>
    </footer>
  );
}
