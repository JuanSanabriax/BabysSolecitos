import React, { useState } from 'react';
import { Check, ShoppingBag } from 'lucide-react';
import { COLLECTIONS, getCollectionById } from '../data/collections';
import {
  ALL_GARMENT_TYPES,
  type BabyGender,
  type BabySize,
  type CollectionId,
  type GarmentType3D,
  type Product,
} from '../types';
import { formatCurrency } from '../utils/commerce';

interface CatalogSectionProps {
  products: Product[];
  activeCollectionFilter: CollectionId | 'todas';
  onFilterChange: (filter: CollectionId | 'todas') => void;
  activeGenderFilter: BabyGender | 'todos';
  onGenderFilterChange: (gender: BabyGender | 'todos') => void;
  onAddToCart: (product: Product, size: BabySize) => void;
}

const GARMENT_LABEL_MAP: Record<GarmentType3D, string> = {
  enterito: 'Enterito',
  vestido: 'Vestido',
  conjunto: 'Conjunto',
  abrigo: 'Abrigo',
  pijama: 'Pijama',
};

const GENDER_LABEL_MAP: Record<BabyGender, string> = {
  nina: 'Niña',
  nino: 'Niño',
  unisex: 'Unisex',
};

const ProductCard: React.FC<{
  product: Product;
  onAddToCart: (product: Product, size: BabySize) => void;
}> = ({ product, onAddToCart }) => {
  const [selectedSize, setSelectedSize] = useState<BabySize>(
    product.sizes[0] ?? '0-3M'
  );
  const [justAdded, setJustAdded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const collection = getCollectionById(product.collectionId);

  const handleAdd = () => {
    const validSize = product.sizes.includes(selectedSize)
      ? selectedSize
      : product.sizes[0] ?? '0-3M';
    onAddToCart(product, validSize);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article
      data-testid={`product-card-${product.id}`}
      className="flex flex-col rounded-2xl bg-white border border-[#3B2D26]/10 overflow-hidden transition-all duration-200 hover:-translate-y-0.5"
    >
      {/* Full-Garment Studio Photo Container */}
      <div className="relative aspect-[4/5] w-full bg-white overflow-hidden border-b border-[#3B2D26]/8">
        {!imgFailed && product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain p-3 transition-transform duration-500 hover:scale-[1.03]"
          />
        ) : (
          <div
            className="w-full h-full flex flex-col items-center justify-center p-6 text-center"
            style={{ backgroundColor: collection.surfaceHex }}
          >
            <svg
              viewBox="0 0 64 64"
              className="w-10 h-10 text-[#B88B4E] mb-2"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <path d="M22 14c2 4 6 6 10 6s8-2 10-6l10 8-6 10-6-4v22H24V28l-6 4-6-10 10-8z" />
            </svg>
            <span className="font-editorial text-xl text-[#3B2D26]">
              {product.name}
            </span>
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        {/* Zero-Pill Metadata */}
        <p className="text-xs text-[#766257] mb-1.5 flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-full border border-[#3B2D26]/20 shrink-0"
            style={{ backgroundColor: product.garmentColor }}
            aria-hidden="true"
          />
          <span>
            {GENDER_LABEL_MAP[product.gender ?? 'unisex']} · {collection.name} ·{' '}
            {GARMENT_LABEL_MAP[product.garmentType]} · {product.fabricDetail}
          </span>
        </p>

        <div className="flex items-baseline justify-between gap-3 mb-2">
          <h3 className="font-editorial text-2xl font-medium text-[#3B2D26] leading-snug">
            {product.name}
          </h3>
          <span className="text-base font-semibold text-[#3B2D26] tabular-nums shrink-0">
            {formatCurrency(product.price)}
          </span>
        </div>

        <p className="text-sm leading-relaxed text-[#766257] mb-5 flex-1">
          {product.description}
        </p>

        {/* Size Selector */}
        <div className="mb-4">
          <p className="text-xs font-medium text-[#5D4C42] mb-2">
            Talla del bebé
          </p>
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label={`Tallas para ${product.name}`}
          >
            {product.sizes.map((size) => {
              const active = selectedSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSelectedSize(size)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors min-h-[36px] min-w-[46px] cursor-pointer ${
                    active
                      ? 'bg-[#3B2D26] text-[#FBF8F3]'
                      : 'bg-[#F5EFE6] text-[#5D4C42] hover:bg-[#EBDCC8] hover:text-[#3B2D26]'
                  }`}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary Action: Add to Cart */}
        <div>

          <button
            type="button"
            onClick={handleAdd}
            data-testid={`add-to-cart-${product.id}`}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors min-h-[44px] cursor-pointer ${
              justAdded
                ? 'bg-[#5E755F] text-white'
                : 'bg-[#3B2D26] text-[#FBF8F3] hover:bg-[#4F3D34]'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Añadida al carrito</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                <span>Añadir al carrito</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
};

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  products,
  activeCollectionFilter,
  onFilterChange,
  activeGenderFilter,
  onGenderFilterChange,
  onAddToCart,
}) => {
  const [garmentTypeFilter, setGarmentTypeFilter] = useState<
    GarmentType3D | 'todos'
  >('todos');

  const ninaCount = products.filter((p) => p.gender === 'nina').length;
  const ninoCount = products.filter((p) => p.gender === 'nino').length;
  const unisexCount = products.filter((p) => p.gender === 'unisex').length;

  const filteredProducts = products.filter((p) => {
    const matchGender =
      activeGenderFilter === 'todos' ||
      (p.gender ?? 'unisex') === activeGenderFilter;
    const matchCol =
      activeCollectionFilter === 'todas' ||
      p.collectionId === activeCollectionFilter;
    const matchType =
      garmentTypeFilter === 'todos' || p.garmentType === garmentTypeFilter;
    return matchGender && matchCol && matchType;
  });

  return (
    <section
      id="catalogo"
      className="py-16 sm:py-24 border-b border-[#3B2D26]/10"
      style={{ backgroundColor: 'var(--bs-bg)' }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#766257] mb-2">
              Stock Completo Boutique · Todo a $10.00
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#3B2D26]">
              Colección completa de algodón orgánico para tu bebé
            </h2>
          </div>

          {/* Dedicated Sección Niña y Niño Cards */}
          <div
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            aria-label="Secciones Niña y Niño"
          >
            <button
              type="button"
              onClick={() =>
                onGenderFilterChange(
                  activeGenderFilter === 'nina' ? 'todos' : 'nina'
                )
              }
              data-testid="section-card-nina"
              className={`group text-left rounded-2xl border p-5 sm:p-6 transition-all cursor-pointer ${
                activeGenderFilter === 'nina'
                  ? 'border-[#A66F68] bg-[#F7EBE7] ring-1 ring-[#A66F68]/40'
                  : 'border-[#3B2D26]/12 bg-[#FAF2EF] hover:border-[#A66F68]/60'
              }`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[11px] uppercase tracking-[0.16em] text-[#8E5B55]">
                  Sección Especial
                </span>
                <span className="font-mono-tabular text-xs font-medium text-[#766257]">
                  {ninaCount} prendas
                </span>
              </div>
              <h3 className="font-editorial text-2xl sm:text-3xl font-medium text-[#3B2D26] mt-1">
                Bebé Niña
              </h3>
              <p className="text-xs sm:text-sm text-[#6E5951] mt-1">
                Vestidos, lazos delicados, flores y tonos rosa empolvado.
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                onGenderFilterChange(
                  activeGenderFilter === 'nino' ? 'todos' : 'nino'
                )
              }
              data-testid="section-card-nino"
              className={`group text-left rounded-2xl border p-5 sm:p-6 transition-all cursor-pointer ${
                activeGenderFilter === 'nino'
                  ? 'border-[#5E755F] bg-[#EAF0F4] ring-1 ring-[#5E755F]/40'
                  : 'border-[#3B2D26]/12 bg-[#F1F5F8] hover:border-[#5E755F]/60'
              }`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[11px] uppercase tracking-[0.16em] text-[#4E6476]">
                  Sección Especial
                </span>
                <span className="font-mono-tabular text-xs font-medium text-[#5A6B78]">
                  {ninoCount} prendas
                </span>
              </div>
              <h3 className="font-editorial text-2xl sm:text-3xl font-medium text-[#3B2D26] mt-1">
                Bebé Niño
              </h3>
              <p className="text-xs sm:text-sm text-[#586672] mt-1">
                Azules serenos, denim suave, avioncitos, ositos y diseños clásicos.
              </p>
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {/* Gender Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#F5EFE6] border border-[#3B2D26]/10 self-start"
                role="tablist"
                aria-label="Filtrar por sección niño o niña"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeGenderFilter === 'todos'}
                  onClick={() => onGenderFilterChange('todos')}
                  data-testid="gender-tab-todos"
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap min-h-[40px] cursor-pointer ${
                    activeGenderFilter === 'todos'
                      ? 'bg-white text-[#3B2D26] shadow-xs'
                      : 'text-[#766257] hover:text-[#3B2D26]'
                  }`}
                >
                  Todas ({products.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeGenderFilter === 'nina'}
                  onClick={() => onGenderFilterChange('nina')}
                  data-testid="gender-tab-nina"
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap min-h-[40px] cursor-pointer ${
                    activeGenderFilter === 'nina'
                      ? 'bg-white text-[#3B2D26] shadow-xs'
                      : 'text-[#766257] hover:text-[#3B2D26]'
                  }`}
                >
                  Niña ({ninaCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeGenderFilter === 'nino'}
                  onClick={() => onGenderFilterChange('nino')}
                  data-testid="gender-tab-nino"
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap min-h-[40px] cursor-pointer ${
                    activeGenderFilter === 'nino'
                      ? 'bg-white text-[#3B2D26] shadow-xs'
                      : 'text-[#766257] hover:text-[#3B2D26]'
                  }`}
                >
                  Niño ({ninoCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeGenderFilter === 'unisex'}
                  onClick={() => onGenderFilterChange('unisex')}
                  data-testid="gender-tab-unisex"
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap min-h-[40px] cursor-pointer ${
                    activeGenderFilter === 'unisex'
                      ? 'bg-white text-[#3B2D26] shadow-xs'
                      : 'text-[#766257] hover:text-[#3B2D26]'
                  }`}
                >
                  Unisex ({unisexCount})
                </button>
              </div>

              {/* Secondary Garment Category Filter */}
              <div className="flex items-center gap-2 self-start lg:self-auto">
                <label
                  htmlFor="catalog-garment-filter"
                  className="text-xs font-medium text-[#5D4C42] whitespace-nowrap"
                >
                  Categoría:
                </label>
                <select
                  id="catalog-garment-filter"
                  value={garmentTypeFilter}
                  onChange={(e) =>
                    setGarmentTypeFilter(
                      e.target.value as GarmentType3D | 'todos'
                    )
                  }
                  className="rounded-xl border border-[#3B2D26]/15 bg-white px-3.5 py-2 text-xs font-medium text-[#3B2D26] min-h-[40px] cursor-pointer"
                >
                  <option value="todos">Todos los modelos</option>
                  {ALL_GARMENT_TYPES.map((gt) => (
                    <option key={gt.id} value={gt.id}>
                      {gt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Collection Filter Tabs */}
            <div className="inline-flex flex-wrap lg:flex-nowrap items-center gap-1.5 p-1.5 rounded-xl bg-[#F5EFE6] border border-[#3B2D26]/10 self-start">
              <button
                type="button"
                onClick={() => onFilterChange('todas')}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap min-h-[40px] cursor-pointer ${
                  activeCollectionFilter === 'todas'
                    ? 'bg-white text-[#3B2D26] shadow-xs'
                    : 'text-[#766257] hover:text-[#3B2D26]'
                }`}
              >
                Todas las colecciones
              </button>
              {COLLECTIONS.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => onFilterChange(col.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap min-h-[40px] cursor-pointer ${
                    activeCollectionFilter === col.id
                      ? 'bg-white text-[#3B2D26] shadow-xs'
                      : 'text-[#766257] hover:text-[#3B2D26]'
                  }`}
                >
                  {col.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-[#3B2D26]/10 bg-white p-12 text-center">
            <p className="font-editorial text-2xl text-[#3B2D26] mb-2">
              No hay prendas con esa combinación de filtros
            </p>
            <p className="text-sm text-[#766257] mb-4">
              Muestra todo el catálogo disponible para descubrir las prendas orgánicas a $10.00.
            </p>
            <button
              type="button"
              onClick={() => {
                onGenderFilterChange('todos');
                onFilterChange('todas');
                setGarmentTypeFilter('todos');
              }}
              className="rounded-lg bg-[#3B2D26] px-5 py-2.5 text-sm font-medium text-[#FBF8F3] cursor-pointer"
            >
              Ver todas las prendas
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
