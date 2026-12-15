import React from 'react';
import { ArrowDown } from 'lucide-react';
import { HeroTagsScene } from './three/HeroTagsScene';

interface HeroSectionProps {
  storeName: string;
  headline: string;
  subheadline: string;
  welcomeDiscountPercent: number;
  promoBanner?: string;
  productCount: number;
  onEnterShop: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  storeName,
  headline,
  subheadline,
  welcomeDiscountPercent,
  promoBanner,
  productCount,
  onEnterShop,
}) => {
  return (
    <section
      id="inicio"
      className="relative overflow-hidden border-b border-[#3B2D26]/10"
      style={{ backgroundColor: 'var(--bs-bg)' }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Editorial Copy */}
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <p className="text-xs sm:text-sm tracking-[0.14em] uppercase text-[#766257]">
              Algodón Orgánico Suave · Hipoalergénico · 0 a 24 Meses
            </p>

            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[56px] leading-[1.08] font-medium text-[#3B2D26] text-balance">
              {headline}
            </h1>

            <p className="text-base sm:text-lg leading-relaxed text-[#766257] max-w-xl mx-auto lg:mx-0">
              {subheadline}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
              <button
                type="button"
                onClick={onEnterShop}
                className="inline-flex items-center justify-center gap-2.5 rounded-lg bg-[#3B2D26] px-7 py-3.5 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] transition-colors min-h-[44px] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B88B4E]"
              >
                <span>Explorar {productCount} prendas a $10</span>
                <ArrowDown className="w-4 h-4" aria-hidden="true" />
              </button>

              <a
                href="#esencia"
                className="inline-flex items-center justify-center px-5 py-3 text-sm font-medium text-[#3B2D26] hover:text-[#A67C46] transition-colors underline underline-offset-4 min-h-[44px] whitespace-nowrap"
              >
                Conocer nuestra esencia
              </a>
            </div>

            {(promoBanner?.trim() || welcomeDiscountPercent > 0) && (
              <p className="text-xs text-[#766257] pt-1">
                {promoBanner?.trim()
                  ? promoBanner.trim()
                  : `Promoción activa: ${welcomeDiscountPercent}% de descuento en tu pedido.`}
              </p>
            )}
          </div>

          {/* 3D Interactive Hanging Tags */}
          <div className="lg:col-span-6 flex flex-col items-center">
            <div className="w-full h-[360px] sm:h-[430px] lg:h-[490px] rounded-2xl border border-[#3B2D26]/10 bg-[radial-gradient(circle_at_50%_40%,#F4ECE0_0%,#E7DAC6_100%)] overflow-hidden">
              <HeroTagsScene storeName={storeName} onEnterShop={onEnterShop} />
            </div>
            <p className="mt-3 text-xs text-[#766257] text-center">
              Mueve el cursor sobre las etiquetas o arrástralas hacia abajo para descubrir el catálogo.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
