import React from 'react';
import { MessageCircle, Minus, Plus, Trash2 } from 'lucide-react';
import { DECORATIVE_PHOTOS } from '../data/defaultStore';
import type { BabySize } from '../types';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  formatCurrency,
  type CartSummary,
} from '../utils/commerce';

interface CheckoutSectionProps {
  storeName: string;
  editorialQuote: string;
  whatsappNumber: string;
  summary: CartSummary;
  giftNote: string;
  onGiftNoteChange: (note: string) => void;
  onUpdateQuantity: (productId: string, size: BabySize, delta: number) => void;
  onRemoveItem: (productId: string, size: BabySize) => void;
}

export const CheckoutSection: React.FC<CheckoutSectionProps> = ({
  storeName,
  editorialQuote,
  whatsappNumber,
  summary,
  giftNote,
  onGiftNoteChange,
  onUpdateQuantity,
  onRemoveItem,
}) => {
  const orderMessage = buildWhatsAppOrderMessage({
    storeName,
    summary,
    giftNote,
  });
  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, orderMessage);
  const directWhatsappUrl = buildWhatsAppUrl(
    whatsappNumber,
    `Hola ${storeName} ✨ Quisiera consultar por sus prendas de bebé.`
  );

  return (
    <>
      {/* Editorial Story & Decorative Lookbook Section */}
      <section
        id="esencia"
        className="py-16 sm:py-24 border-b border-[#3B2D26]/10"
        style={{ backgroundColor: 'var(--bs-surface-warm)' }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="mx-auto max-w-4xl text-center space-y-4">
            <p className="text-xs uppercase tracking-[0.16em] text-[#766257]">
              Promesa de Suavidad · Piel de Recién Nacido
            </p>
            <blockquote className="font-editorial text-2xl sm:text-4xl leading-snug italic text-[#3B2D26] text-balance">
              “{editorialQuote}”
            </blockquote>
            <p className="text-xs sm:text-sm text-[#766257]">
              Tejido orgánico hipoalergénico · Suavidad pensada para sus primeros meses
            </p>
          </div>

          {/* 2 Decorative Editorial Lifestyle Photos */}
          <div
            data-testid="editorial-decoration-gallery"
            className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8"
          >
            {DECORATIVE_PHOTOS.map((photo) => (
              <figure
                key={photo.src}
                className="rounded-2xl border border-[#3B2D26]/10 bg-white/80 overflow-hidden"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#F5EFE6]">
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="px-5 py-3.5 text-center font-editorial text-lg italic text-[#5D4C42]">
                  {photo.caption}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Editorial Order Receipt Checkout (No 3D Gift Bag) */}
      <section
        id="pedido"
        className="py-16 sm:py-24 border-b border-[#3B2D26]/10"
        style={{ backgroundColor: 'var(--bs-bg)' }}
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 text-center">
            <p className="text-xs uppercase tracking-[0.16em] text-[#766257] mb-2">
              Resumen Editorial · Cierre por WhatsApp
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#3B2D26]">
              Tu pedido y recibo editorial
            </h2>
          </div>

          <div className="rounded-2xl bg-white border border-[#3B2D26]/12 p-6 sm:p-8 shadow-xs">
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-dashed border-[#3B2D26]/20">
              <div>
                <p className="font-editorial text-2xl font-semibold text-[#3B2D26]">
                  Recibo de Pedido · {storeName}
                </p>
                <p className="text-xs text-[#766257] mt-1">
                  Atención personalizada y envíos por WhatsApp
                </p>
              </div>
              <span className="font-mono-tabular text-xs text-[#766257]">
                {summary.itemCount}{' '}
                {summary.itemCount === 1 ? 'prenda' : 'prendas'}
              </span>
            </div>

            {summary.lineItems.length === 0 ? (
              <div className="py-12 text-center">
                <p className="font-editorial text-2xl text-[#3B2D26] mb-2">
                  Tu carrito aún está esperando su primera prenda
                </p>
                <p className="text-sm text-[#766257] mb-5">
                  Elige tus prendas favoritas del catálogo para armar tu pedido y enviarlo directo por WhatsApp.
                </p>
                <a
                  href="#catalogo"
                  className="inline-flex items-center justify-center rounded-lg bg-[#3B2D26] px-5 py-2.5 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] transition-colors"
                >
                  Ir al catálogo
                </a>
              </div>
            ) : (
              <ul className="divide-y divide-[#3B2D26]/8 my-4">
                {summary.lineItems.map((line) => (
                  <li
                    key={`${line.product.id}-${line.size}`}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-editorial text-xl text-[#3B2D26] truncate">
                        {line.product.name}
                      </p>
                      <p className="text-xs text-[#766257]">
                        Talla {line.size} · {formatCurrency(line.product.price)} c/u
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <div className="inline-flex items-center rounded-lg border border-[#3B2D26]/15 bg-[#FBF8F3]">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuantity(line.product.id, line.size, -1)
                          }
                          aria-label={`Disminuir cantidad de ${line.product.name}`}
                          className="p-2 text-[#3B2D26] hover:bg-[#F5EFE6] rounded-l-lg cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="px-3 text-xs font-mono-tabular font-medium text-[#3B2D26]">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuantity(line.product.id, line.size, 1)
                          }
                          aria-label={`Aumentar cantidad de ${line.product.name}`}
                          className="p-2 text-[#3B2D26] hover:bg-[#F5EFE6] rounded-r-lg cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <span className="font-mono-tabular text-sm font-medium text-[#3B2D26] w-20 text-right">
                        {formatCurrency(line.lineTotal)}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          onRemoveItem(line.product.id, line.size)
                        }
                        aria-label={`Quitar ${line.product.name} del carrito`}
                        className="p-2 text-[#766257] hover:text-[#9E3F35] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* Optional Order Note */}
            <div className="mt-5 pt-5 border-t border-[#3B2D26]/10">
              <label
                htmlFor="gift-dedication"
                className="block text-xs font-medium text-[#5D4C42] mb-2"
              >
                Nota o comentario del pedido (opcional)
              </label>
              <textarea
                id="gift-dedication"
                rows={2}
                value={giftNote}
                onChange={(e) => onGiftNoteChange(e.target.value)}
                placeholder="Ej: Por favor confirmar disponibilidad de envío para hoy…"
                className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-4 py-2.5 text-sm text-[#3B2D26] placeholder:text-[#766257]/60 focus:outline-none focus:border-[#B88B4E]"
              />
            </div>

            {/* Totals & WhatsApp Action */}
            <div className="mt-6 pt-5 border-t border-dashed border-[#3B2D26]/20 space-y-2.5">
              <div className="flex items-center justify-between text-sm text-[#766257]">
                <span>Subtotal</span>
                <span className="font-mono-tabular">
                  {formatCurrency(summary.subtotal)}
                </span>
              </div>

              {summary.discountPercent > 0 && (
                <div className="flex items-center justify-between text-sm text-[#5E755F]">
                  <span>
                    Descuento promocional ({summary.discountPercent}%)
                  </span>
                  <span className="font-mono-tabular">
                    -{formatCurrency(summary.discountAmount)}
                  </span>
                </div>
              )}

              <div className="flex items-baseline justify-between pt-2 border-t border-[#3B2D26]/10">
                <span className="font-editorial text-2xl font-medium text-[#3B2D26]">
                  Total estimado
                </span>
                <span
                  data-testid="receipt-total"
                  className="font-mono-tabular text-xl font-semibold text-[#3B2D26]"
                >
                  {formatCurrency(summary.total)}
                </span>
              </div>

              <div className="pt-4">
                {summary.lineItems.length > 0 ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="whatsapp-checkout-link"
                    aria-label="Finalizar compra por WhatsApp"
                    className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#3B2D26] px-6 py-3.5 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] transition-colors min-h-[48px]"
                  >
                    <MessageCircle className="w-4 h-4 text-[#E6C79C]" aria-hidden="true" />
                    <span>Finalizar compra</span>
                  </a>
                ) : (
                  <a
                    href={directWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="whatsapp-direct-link"
                    aria-label="Finalizar compra por WhatsApp"
                    className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-[#3B2D26]/20 bg-[#FBF8F3] px-6 py-3.5 text-sm font-medium text-[#3B2D26] hover:bg-[#F5EFE6] transition-colors min-h-[48px]"
                  >
                    <MessageCircle className="w-4 h-4 text-[#A67C46]" aria-hidden="true" />
                    <span>Finalizar compra</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
