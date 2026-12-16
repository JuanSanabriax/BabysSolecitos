import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  Heart,
  Ruler,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import {
  PDP_SIZE_GRID,
  type BabySize,
  type Product,
  type StoreConfig,
} from '../types';
import {
  formatCurrency,
  getEffectivePricing,
  getProductColorChoices,
  getSizeStock,
} from '../utils/commerce';
import { GarmentImagePreview } from './GarmentImagePreview';

interface ProductDetailViewProps {
  product: Product;
  initialColorIdx?: number;
  config: StoreConfig;
  isFavorite: boolean;
  onToggleFavorite: (productId: string) => void;
  onBack: () => void;
  onAddToCart: (
    product: Product,
    size: BabySize,
    color?: { name: string; hex: string }
  ) => void;
  onOpenCart: () => void;
}

const SIZE_GUIDE_ROWS: Array<{
  size: string;
  age: string;
  weight: string;
  height: string;
}> = [
  { size: '0-3M', age: '0 a 3 meses', weight: '3.2 – 5.5 kg', height: '56 – 62 cm' },
  { size: '3-6M', age: '3 a 6 meses', weight: '5.5 – 7.5 kg', height: '62 – 68 cm' },
  { size: '6-9M', age: '6 a 9 meses', weight: '7.5 – 9.0 kg', height: '68 – 74 cm' },
  { size: '9-12M', age: '9 a 12 meses', weight: '9.0 – 10.5 kg', height: '74 – 80 cm' },
  { size: '6-12M', age: '6 a 12 meses', weight: '7.5 – 9.8 kg', height: '68 – 80 cm' },
  { size: '12-18M', age: '12 a 18 meses', weight: '10.5 – 12.0 kg', height: '80 – 86 cm' },
  { size: '18-24M', age: '18 a 24 meses', weight: '12.0 – 14.0 kg', height: '86 – 92 cm' },
];

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  initialColorIdx = 0,
  config,
  isFavorite,
  onToggleFavorite,
  onBack,
  onAddToCart,
  onOpenCart,
}) => {
  const firstAvailableSize =
    PDP_SIZE_GRID.find((s) => getSizeStock(product, s) > 0) ??
    product.sizes[0] ??
    '0-3M';

  const [selectedSize, setSelectedSize] = useState<BabySize>(firstAvailableSize);
  const [selectedColorIdx, setSelectedColorIdx] = useState(initialColorIdx);
  const [gallerySlide, setGallerySlide] = useState(0);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<number | null>(0);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setSelectedSize(
      PDP_SIZE_GRID.find((s) => getSizeStock(product, s) > 0) ??
        product.sizes[0] ??
        '0-3M'
    );
    setSelectedColorIdx(initialColorIdx);
    setGallerySlide(0);
    setJustAdded(false);
  }, [product, initialColorIdx]);

  const colorChoices = getProductColorChoices(product);
  const activeColor = colorChoices[selectedColorIdx] ?? colorChoices[0];
  const baseHex = colorChoices[0]?.hex ?? '#F5EFE2';

  const pricing = getEffectivePricing(product);
  const activeStock = getSizeStock(product, selectedSize);

  const handleAdd = () => {
    if (activeStock <= 0) return;
    onAddToCart(product, selectedSize, {
      name: activeColor.name,
      hex: activeColor.hex,
    });
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 2400);
  };

  return (
    <div
      className="min-h-screen bg-[#FBF8F3] pb-28 no-print"
      data-testid="product-detail-view"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-10 py-6 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Sticker-Free Rounded Editorial Gallery */}
          <div className="lg:col-span-7 space-y-4">
            <div
              className="relative aspect-[3/4] lg:aspect-square lg:max-h-[590px] w-full rounded-3xl overflow-hidden bg-[#F5EFE6] shadow-[0_12px_36px_rgba(30,23,19,0.08)]"
              data-testid="pdp-gallery-stage"
            >
              <GarmentImagePreview
                src={product.imageUrl || config.logoUrl}
                alt={`${product.name} · Color ${activeColor.name}`}
                baseHex={baseHex}
                selectedHex={activeColor.hex}
                isOriginalColor={activeColor.isOriginal}
                zoomed={gallerySlide === 1}
              />

              {/* ONLY < Back (top-left) and Heart Favorite (top-right) — NO badges/stickers */}
              <button
                type="button"
                onClick={onBack}
                data-testid="pdp-back-button"
                aria-label="Volver al catálogo"
                className="absolute top-4 left-4 w-11 h-11 rounded-full bg-white/92 backdrop-blur-sm text-[#3B2D26] flex items-center justify-center shadow-sm hover:bg-white transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onToggleFavorite(product.id)}
                data-testid="pdp-favorite-button"
                aria-label={isFavorite ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/92 backdrop-blur-sm text-[#3B2D26] flex items-center justify-center shadow-sm hover:bg-white transition-colors cursor-pointer"
              >
                <Heart
                  className={`w-5 h-5 ${isFavorite ? 'fill-[#A63A2B] text-[#A63A2B]' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {/* Thumbnail Strip + Centered Pagination Dots */}
            <div className="flex items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-2.5">
                {[0, 1].map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setGallerySlide(idx)}
                    aria-label={idx === 0 ? 'Vista completa' : 'Detalle del tejido'}
                    className={`w-14 h-16 rounded-xl overflow-hidden border transition-all cursor-pointer ${
                      gallerySlide === idx
                        ? 'border-[#3B2D26] ring-1 ring-[#3B2D26]'
                        : 'border-[#3B2D26]/15 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <GarmentImagePreview
                      src={product.imageUrl || config.logoUrl}
                      alt={idx === 0 ? 'Vista completa' : 'Detalle'}
                      baseHex={baseHex}
                      selectedHex={activeColor.hex}
                      isOriginalColor={activeColor.isOriginal}
                      zoomed={idx === 1}
                    />
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {[0, 1].map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setGallerySlide(idx)}
                    aria-label={`Vista ${idx + 1} de la prenda`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      gallerySlide === idx
                        ? 'w-6 bg-[#3B2D26]'
                        : 'w-2 bg-[#3B2D26]/25'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: High-Conversion Editorial Info */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
            <div className="space-y-2.5">
              <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#3B2D26] leading-tight">
                {product.name}
              </h1>
              <p className="text-sm text-[#6E5C52]">
                Algodón orgánico · Suave e hipoalergénico
              </p>

              {/* Price Row — Refined Editorial Serif Numerals */}
              <div className="flex flex-wrap items-baseline gap-3.5 pt-2">
                <span
                  data-testid="pdp-price"
                  className={`font-price-editorial text-3xl sm:text-[38px] font-semibold leading-none ${
                    pricing.compareAtPrice ? 'text-[#A63A2B]' : 'text-[#231A16]'
                  }`}
                >
                  {formatCurrency(pricing.currentPrice)}
                </span>
                {pricing.compareAtPrice && (
                  <>
                    <span className="font-price-editorial text-xl text-[#8C7A70] line-through">
                      {formatCurrency(pricing.compareAtPrice)}
                    </span>
                    <span className="rounded-full bg-[#F5EAE5] px-3 py-1 text-xs font-medium text-[#A63A2B]">
                      {pricing.discountPercent}% de descuento
                    </span>
                  </>
                )}
              </div>

              {/* Trust Line */}
              <p className="flex items-center gap-1.5 text-xs text-[#6E5C52] pt-1">
                <Star className="w-3.5 h-3.5 fill-[#B88B4E] text-[#B88B4E]" aria-hidden="true" />
                <span>4.9 · Algodón certificado · Envío asegurado</span>
              </p>
            </div>

            {/* Color Selector with Name + 36px Swatches */}
            <div className="space-y-3 pt-3 border-t border-[#3B2D26]/10">
              <p className="text-sm text-[#3B2D26]" data-testid="pdp-active-color-label">
                Color: <strong className="font-medium">{activeColor.name}</strong>
              </p>
              <div className="flex items-start gap-5">
                {colorChoices.map((choice, idx) => {
                  const selected = idx === selectedColorIdx;
                  return (
                    <button
                      key={choice.name}
                      type="button"
                      onClick={() => setSelectedColorIdx(idx)}
                      data-testid={`pdp-color-swatch-${idx}`}
                      aria-label={`Seleccionar color ${choice.name}`}
                      aria-pressed={selected}
                      className="flex flex-col items-center gap-1.5 cursor-pointer group"
                    >
                      <span
                        className={`w-9 h-9 rounded-full border transition-all duration-200 ${
                          selected
                            ? 'ring-2 ring-offset-2 ring-[#3B2D26] border-[#3B2D26]/30 scale-105'
                            : 'border-[#3B2D26]/25 group-hover:scale-105'
                        }`}
                        style={{ backgroundColor: choice.hex }}
                      />
                      <span
                        className={`text-[11px] transition-colors ${
                          selected ? 'font-semibold text-[#3B2D26]' : 'text-[#766257]'
                        }`}
                      >
                        {choice.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Wide 4-Column Size Selector + Size Guide Modal Trigger */}
            <div className="space-y-3 pt-2 border-t border-[#3B2D26]/10">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-[#3B2D26]">Talla</span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  data-testid="pdp-size-guide-btn"
                  className="inline-flex items-center gap-1.5 text-xs text-[#5D4C42] underline hover:text-[#3B2D26] cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Guía de tallas</span>
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2.5">
                {PDP_SIZE_GRID.map((sz) => {
                  const stock = getSizeStock(product, sz);
                  const available = stock > 0;
                  const selected = selectedSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={!available}
                      onClick={() => setSelectedSize(sz)}
                      data-testid={`pdp-size-${sz}`}
                      className={`py-3 rounded-xl text-xs font-medium border transition-colors ${
                        selected
                          ? 'bg-[#3B2D26] text-[#FBF8F3] border-[#3B2D26] cursor-pointer'
                          : available
                            ? 'bg-white text-[#3B2D26] border-[#3B2D26]/20 hover:border-[#3B2D26] cursor-pointer'
                            : 'bg-[#F5EFE6]/60 text-[#A89A91] border-[#3B2D26]/10 line-through cursor-not-allowed opacity-60'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>

              <p className="text-xs text-[#6E5C52]">
                {activeStock > 0
                  ? `Talla ${selectedSize} disponible para envío inmediato (${activeStock} unid.).`
                  : 'Selecciona otra talla disponible.'}
              </p>
            </div>

            {/* 3 Expandable Editorial Accordions */}
            <div className="divide-y divide-[#3B2D26]/12 border-y border-[#3B2D26]/12">
              {[
                {
                  title: 'Descripción y tela',
                  body: `${product.description} Confeccionado en ${product.fabricDetail}, con costuras suaves que protegen la piel sensible del bebé.`,
                },
                {
                  title: 'Composición y cuidado',
                  body: `${product.fabricDetail}. Lavar a máquina en ciclo delicado con agua fría (máx. 30 °C) y jabón neutro para bebé. No usar blanqueadores; secar a la sombra.`,
                },
                {
                  title: 'Envío y cambios',
                  body: `${config.shippingPolicy} Envío asegurado: ${formatCurrency(config.shippingCost)}.`,
                },
              ].map((acc, idx) => {
                const isOpen = openAccordion === idx;
                return (
                  <div key={acc.title} className="py-3.5">
                    <button
                      type="button"
                      onClick={() => setOpenAccordion(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between text-left text-sm font-medium text-[#3B2D26] cursor-pointer"
                    >
                      <span>{acc.title}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#766257] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-2 text-xs sm:text-sm text-[#5D4C42] leading-relaxed">
                        {acc.body}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Single Sticky Bottom Action Bar (<= 15% mobile height) */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-[#FBF8F3]/95 backdrop-blur-md border-t border-[#3B2D26]/12 px-5 sm:px-10 py-3">
        <div className="mx-auto max-w-7xl flex items-center justify-between gap-4">
          <div className="hidden sm:block">
            <p className="text-sm font-medium text-[#3B2D26]">{product.name}</p>
            <p className="text-xs text-[#6E5C52] flex items-baseline gap-1.5">
              <span>Talla {selectedSize}</span>
              <span aria-hidden="true">·</span>
              <span>{activeColor.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-price-editorial text-lg font-semibold text-[#231A16]">
                {formatCurrency(pricing.currentPrice)}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            {justAdded ? (
              <button
                type="button"
                onClick={onOpenCart}
                data-testid="pdp-go-to-bag"
                className="w-full sm:w-80 inline-flex items-center justify-center gap-2 rounded-full bg-[#5E755F] px-6 py-3.5 text-sm font-medium text-white min-h-[48px] cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                <span>¡Añadido! Ver bolsa</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={activeStock <= 0}
                onClick={handleAdd}
                data-testid="pdp-add-to-bag"
                className="w-full sm:w-80 inline-flex items-center justify-center gap-2 rounded-full bg-[#3B2D26] px-6 py-3.5 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] disabled:opacity-45 transition-colors min-h-[48px] cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                <span>Añadir a la bolsa</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Size Guide Modal */}
      {sizeGuideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Guía de tallas Babysolecito"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#FBF8F3] border border-[#3B2D26]/15 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl font-medium text-[#3B2D26]">
                Guía de tallas
              </h2>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                aria-label="Cerrar guía de tallas"
                className="p-2 rounded-lg text-[#5D4C42] hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs text-[#6E5C52]">
              Si tu bebé está entre dos tallas, te sugerimos elegir la talla superior para mayor comodidad.
            </p>
            <div className="overflow-hidden rounded-xl border border-[#3B2D26]/12 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5EFE6] text-[#3B2D26]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Talla</th>
                    <th className="px-3.5 py-2.5 font-semibold">Edad aprox.</th>
                    <th className="px-3.5 py-2.5 font-semibold">Peso</th>
                    <th className="px-3.5 py-2.5 font-semibold">Altura</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#3B2D26]/10 font-mono-tabular">
                  {SIZE_GUIDE_ROWS.map((row) => (
                    <tr key={row.size} className="text-[#3B2D26]">
                      <td className="px-3.5 py-2.5 font-semibold font-sans">{row.size}</td>
                      <td className="px-3.5 py-2.5 font-sans text-[#5D4C42]">{row.age}</td>
                      <td className="px-3.5 py-2.5">{row.weight}</td>
                      <td className="px-3.5 py-2.5">{row.height}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
