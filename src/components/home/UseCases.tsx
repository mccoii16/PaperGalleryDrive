import React from 'react';
import studioPortraitImg from '../../assets/images/studio_portrait_minimal_1796299497377.jpg';
import photoboothStripImg from '../../assets/images/photobooth_strip_moment_1796299499061.jpg';
import weddingHeroImg from '../../assets/images/wedding_cebu_hero_1796299494343.jpg';
import corporateGalaImg from '../../assets/images/corporate_gala_editorial_1796299497060.jpg';
import debutPortraitImg from '../../assets/images/debut_celebration_portrait_1796299495853.jpg';
import memoriesStillLifeImg from '../../assets/images/homepage_memories_stilllife_1796365498570.jpg';

const USE_CASES = [
  {
    title: 'Photographers',
    caption: 'Deliver portrait and commercial sets straight from Google Drive.',
    src: studioPortraitImg,
    alt: 'Minimal portrait studio photography session',
    position: '50% 20%',
  },
  {
    title: 'Photobooth operators',
    caption: 'Share uncut 2×6 strips live at receptions with a single QR code.',
    src: photoboothStripImg,
    alt: 'Photobooth guests enjoying a live reception print strip',
    position: '50% 25%',
  },
  {
    title: 'Wedding studios',
    caption: 'Organize prep, ceremony, and reception chapters in one branded link.',
    src: weddingHeroImg,
    alt: 'Filipino outdoor garden wedding couple portrait in Cebu',
    position: '52% 24%',
  },
  {
    title: 'Event organizers',
    caption: 'Hand out real-time corporate gala and conference galleries to guests.',
    src: corporateGalaImg,
    alt: 'Corporate evening gala reception in Manila and Cebu',
    position: '50% 40%',
  },
  {
    title: 'Schools and graduation photographers',
    caption: 'Deliver debut, yearbook, and graduation portraits families can save cleanly.',
    src: debutPortraitImg,
    alt: 'Filipino debut and graduation milestone portrait',
    position: '50% 22%',
  },
  {
    title: 'Creative agencies',
    caption: 'Send campaign lookbooks and studio selects without messy Drive links.',
    src: memoriesStillLifeImg,
    alt: 'Editorial print selects arranged for a creative agency review',
    position: '50% 50%',
  },
] as const;

export function UseCases() {
  return (
    <section
      data-testid="use-cases-section"
      className="bg-[#FAF9FF] py-20 sm:py-28 border-t border-[#E7E5EF]"
    >
      <div className="max-w-[1220px] mx-auto px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <h2 className="text-[clamp(2.125rem,4vw,3.5rem)] font-bold leading-[1.06] tracking-[-0.045em] text-[#111114] max-w-xl">
            Built for people who deliver photos.
          </h2>
          <p className="text-[15.5px] leading-[1.6] text-[#53535F] max-w-sm">
            From solo portrait shoots to multi-camera events and live booths across the Philippines.
          </p>
        </div>

        {/* Photography-Led Horizontal Showcase (Snap scroll on compact screens, crisp 3x2 editorial rail on desktop) */}
        <div className="mt-10 sm:mt-12 flex lg:grid lg:grid-cols-3 gap-5 overflow-x-auto lg:overflow-visible snap-x snap-mandatory pb-2 lg:pb-0 -mx-5 px-5 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0">
          {USE_CASES.map((item) => (
            <article
              key={item.title}
              className="group relative shrink-0 w-[78vw] sm:w-[320px] lg:w-auto snap-start aspect-[4/5] sm:aspect-[4/4.6] rounded-[20px] overflow-hidden bg-[#101014]"
            >
              <img
                src={item.src}
                alt={item.alt}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                style={{ objectPosition: item.position }}
                className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#101014]/88 via-[#101014]/25 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                <h3 className="text-[21px] font-bold tracking-[-0.025em] leading-snug">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-[14px] leading-[1.55] text-white/82">
                  {item.caption}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
