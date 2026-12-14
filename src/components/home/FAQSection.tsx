import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { getPublicFreeFaqAnswer, SHOW_PUBLIC_PRICING } from '../../config/publicSiteFlags';

interface FAQSectionProps {
  reducedMotion: boolean;
  showPublicPricing?: boolean;
}

const BASE_FAQ_ITEMS = [
  {
    q: 'What is Piclaya?',
    a: 'Piclaya is a photo gallery platform that turns your existing Google Drive folders into clean, branded client galleries you can share by link or QR code.',
  },
  {
    q: 'How does Piclaya work with Google Drive?',
    a: 'In Google Drive, set your photo folder’s General access to "Anyone with the link" and select "Viewer", then copy and paste the folder link into Piclaya. Your photos are arranged into a live gallery while your originals stay safely in your own Drive.',
  },
  {
    q: 'Do I need to upload my photos again?',
    a: 'No. Piclaya connects directly to your Google Drive folder, so you never have to upload duplicate copies or manage a second storage library.',
  },
  {
    q: 'Do my clients need an account?',
    a: 'No. Clients and event guests can open your link or scan your QR code to browse, favorite, and download photos right in their phone or desktop browser—no app or account required.',
  },
  {
    q: 'Will new photos appear automatically?',
    a: 'Yes. Once your gallery is published, Piclaya automatically syncs newly added photos from your linked Google Drive folder, which makes it practical for weddings, live events, and photobooth setups.',
  },
  {
    q: 'Can I customize my gallery?',
    a: 'Yes. Your photos are automatically arranged into a beautiful, responsive gallery that preserves each photo’s original proportions, and you can add your studio name and logo, adjust cover framing, typography, light or dark themes, accent colors, and your footer booking link.',
  },
  {
    q: 'Can I protect my gallery with a password?',
    a: 'Yes. Every gallery supports Unlisted Link access, Password-Protected access (verified securely on the server), or Private Owner-Only mode while you are still preparing a shoot.',
  },
  {
    q: 'Can clients download original-quality photos?',
    a: 'Yes. Guests can view optimized previews for fast loading and download original-resolution photos directly from your linked Google Drive folder.',
  },
  {
    q: 'Can I use Piclaya for my photobooth business?',
    a: 'Yes. Piclaya displays full uncut 2×6 photobooth strips alongside standard photos in their original proportions, with instant QR sharing so guests can scan and save their strips on the spot.',
  },
] as const;

export function FAQSection({
  reducedMotion,
  showPublicPricing = SHOW_PUBLIC_PRICING,
}: FAQSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqItems = showPublicPricing
    ? [
        ...BASE_FAQ_ITEMS,
        {
          q: 'Is Piclaya free?',
          a: getPublicFreeFaqAnswer(true),
        },
      ]
    : [
        ...BASE_FAQ_ITEMS,
        {
          q: 'Is Piclaya free?',
          a: getPublicFreeFaqAnswer(false),
        },
        {
          q: 'Will Piclaya remain free forever?',
          a: "Pricing and subscription options may be introduced in the future. We'll communicate any changes in advance.",
        },
        {
          q: 'How can I report a problem?',
          a: 'You can submit feedback directly from your Piclaya dashboard using the Give Feedback option.',
        },
      ];

  return (
    <section
      id="faq"
      data-testid="faq-section"
      aria-labelledby="faq-heading"
      className="scroll-mt-24 bg-[#FAF9FF] text-[#111114] py-20 sm:py-28 px-5 sm:px-8 border-t border-[#E7E5EF]"
    >
      <div className="max-w-[820px] mx-auto">
        <div className="text-center">
          <h2
            id="faq-heading"
            className="text-[clamp(2.125rem,4vw,3.35rem)] font-bold leading-[1.06] tracking-[-0.045em] text-[#111114]"
          >
            Questions? We&apos;ve got answers.
          </h2>
        </div>

        <div className="mt-12 sm:mt-14 divide-y divide-[#E7E5EF] border-y border-[#E7E5EF]">
          {faqItems.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  data-testid={`faq-item-${idx}`}
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${idx}`}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full py-5 sm:py-6 flex items-center justify-between gap-6 text-left cursor-pointer group"
                >
                  <span className="text-[16px] sm:text-[17px] font-semibold leading-[1.4] tracking-[-0.015em] text-[#111114] group-hover:text-[#7020F8] transition-colors">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 text-[#747480] group-hover:text-[#7020F8] transition-transform ${
                      reducedMotion ? 'duration-0' : 'duration-200'
                    } ${isOpen ? 'rotate-180 text-[#7020F8]' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                <div
                  id={`faq-panel-${idx}`}
                  aria-hidden={!isOpen}
                  className={`grid transition-[grid-template-rows,opacity] ${
                    reducedMotion ? 'duration-0' : 'duration-200 ease-out'
                  } ${isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
                >
                  <div className="overflow-hidden">
                    <p className="pb-6 pr-8 text-[15px] leading-[1.68] text-[#53535F]">{item.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
