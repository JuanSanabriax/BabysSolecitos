import React from 'react';
import { MessageCircle, Minus, Plus, Trash2, X } from 'lucide-react';
import type { BabySize } from '../types';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  formatCurrency,
  type CartSummary,
} from '../utils/commerce';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  storeName: string;
  whatsappNumber: string;
  summary: CartSummary;
  giftNote: string;
  onGiftNoteChange: (note: string) => void;
  onUpdateQuantity: (productId: string, size: BabySize, delta: number) => void;
  onRemoveItem: (productId: string, size: BabySize) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  storeName,
  whatsappNumber,
  summary,
  giftNote,
  onGiftNoteChange,
  onUpdateQuantity,
  onRemoveItem,
}) => {
  if (!open) return null;

  const orderMessage = buildWhatsAppOrderMessage({
    storeName,
    summary,
    giftNote,
  });
  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, orderMessage);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#3B2D26]/40"
      role="dialog"
      aria-modal="true"
      aria-label="Tu carrito de compras"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#FBF8F3] border-l border-[#3B2D26]/15 shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#3B2D26]/10 bg-white">
          <div>
            <h2 className="font-editorial text-2xl font-medium text-[#3B2D26]">
              Tu Carrito ({summary.itemCount})
            </h2>
            <p className="text-xs text-[#766257]">
              Envío coordinado por WhatsApp
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar carrito"
            className="p-2 rounded-lg text-[#5D4C42] hover:bg-[#F5EFE6] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {summary.lineItems.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-editorial text-2xl text-[#3B2D26] mb-2">
                Tu carrito está vacío
              </p>
              <p className="text-sm text-[#766257]">
                Descubre nuestras prendas suaves pensadas para tu bebé.
              </p>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-[#3B2D26]/10">
                {summary.lineItems.map((line) => (
                  <li
                    key={`${line.product.id}-${line.size}`}
                    className="py-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-editorial text-lg text-[#3B2D26] truncate">
                        {line.product.name}
                      </p>
                      <p className="text-xs text-[#766257]">
                        Talla {line.size} · {formatCurrency(line.product.price)}
                      </p>
                      <div className="mt-2 inline-flex items-center rounded-md border border-[#3B2D26]/15 bg-white">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuantity(line.product.id, line.size, -1)
                          }
                          aria-label={`Restar uno de ${line.product.name}`}
                          className="p-1.5 text-[#3B2D26] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="px-2.5 text-xs font-mono-tabular">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuantity(line.product.id, line.size, 1)
                          }
                          aria-label={`Sumar uno de ${line.product.name}`}
                          className="p-1.5 text-[#3B2D26] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <span className="font-mono-tabular text-sm font-medium text-[#3B2D26]">
                        {formatCurrency(line.lineTotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(line.product.id, line.size)}
                        aria-label={`Eliminar ${line.product.name}`}
                        className="p-1 text-[#766257] hover:text-[#9E3F35] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <label
                  htmlFor="drawer-gift-note"
                  className="block text-xs font-medium text-[#5D4C42] mb-1.5"
                >
                  Nota de regalo / dedicatoria (opcional)
                </label>
                <textarea
                  id="drawer-gift-note"
                  rows={2}
                  value={giftNote}
                  onChange={(e) => onGiftNoteChange(e.target.value)}
                  placeholder="Escribe un mensaje tierno para la tarjeta…"
                  className="w-full rounded-xl border border-[#3B2D26]/15 bg-white px-3.5 py-2 text-sm text-[#3B2D26] focus:outline-none focus:border-[#B88B4E]"
                />
              </div>
            </>
          )}
        </div>

        <div className="border-t border-[#3B2D26]/10 bg-white px-6 py-5 space-y-3">
          <div className="flex justify-between text-xs text-[#766257]">
            <span>Subtotal</span>
            <span className="font-mono-tabular">
              {formatCurrency(summary.subtotal)}
            </span>
          </div>
          {summary.discountPercent > 0 && (
            <div className="flex justify-between text-xs text-[#5E755F]">
              <span>Descuento ({summary.discountPercent}%)</span>
              <span className="font-mono-tabular">
                -{formatCurrency(summary.discountAmount)}
              </span>
            </div>
          )}
          <div className="flex justify-between items-baseline pt-1">
            <span className="font-editorial text-xl text-[#3B2D26]">Total</span>
            <span className="font-mono-tabular text-lg font-semibold text-[#3B2D26]">
              {formatCurrency(summary.total)}
            </span>
          </div>

          {summary.lineItems.length > 0 && (
            <div className="space-y-2 pt-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Finalizar compra por WhatsApp"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B2D26] px-5 py-3 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#E6C79C]" aria-hidden="true" />
                <span>Finalizar compra</span>
              </a>
              <a
                href="#pedido"
                onClick={onClose}
                className="w-full inline-flex items-center justify-center rounded-xl border border-[#3B2D26]/15 px-4 py-2.5 text-xs font-medium text-[#3B2D26] hover:bg-[#F5EFE6] transition-colors"
              >
                Ver resumen editorial del pedido
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
