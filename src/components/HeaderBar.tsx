import React, { useState } from 'react';
import { Heart, Search, ShoppingBag, X } from 'lucide-react';
import type { HeaderCategoryTab } from '../types';

interface HeaderBarProps {
  storeName: string;
  logoUrl: string;
  itemCount: number;
  favoritesCount: number;
  favoritesActive: boolean;
  activeTab: HeaderCategoryTab;
  searchQuery: string;
  onSelectTab: (tab: HeaderCategoryTab) => void;
  onSearchChange: (q: string) => void;
  onToggleFavoritesOnly: () => void;
  onOpenCart: () => void;
  onNavigateHome: () => void;
}

const NAV_TABS: Array<{ id: HeaderCategoryTab; label: string }> = [
  { id: 'todo', label: 'TODO' },
  { id: 'recien-nacido', label: 'RECIÉN NACIDO' },
  { id: 'bodies', label: 'BODIES' },
  { id: 'conjuntos', label: 'CONJUNTOS' },
];

export const HeaderBar: React.FC<HeaderBarProps> = ({
  storeName,
  logoUrl,
  itemCount,
  favoritesCount,
  favoritesActive,
  activeTab,
  searchQuery,
  onSelectTab,
  onSearchChange,
  onToggleFavoritesOnly,
  onOpenCart,
  onNavigateHome,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-[#FBF8F3]/95 backdrop-blur-md border-b border-[#3B2D26]/10 no-print">
      <div className="mx-auto max-w-7xl px-5 sm:px-10 h-16 flex items-center justify-between gap-4">
        {/* Left: Brand Logo + Wordmark */}
        <button
          type="button"
          onClick={onNavigateHome}
          data-testid="header-brand-home"
          className="inline-flex items-center gap-2.5 text-left shrink-0 cursor-pointer group"
        >
          <img
            src={logoUrl || '/assets/babysolecito-sun-boutique.jpg'}
            alt={`${storeName} logo`}
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-full object-cover border border-[#3B2D26]/10 shrink-0"
          />
          <span className="font-editorial text-xl sm:text-2xl font-medium tracking-tight text-[#3B2D26] group-hover:text-[#9A7138] transition-colors">
            {storeName}
          </span>
        </button>

        {/* Center: Strictly 4 Editorial Links */}
        <nav
          aria-label="Categorías principales"
          className="hidden md:flex items-center gap-7"
          data-testid="header-nav-links"
        >
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id && !favoritesActive;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                data-testid={`nav-tab-${tab.id}`}
                className={`text-xs font-medium tracking-[0.14em] uppercase whitespace-nowrap py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#3B2D26] text-[#3B2D26]'
                    : 'border-transparent text-[#6E5C52] hover:text-[#3B2D26]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Minimal Icons (Search, Favorites, Bag) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            data-testid="header-search-toggle"
            aria-label="Buscar prendas"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full text-[#3B2D26] hover:bg-[#3B2D26]/5 transition-colors cursor-pointer"
          >
            {searchOpen ? (
              <X className="w-[18px] h-[18px]" aria-hidden="true" />
            ) : (
              <Search className="w-[18px] h-[18px]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleFavoritesOnly}
            data-testid="header-favorites-toggle"
            aria-label="Ver favoritos"
            className={`relative inline-flex items-center justify-center w-10 h-10 rounded-full transition-colors cursor-pointer ${
              favoritesActive
                ? 'bg-[#3B2D26] text-[#FBF8F3]'
                : 'text-[#3B2D26] hover:bg-[#3B2D26]/5'
            }`}
          >
            <Heart
              className={`w-[18px] h-[18px] ${favoritesActive ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
            {favoritesCount > 0 && (
              <span
                className={`absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-mono-tabular font-semibold flex items-center justify-center ${
                  favoritesActive
                    ? 'bg-[#FBF8F3] text-[#3B2D26]'
                    : 'bg-[#A63A2B] text-white'
                }`}
              >
                {favoritesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            data-testid="header-cart-button"
            aria-label="Abrir bolsa de compras"
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-full text-[#3B2D26] hover:bg-[#3B2D26]/5 transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-[18px] h-[18px]" aria-hidden="true" />
            {itemCount > 0 && (
              <span
                data-testid="cart-badge"
                className="absolute top-1.5 right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#3B2D26] text-[#FBF8F3] text-[10px] font-mono-tabular font-semibold flex items-center justify-center"
              >
                {itemCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Compact 4-Link Strip */}
      <nav
        aria-label="Categorías móvil"
        className="md:hidden border-t border-[#3B2D26]/10 px-4 py-2 flex items-center justify-between gap-2 overflow-x-auto"
      >
        {NAV_TABS.map((tab) => {
          const isActive = activeTab === tab.id && !favoritesActive;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`text-[11px] font-medium tracking-[0.1em] uppercase whitespace-nowrap px-2 py-1 border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'border-[#3B2D26] text-[#3B2D26]'
                  : 'border-transparent text-[#6E5C52]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Expandable Slim Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#3B2D26]/10 bg-white px-5 sm:px-10 py-3">
          <div className="mx-auto max-w-2xl flex items-center gap-2">
            <Search className="w-4 h-4 text-[#766257] shrink-0" aria-hidden="true" />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar body, enterito, vestido, algodón, color…"
              aria-label="Buscar en catálogo"
              data-testid="header-search-input"
              className="flex-1 bg-transparent text-sm text-[#3B2D26] placeholder:text-[#8C7A70] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="text-xs text-[#6E5C52] hover:text-[#3B2D26] underline cursor-pointer"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
