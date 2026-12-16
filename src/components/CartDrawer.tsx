import React, { useState } from 'react';
import { Gift, MessageCircle, Minus, Plus, Tag, Trash2, X } from 'lucide-react';
import type { BabySize, PromoCoupon } from '../types';
import {
  formatCurrency,
  validateCouponCode,
  type CartSummary,
} from '../utils/commerce';
import { GarmentImagePreview } from './GarmentImagePreview';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  summary: CartSummary;
  giftNote: string;
  onGiftNoteChange: (note: string) => void;
  coupons: PromoCoupon[];
  appliedCouponCode: string;
  onApplyCouponCode: (code: string) => void;
  onUpdateQuantity: (
    productId: string,
    size: BabySize,
    delta: number,
    colorName?: string
  ) => void;
  onRemoveItem: (productId: string, size: BabySize, colorName?: string) => void;
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  summary,
  giftNote,
  onGiftNoteChange,
  coupons,
  appliedCouponCode,
  onApplyCouponCode,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
}) => {
  const [couponInput, setCouponInput] = useState(appliedCouponCode);
  const [couponFeedback, setCouponFeedback] = useState('');

  if (!open) return null;

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = couponInput.trim().toUpperCase();
    if (!trimmed) {
      onApplyCouponCode('');
      setCouponFeedback('');
      return;
    }
    const found = validateCouponCode(trimmed, coupons);
    if (found) {
      onApplyCouponCode(found.code);
      setCouponFeedback(`Cupón ${found.code} aplicado (-${found.discountPercent}%).`);
    } else {
      setCouponFeedback('Este cupón no está activo o es incorrecto.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#3B2D26]/45 backdrop-blur-xs no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Bolsa de compras"
      data-testid="cart-drawer"
    >
      <div className="flex-1" onClick={onClose} aria-hidden="true" />

      <div className="w-full max-w-md bg-[#FBF8F3] h-full shadow-2xl border-l border-[#3B2D26]/12 flex flex-col">
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#3B2D26]/10">
          <div>
            <h2 className="font-editorial text-2xl font-medium text-[#3B2D26]">
              Tu Bolsa de Compras
            </h2>
            <p className="text-xs text-[#766257]">
              {summary.itemCount} prenda{summary.itemCount === 1 ? '' : 's'} seleccionada
              {summary.itemCount === 1 ? '' : 's'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar bolsa"
            className="p-2 rounded-lg text-[#5D4C42] hover:bg-white cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {summary.lineItems.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <p className="font-editorial text-2xl text-[#3B2D26]">
                Tu bolsa está vacía
              </p>
              <p className="text-xs text-[#766257]">
                Explora nuestra colección orgánica y elige tus prendas favoritas.
              </p>
            </div>
          ) : (
            <>
              {summary.lineItems.map((item) => (
                <div
                  key={`${item.product.id}-${item.size}-${item.colorName}`}
                  className="flex gap-3.5 rounded-xl bg-white border border-[#3B2D26]/10 p-3.5 shadow-[0_2px_10px_rgba(30,23,19,0.03)]"
                >
                  <div className="w-16 h-20 rounded-lg overflow-hidden shrink-0">
                    <GarmentImagePreview
                      src={item.product.imageUrl}
                      alt={item.product.name}
                      baseHex={item.product.garmentColor}
                      selectedHex={item.colorHex}
                      isOriginalColor={
                        item.colorHex.toUpperCase() ===
                        (item.product.garmentColor || '#F5EFE2').toUpperCase()
                      }
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-xs sm:text-sm text-[#3B2D26] line-clamp-1">
                          {item.product.name}
                        </p>
                        <p className="text-xs text-[#766257] mt-0.5 flex items-center gap-1.5">
                          <span>Talla: {item.size}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-full border border-[#3B2D26]/20"
                            style={{ backgroundColor: item.colorHex }}
                            aria-hidden="true"
                          />
                          <span>{item.colorName}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onRemoveItem(item.product.id, item.size, item.colorName)
                        }
                        aria-label={`Eliminar ${item.product.name}`}
                        className="text-[#8C7A70] hover:text-[#9E3F35] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-[#3B2D26]/15 bg-[#FBF8F3]">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuantity(
                              item.product.id,
                              item.size,
                              -1,
                              item.colorName
                            )
                          }
                          aria-label="Restar unidad"
                          className="p-1.5 text-[#3B2D26] hover:bg-white rounded-l-lg cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="px-2.5 font-mono-tabular text-xs font-medium text-[#3B2D26]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuantity(
                              item.product.id,
                              item.size,
                              1,
                              item.colorName
                            )
                          }
                          aria-label="Sumar unidad"
                          className="p-1.5 text-[#3B2D26] hover:bg-white rounded-r-lg cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <span className="font-price-editorial text-lg font-semibold text-[#2B201B]">
                        {formatCurrency(item.lineTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              {/* Promo Coupon Form */}
              <form
                onSubmit={handleApplyCoupon}
                className="rounded-xl bg-white border border-[#3B2D26]/10 p-3.5 space-y-2"
              >
                <label
                  htmlFor="cart-coupon-input"
                  className="flex items-center gap-1.5 text-xs font-medium text-[#5D4C42]"
                >
                  <Tag className="w-3.5 h-3.5 text-[#A67C46]" aria-hidden="true" />
                  <span>Código promocional</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="cart-coupon-input"
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Ingresa tu código"
                    data-testid="cart-coupon-input"
                    className="flex-1 rounded-lg border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-1.5 text-xs text-[#3B2D26] uppercase placeholder:normal-case"
                  />
                  <button
                    type="submit"
                    data-testid="cart-coupon-apply"
                    className="rounded-lg bg-[#3B2D26] px-3 py-1.5 text-xs font-medium text-[#FBF8F3] hover:bg-[#4F3D34] cursor-pointer"
                  >
                    Aplicar
                  </button>
                </div>
                {couponFeedback && (
                  <p className="text-[11px] font-medium text-[#5E755F]">
                    {couponFeedback}
                  </p>
                )}
              </form>

              {/* Gift Note */}
              <div className="rounded-xl bg-white border border-[#3B2D26]/10 p-3.5 space-y-2">
                <label
                  htmlFor="cart-gift-note"
                  className="flex items-center gap-1.5 text-xs font-medium text-[#5D4C42]"
                >
                  <Gift className="w-3.5 h-3.5 text-[#A67C46]" aria-hidden="true" />
                  <span>Nota de regalo / dedicatoria (opcional)</span>
                </label>
                <input
                  id="cart-gift-note"
                  type="text"
                  value={giftNote}
                  onChange={(e) => onGiftNoteChange(e.target.value)}
                  placeholder="Ej: Para la llegada de Sofía…"
                  className="w-full rounded-lg border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs text-[#3B2D26]"
                />
              </div>
            </>
          )}
        </div>

        {/* Footer Totals + Checkout Route */}
        {summary.lineItems.length > 0 && (
          <div className="border-t border-[#3B2D26]/10 bg-white px-6 py-5 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between items-baseline text-[#5D4C42]">
                <span>Subtotal</span>
                <span className="font-price-editorial text-lg font-medium text-[#3B2D26]">
                  {formatCurrency(summary.subtotal)}
                </span>
              </div>
              {summary.discountAmount > 0 && (
                <div className="flex justify-between items-baseline text-[#5E755F]">
                  <span>
                    Descuento ({summary.discountPercent}%
                    {appliedCouponCode ? ` · ${appliedCouponCode}` : ''})
                  </span>
                  <span className="font-price-editorial text-lg font-medium">
                    -{formatCurrency(summary.discountAmount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-baseline font-medium text-base text-[#3B2D26] pt-2 border-t border-[#3B2D26]/10">
                <span>Total estimado</span>
                <span
                  className="font-price-editorial text-2xl font-semibold text-[#2B201B]"
                  data-testid="cart-total"
                >
                  {formatCurrency(summary.total)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              data-testid="cart-checkout-btn"
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#3B2D26] px-6 py-3.5 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] transition-colors shadow-sm min-h-[48px] cursor-pointer"
            >
              <MessageCircle className="w-4 h-4 text-[#E6C79C]" aria-hidden="true" />
              <span>Finalizar compra</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
