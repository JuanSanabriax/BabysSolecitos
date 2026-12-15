import React from 'react';
import { ShoppingBag } from 'lucide-react';
import type { BabyGender } from '../types';

interface HeaderBarProps {
  storeName: string;
  itemCount: number;
  onOpenCart: () => void;
  onSelectGenderSection: (gender: BabyGender | 'todos') => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  storeName,
  itemCount,
  onOpenCart,
  onSelectGenderSection,
}) => {
  return (
    <header className="sticky top-0 z-40 w-full bg-[#FBF8F3]/95 border-b border-[#3B2D26]/10 transition-colors duration-500">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#inicio"
          className="font-editorial text-2xl sm:text-[26px] font-semibold tracking-tight text-[#3B2D26] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B88B4E]"
        >
          {storeName}
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#766257]"
        >
          <a
            href="#catalogo"
            onClick={() => onSelectGenderSection('nina')}
            className="hover:text-[#3B2D26] transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
          >
            Niña
          </a>
          <a
            href="#catalogo"
            onClick={() => onSelectGenderSection('nino')}
            className="hover:text-[#3B2D26] transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
          >
            Niño
          </a>
          <a
            href="#catalogo"
            onClick={() => onSelectGenderSection('todos')}
            className="hover:text-[#3B2D26] transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
          >
            Catálogo
          </a>
          <a
            href="#esencia"
            className="hover:text-[#3B2D26] transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
          >
            Esencia
          </a>
          <a
            href="#pedido"
            className="hover:text-[#3B2D26] transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
          >
            Tu Pedido
          </a>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            data-testid="header-cart-button"
            aria-label={`Abrir carrito con ${itemCount} prendas`}
            className="inline-flex items-center gap-2 rounded-lg bg-[#3B2D26] px-4 py-2 text-xs sm:text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B88B4E]"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Carrito</span>
            <span
              data-testid="cart-count-badge"
              className="tabular-nums font-semibold text-[#E6C79C]"
            >
              ({itemCount})
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
