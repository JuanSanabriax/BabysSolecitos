import React from 'react';
import { ArrowRight } from 'lucide-react';

interface HeroSectionProps {
  storeName: string;
  headline: string;
  subheadline: string;
  heroImageUrl: string;
  onEnterShop: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  storeName,
  headline,
  subheadline,
  heroImageUrl,
  onEnterShop,
}) => {
  return (
    <section className="px-5 sm:px-10 pt-6 pb-8 mx-auto max-w-7xl">
      <div className="relative overflow-hidden rounded-3xl min-h-[450px] sm:min-h-[540px] lg:min-h-[580px] flex items-end bg-[#2C221E] shadow-[0_18px_48px_rgba(30,23,19,0.12)]">
        <img
          src={
            heroImageUrl ||
            '/assets/aistudio/WhatsApp_Image_2026-12-14_at_10.41.25_PM__4__225c18df.jpeg'
          }
          alt={`${storeName} — ropa orgánica para bebé`}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* High-contrast Editorial Dark Scrim */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/10"
          aria-hidden="true"
        />

        {/* Single Protagonist Editorial Copy + Single Primary CTA */}
        <div className="relative z-10 w-full p-7 sm:p-12 lg:p-14 max-w-2xl space-y-4">
          <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[56px] font-medium text-[#FBF8F3] leading-[1.06] tracking-tight text-balance">
            {headline}
          </h1>

          <p className="text-sm sm:text-base text-white/90 leading-relaxed max-w-xl">
            {subheadline}
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={onEnterShop}
              data-testid="hero-cta-collection"
              className="inline-flex items-center gap-2.5 rounded-full bg-[#FBF8F3] px-7 py-3.5 text-sm font-medium text-[#3B2D26] hover:bg-white hover:-translate-y-0.5 transition-all duration-200 min-h-[48px] shadow-md cursor-pointer"
            >
              <span>Ver colección</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
