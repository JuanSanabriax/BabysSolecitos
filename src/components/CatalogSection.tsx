import React, { useMemo, useState } from 'react';
import { ChevronDown, Heart, SlidersHorizontal, X } from 'lucide-react';
import { COLLECTIONS } from '../data/collections';
import {
  ALL_BABY_GENDERS,
  PDP_SIZE_GRID,
  type BabyGender,
  type BabySize,
  type CatalogSortOption,
  type CollectionId,
  type HeaderCategoryTab,
  type Product,
} from '../types';
import {
  formatCurrency,
  getEffectivePricing,
  getProductColorChoices,
} from '../utils/commerce';
import { GarmentImagePreview } from './GarmentImagePreview';

interface CatalogSectionProps {
  products: Product[];
  activeTab: HeaderCategoryTab;
  searchQuery: string;
  favoritesOnly: boolean;
  favoriteIds: string[];
  onToggleFavorite: (productId: string) => void;
  onSelectProduct: (product: Product, initialColorIdx?: number) => void;
  onResetFilters: () => void;
}

const SORT_LABELS: Record<CatalogSortOption, string> = {
  recent: 'Más recientes',
  'price-asc': 'Menor precio',
  'price-desc': 'Mayor precio',
  'discount-desc': 'Mayor descuento',
};

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  products,
  activeTab,
  searchQuery,
  favoritesOnly,
  favoriteIds,
  onToggleFavorite,
  onSelectProduct,
  onResetFilters,
}) => {
  const [sortBy, setSortBy] = useState<CatalogSortOption>('recent');
  const [sortOpen, setSortOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [genderFilter, setGenderFilter] = useState<BabyGender | 'todos'>('todos');
  const [sizeFilter, setSizeFilter] = useState<BabySize | 'todas'>('todas');
  const [collectionFilter, setCollectionFilter] = useState<CollectionId | 'todas'>(
    'todas'
  );
  const [onlyDiscounted, setOnlyDiscounted] = useState(false);
  const [cardColorIdxMap, setCardColorIdxMap] = useState<Record<string, number>>({});

  const activeFilterCount =
    (genderFilter !== 'todos' ? 1 : 0) +
    (sizeFilter !== 'todas' ? 1 : 0) +
    (collectionFilter !== 'todas' ? 1 : 0) +
    (onlyDiscounted ? 1 : 0);

  const matchesBaseFilters = (
    p: Product,
    options: { ignoreGender?: boolean } = {}
  ): boolean => {
    const queryLower = searchQuery.trim().toLowerCase();

    if (activeTab === 'recien-nacido') {
      if (
        !p.sizes.includes('0-3M') &&
        !/reci[eé]n\s*nacid|0-3m|cl[ií]nica/i.test(`${p.name} ${p.description}`)
      ) {
        return false;
      }
    } else if (activeTab === 'bodies') {
      const isBody =
        p.garmentType === 'enterito' ||
        /body|enterito|mameluco/i.test(`${p.name} ${p.description}`);
      if (!isBody) return false;
    } else if (activeTab === 'conjuntos') {
      const isConjunto =
        p.garmentType === 'conjunto' ||
        p.garmentType === 'vestido' ||
        p.garmentType === 'abrigo' ||
        /conjunto|vestido|c[aá]rdigan|abrigo/i.test(`${p.name} ${p.description}`);
      if (!isConjunto) return false;
    }

    if (favoritesOnly && !favoriteIds.includes(p.id)) {
      return false;
    }

    if (!options.ignoreGender && genderFilter !== 'todos') {
      if (p.gender !== genderFilter) {
        return false;
      }
    }

    if (sizeFilter !== 'todas' && !p.sizes.includes(sizeFilter)) {
      return false;
    }

    if (collectionFilter !== 'todas' && p.collectionId !== collectionFilter) {
      return false;
    }

    if (onlyDiscounted && getEffectivePricing(p).discountPercent <= 0) {
      return false;
    }

    if (queryLower) {
      const haystack =
        `${p.name} ${p.description} ${p.fabricDetail} ${p.colorName ?? ''} ${p.garmentType}`.toLowerCase();
      if (!haystack.includes(queryLower)) return false;
    }

    return true;
  };

  const sectionCounts = useMemo(() => {
    const base = products.filter((p) =>
      matchesBaseFilters(p, { ignoreGender: true })
    );
    return {
      todos: base.length,
      nina: base.filter((p) => p.gender === 'nina').length,
      nino: base.filter((p) => p.gender === 'nino').length,
      unisex: base.filter((p) => p.gender === 'unisex').length,
    };
  }, [
    products,
    activeTab,
    favoritesOnly,
    favoriteIds,
    sizeFilter,
    collectionFilter,
    onlyDiscounted,
    searchQuery,
  ]);

  const filteredProducts = useMemo(() => {
    const list = products.filter((p) => matchesBaseFilters(p));

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    if (sortBy === 'discount-desc') {
      return [...list].sort(
        (a, b) =>
          getEffectivePricing(b).discountPercent -
          getEffectivePricing(a).discountPercent
      );
    }
    return list;
  }, [
    products,
    activeTab,
    favoritesOnly,
    favoriteIds,
    genderFilter,
    sizeFilter,
    collectionFilter,
    onlyDiscounted,
    searchQuery,
    sortBy,
  ]);

  const handleClearAll = () => {
    setGenderFilter('todos');
    setSizeFilter('todas');
    setCollectionFilter('todas');
    setOnlyDiscounted(false);
    onResetFilters();
  };

  const SECTION_TABS: Array<{
    id: BabyGender | 'todos';
    label: string;
    count: number;
  }> = [
    { id: 'todos', label: 'Todo', count: sectionCounts.todos },
    { id: 'nino', label: 'Niños', count: sectionCounts.nino },
    { id: 'nina', label: 'Niñas', count: sectionCounts.nina },
    { id: 'unisex', label: 'Unisex', count: sectionCounts.unisex },
  ];

  return (
    <section
      id="catalogo"
      className="py-12 px-5 sm:px-10 mx-auto max-w-7xl space-y-8"
      data-testid="catalog-section"
    >
      {/* Dedicated Visible Sections Bar: Todo · Niños · Niñas · Unisex */}
      <nav
        aria-label="Secciones por bebé"
        data-testid="catalog-gender-sections"
        className="flex flex-wrap items-center gap-x-4 sm:gap-x-9 gap-y-2 border-b border-[#3B2D26]/12"
      >
        {SECTION_TABS.map((sec) => {
          const active = genderFilter === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setGenderFilter(sec.id)}
              data-testid={`section-tab-${sec.id}`}
              aria-pressed={active}
              className={`inline-flex items-baseline gap-1 pb-3 -mb-px border-b-2 text-[11px] sm:text-sm font-medium uppercase tracking-[0.08em] sm:tracking-[0.14em] whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'border-[#3B2D26] text-[#3B2D26] font-semibold'
                  : 'border-transparent text-[#6E5C52] hover:text-[#3B2D26]'
              }`}
            >
              <span>{sec.label}</span>
              <span className="text-[10px] sm:text-[11px] font-mono-tabular font-normal text-[#8C7A70]">
                ({sec.count})
              </span>
            </button>
          );
        })}
      </nav>

      {/* Top H&M Baby Utility Bar: ORDENAR POR + left, FILTRO right */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#3B2D26]/12">
        <div className="relative">
          <button
            type="button"
            onClick={() => setSortOpen((v) => !v)}
            data-testid="catalog-sort-button"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#3B2D26] hover:text-[#9A7138] py-2 cursor-pointer"
          >
            <span>ORDENAR POR +</span>
            <span className="hidden sm:inline font-normal normal-case tracking-normal text-[#766257]">
              ({SORT_LABELS[sortBy]})
            </span>
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          {sortOpen && (
            <div
              className="absolute left-0 top-full mt-2 w-52 rounded-xl bg-white border border-[#3B2D26]/12 shadow-lg py-1.5 z-30"
              role="menu"
            >
              {(Object.keys(SORT_LABELS) as CatalogSortOption[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setSortBy(key);
                    setSortOpen(false);
                  }}
                  className={`w-full text-left px-4 py-2 text-xs transition-colors cursor-pointer ${
                    sortBy === key
                      ? 'bg-[#F5EFE6] font-semibold text-[#3B2D26]'
                      : 'text-[#5D4C42] hover:bg-[#FBF8F3]'
                  }`}
                >
                  {SORT_LABELS[key]}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-4">
          <span className="text-xs text-[#766257] font-mono-tabular hidden sm:inline">
            {filteredProducts.length} prendas
          </span>
          <button
            type="button"
            onClick={() => setFilterOpen((v) => !v)}
            data-testid="catalog-filter-button"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#3B2D26] hover:text-[#9A7138] py-2 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              FILTRO{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </span>
          </button>
        </div>
      </div>

      {/* Expandable Filter Panel */}
      {filterOpen && (
        <div
          className="rounded-2xl bg-white border border-[#3B2D26]/12 p-5 sm:p-6 space-y-5"
          data-testid="catalog-filter-panel"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#3B2D26]">
              Filtrar prendas
            </h2>
            <button
              type="button"
              onClick={() => setFilterOpen(false)}
              aria-label="Cerrar filtros"
              className="p-1.5 rounded-lg text-[#5D4C42] hover:bg-[#F5EFE6] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <p className="text-xs font-medium text-[#766257] mb-2">Sección</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setGenderFilter('todos')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    genderFilter === 'todos'
                      ? 'bg-[#3B2D26] text-[#FBF8F3]'
                      : 'bg-[#F5EFE6] text-[#5D4C42]'
                  }`}
                >
                  Todos
                </button>
                {ALL_BABY_GENDERS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGenderFilter(g.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      genderFilter === g.id
                        ? 'bg-[#3B2D26] text-[#FBF8F3]'
                        : 'bg-[#F5EFE6] text-[#5D4C42]'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#766257] mb-2">Talla</p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSizeFilter('todas')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    sizeFilter === 'todas'
                      ? 'bg-[#3B2D26] text-[#FBF8F3]'
                      : 'bg-[#F5EFE6] text-[#5D4C42]'
                  }`}
                >
                  Todas
                </button>
                {PDP_SIZE_GRID.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSizeFilter(sz)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      sizeFilter === sz
                        ? 'bg-[#3B2D26] text-[#FBF8F3]'
                        : 'bg-[#F5EFE6] text-[#5D4C42]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#766257] mb-2">Colección</p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCollectionFilter('todas')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    collectionFilter === 'todas'
                      ? 'bg-[#3B2D26] text-[#FBF8F3]'
                      : 'bg-[#F5EFE6] text-[#5D4C42]'
                  }`}
                >
                  Todas
                </button>
                {COLLECTIONS.map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => setCollectionFilter(col.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      collectionFilter === col.id
                        ? 'bg-[#3B2D26] text-[#FBF8F3]'
                        : 'bg-[#F5EFE6] text-[#5D4C42]'
                    }`}
                  >
                    {col.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#3B2D26]/10">
            <label className="inline-flex items-center gap-2 text-xs text-[#3B2D26] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyDiscounted}
                onChange={(e) => setOnlyDiscounted(e.target.checked)}
                className="rounded border-[#3B2D26]/30 accent-[#3B2D26]"
              />
              <span>Solo prendas con descuento</span>
            </label>

            <button
              type="button"
              onClick={handleClearAll}
              className="text-xs font-medium text-[#6E5C52] hover:text-[#3B2D26] underline cursor-pointer"
            >
              Restablecer filtros
            </button>
          </div>
        </div>
      )}

      {/* Active filter status note */}
      {(favoritesOnly || searchQuery.trim() || activeTab !== 'todo' || activeFilterCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#6E5C52]">
          <span>
            Mostrando {filteredProducts.length} prenda{filteredProducts.length === 1 ? '' : 's'}
            {favoritesOnly ? ' guardadas en Favoritos' : ''}
            {searchQuery.trim() ? ` para “${searchQuery.trim()}”` : ''}
          </span>
          <button
            type="button"
            onClick={handleClearAll}
            className="underline hover:text-[#3B2D26] cursor-pointer"
          >
            Ver todo el catálogo
          </button>
        </div>
      )}

      {/* Strictly Uniform H&M Baby Grid: 2 cols mobile, 4 cols desktop */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#3B2D26]/10 p-12 text-center space-y-3">
          <p className="font-editorial text-2xl text-[#3B2D26]">
            No encontramos prendas con ese filtro
          </p>
          <p className="text-sm text-[#766257]">
            Prueba limpiando los filtros o explorando toda la colección orgánica.
          </p>
          <button
            type="button"
            onClick={handleClearAll}
            className="mt-2 inline-flex items-center justify-center rounded-full bg-[#3B2D26] px-6 py-2.5 text-xs font-medium text-[#FBF8F3] cursor-pointer"
          >
            Ver todo el catálogo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-8">
          {filteredProducts.map((product) => {
            const isFav = favoriteIds.includes(product.id);
            const pricing = getEffectivePricing(product);
            const colorChoices = getProductColorChoices(product);
            const activeColorIdx = cardColorIdxMap[product.id] ?? 0;
            const activeColor = colorChoices[activeColorIdx] ?? colorChoices[0];
            const baseHex = colorChoices[0]?.hex ?? '#F5EFE2';

            return (
              <article
                key={product.id}
                data-testid={`product-card-${product.id}`}
                onClick={() => onSelectProduct(product, activeColorIdx)}
                className="group cursor-pointer flex flex-col"
              >
                {/* Uniform 3:4 Image Frame */}
                <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden bg-[#F5EFE6] shadow-[0_2px_10px_rgba(30,23,19,0.04)] group-hover:shadow-[0_14px_30px_rgba(30,23,19,0.09)] transition-shadow duration-300">
                  <div className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.03]">
                    <GarmentImagePreview
                      src={product.imageUrl}
                      alt={`${product.name} · ${activeColor.name}`}
                      baseHex={baseHex}
                      selectedHex={activeColor.hex}
                      isOriginalColor={activeColor.isOriginal}
                      loading="lazy"
                    />
                  </div>

                  {/* Top-Right Heart Icon */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(product.id);
                    }}
                    data-testid={`fav-btn-${product.id}`}
                    aria-label={
                      isFav ? `Quitar ${product.name} de favoritos` : `Guardar ${product.name} en favoritos`
                    }
                    className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/88 backdrop-blur-sm flex items-center justify-center text-[#3B2D26] hover:bg-white transition-colors shadow-xs cursor-pointer"
                  >
                    <Heart
                      className={`w-4 h-4 ${isFav ? 'fill-[#A63A2B] text-[#A63A2B]' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  {/* Bottom-Left Dark Discount Tag (only when discounted) */}
                  {pricing.discountPercent > 0 && (
                    <span className="absolute bottom-3 left-3 rounded-md bg-[#1C1613]/85 px-2 py-0.5 text-xs font-price-editorial font-semibold tracking-wide text-[#FBF8F3]">
                      -{pricing.discountPercent}%
                    </span>
                  )}
                </div>

                {/* Uniform Metadata Block Below Photo */}
                <div className="pt-3.5 space-y-1.5">
                  <h3 className="text-[11px] sm:text-xs font-medium uppercase tracking-[0.07em] text-[#3B2D26] line-clamp-2 min-h-[2rem] leading-snug group-hover:text-[#7A572A] transition-colors">
                    {product.name}
                  </h3>

                  <div className="flex items-baseline gap-2.5">
                    <span
                      className={`font-price-editorial text-[19px] sm:text-[21px] font-semibold leading-none ${
                        pricing.compareAtPrice ? 'text-[#A63A2B]' : 'text-[#231A16]'
                      }`}
                    >
                      {formatCurrency(pricing.currentPrice)}
                    </span>
                    {pricing.compareAtPrice && (
                      <span className="font-price-editorial text-sm text-[#8C7A70] line-through">
                        {formatCurrency(pricing.compareAtPrice)}
                      </span>
                    )}
                  </div>

                  {/* Interactive Color Swatch Buttons */}
                  <div className="flex items-center gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      {colorChoices.map((choice, cIdx) => {
                        const isSelected = cIdx === activeColorIdx;
                        return (
                          <button
                            key={choice.name}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCardColorIdxMap((prev) => ({
                                ...prev,
                                [product.id]: cIdx,
                              }));
                            }}
                            data-testid={`card-swatch-${product.id}-${cIdx}`}
                            aria-label={`Ver ${product.name} en color ${choice.name}`}
                            aria-pressed={isSelected}
                            className={`w-4 h-4 rounded-full transition-all cursor-pointer ${
                              isSelected
                                ? 'ring-1 ring-offset-2 ring-[#3B2D26] scale-105 border border-[#3B2D26]/30'
                                : 'border border-[#3B2D26]/20 hover:scale-110'
                            }`}
                            style={{ backgroundColor: choice.hex }}
                          />
                        );
                      })}
                    </div>
                    <span className="text-[11px] text-[#766257] truncate">
                      {activeColor.name}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
