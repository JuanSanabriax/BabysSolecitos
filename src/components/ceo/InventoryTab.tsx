import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpToLine,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { COLLECTIONS, getCollectionById } from '../../data/collections';
import {
  ALL_BABY_GENDERS,
  ALL_GARMENT_PATTERNS,
  ALL_GARMENT_TYPES,
  PDP_SIZE_GRID,
  type BabyGender,
  type BabySize,
  type CollectionId,
  type GarmentPattern3D,
  type GarmentType3D,
  type Product,
} from '../../types';
import {
  formatCurrency,
  getEffectivePricing,
  inferColorName,
  isProductSoldOut,
  validateProductInput,
} from '../../utils/commerce';
import {
  CEO_INVENTORY_CATEGORIES,
  filterCeoInventoryCategory,
  getProductStockCapacity,
  getProductTotalStock,
  isProductLowStock,
  type CeoInventoryCategory,
} from '../../utils/dashboardMetrics';
import { requestProductOptimization } from '../../utils/aiClient';
import { compressImageFile } from '../../utils/imageCompress';

interface InventoryTabProps {
  products: Product[];
  cloudConnected: boolean;
  externalSearch: string;
  openCreateSignal: number;
  onUpsertProduct: (product: Product, isNew: boolean) => Promise<void> | void;
  onDeleteProduct: (id: string) => Promise<void> | void;
  onToggleProductActive: (product: Product) => Promise<void> | void;
  onToggleProductSoldOut: (product: Product) => Promise<void> | void;
  onToggleProductFeatured: (product: Product) => Promise<void> | void;
  onReorderProducts: (nextProducts: Product[]) => Promise<void> | void;
  onRestockAllLow: () => Promise<void> | void;
}

const EMPTY_FORM: Omit<Product, 'id'> = {
  name: '',
  collectionId: 'rayito-de-sol',
  gender: 'unisex',
  price: 10,
  compareAtPrice: undefined,
  costPrice: 4.5,
  description: '',
  imageUrl: '',
  sizes: ['0-3M', '3-6M', '6-9M', '9-12M'],
  stockBySize: { '0-3M': 6, '3-6M': 6, '6-9M': 6, '9-12M': 6 },
  fabricDetail: '100% Algodón Suave Orgánico',
  garmentType: 'enterito',
  garmentColor: '#DFBC87',
  colorName: 'Arena',
  garmentPattern: 'liso',
  active: true,
  soldOut: false,
  featured: false,
};

const QUICK_COLOR_SWATCHES = [
  '#DFBC87',
  '#F5EFE2',
  '#EED8D4',
  '#9EAE9D',
  '#B0CADE',
  '#C83B3F',
  '#CBB195',
];

export const InventoryTab: React.FC<InventoryTabProps> = ({
  products,
  cloudConnected,
  externalSearch,
  openCreateSignal,
  onUpsertProduct,
  onDeleteProduct,
  onToggleProductActive,
  onToggleProductSoldOut,
  onToggleProductFeatured,
  onReorderProducts,
  onRestockAllLow,
}) => {
  const [categoryFilter, setCategoryFilter] =
    useState<CeoInventoryCategory>('Todas');
  const [localSearch, setLocalSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Product, 'id'>>(EMPTY_FORM);
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [compressInfo, setCompressInfo] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (openCreateSignal > 0) {
      startNewProduct();
    }
  }, [openCreateSignal]);

  const effectiveQuery = (localSearch || externalSearch).trim().toLowerCase();

  const lowStockProducts = useMemo(
    () => products.filter((p) => isProductLowStock(p)),
    [products]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (!filterCeoInventoryCategory(p, categoryFilter)) return false;
      if (effectiveQuery) {
        const hay =
          `${p.name} ${p.description} ${p.collectionId} ${p.colorName ?? ''} ${p.gender}`.toLowerCase();
        if (!hay.includes(effectiveQuery)) return false;
      }
      return true;
    });
  }, [products, categoryFilter, effectiveQuery]);

  const startNewProduct = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormMsg(null);
    setCompressInfo('');
    setModalOpen(true);
  };

  const startEditProduct = (p: Product) => {
    setEditingId(p.id);
    const stockMap: Partial<Record<BabySize, number>> = { ...(p.stockBySize ?? {}) };
    p.sizes.forEach((s) => {
      if (typeof stockMap[s] !== 'number') stockMap[s] = 6;
    });
    setForm({
      name: p.name,
      collectionId: p.collectionId,
      gender: p.gender ?? 'unisex',
      price: p.price,
      compareAtPrice: p.compareAtPrice,
      costPrice: p.costPrice ?? Math.round(p.price * 0.45 * 100) / 100,
      description: p.description,
      imageUrl: p.imageUrl,
      sizes: [...p.sizes],
      stockBySize: stockMap,
      fabricDetail: p.fabricDetail,
      garmentType: p.garmentType ?? 'enterito',
      garmentColor: p.garmentColor ?? '#DFBC87',
      colorName: inferColorName(p.garmentColor ?? '#DFBC87', p.colorName),
      garmentPattern: p.garmentPattern ?? 'liso',
      active: p.active !== false,
      soldOut: Boolean(p.soldOut),
      featured: Boolean(p.featured),
    });
    setFormMsg(null);
    setCompressInfo('');
    setModalOpen(true);
  };

  const moveProduct = (productId: string, direction: 'top' | 'up' | 'down') => {
    const idx = products.findIndex((item) => item.id === productId);
    if (idx < 0) return;
    const next = [...products];
    if (direction === 'top') {
      if (idx === 0) return;
      const [moved] = next.splice(idx, 1);
      next.unshift(moved);
    } else if (direction === 'up') {
      if (idx === 0) return;
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
    } else {
      if (idx >= next.length - 1) return;
      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
    }
    void onReorderProducts(next);
  };

  const toggleSize = (size: BabySize) => {
    setForm((prev) => {
      const exists = prev.sizes.includes(size);
      const nextSizes = exists
        ? prev.sizes.filter((s) => s !== size)
        : [...prev.sizes, size];
      const nextStock = { ...(prev.stockBySize ?? {}) };
      if (!exists && typeof nextStock[size] !== 'number') {
        nextStock[size] = 6;
      }
      return { ...prev, sizes: nextSizes, stockBySize: nextStock };
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, sizeKb } = await compressImageFile(file);
      setForm((prev) => ({ ...prev, imageUrl: dataUrl }));
      setCompressInfo(`Foto optimizada automáticamente (${sizeKb} KB).`);
    } catch {
      setFormMsg({
        type: 'err',
        text: 'No pudimos procesar la imagen seleccionada.',
      });
    }
  };

  const handleOptimizeWithAi = async () => {
    setAiGenerating(true);
    setFormMsg(null);
    const suggestion = await requestProductOptimization({
      name: form.name || 'Prenda orgánica Babysolecito',
      collectionId: form.collectionId,
      garmentType: form.garmentType,
      garmentColor: form.garmentColor,
      currentPrice: form.price,
      fabricDetail: form.fabricDetail,
    });

    setForm((prev) => ({
      ...prev,
      description: suggestion.description,
      fabricDetail: suggestion.fabricDetail,
      colorName: prev.colorName || suggestion.colorName,
      price: prev.price > 0 ? prev.price : suggestion.suggestedPrice,
      compareAtPrice:
        prev.compareAtPrice && prev.compareAtPrice > prev.price
          ? prev.compareAtPrice
          : suggestion.suggestedCompareAtPrice,
      costPrice: prev.costPrice ?? suggestion.suggestedCostPrice,
      sizes: prev.sizes.length > 0 ? prev.sizes : suggestion.recommendedSizes,
      stockBySize:
        prev.stockBySize && Object.keys(prev.stockBySize).length > 0
          ? prev.stockBySize
          : suggestion.stockBySize,
    }));
    setFormMsg({
      type: 'ok',
      text: `Asistente IA aplicó descripción orgánica, precio sugerido y margen (~${suggestion.marginPercent}%).`,
    });
    setAiGenerating(false);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateProductInput(form);
    if (!validation.valid) {
      setFormMsg({ type: 'err', text: validation.error ?? 'Revisa los campos.' });
      return;
    }

    const finalProductData: Omit<Product, 'id'> = {
      ...form,
      colorName: inferColorName(form.garmentColor, form.colorName),
    };

    if (editingId) {
      const updatedProduct: Product = { ...finalProductData, id: editingId };
      await onUpsertProduct(updatedProduct, false);
      setFormMsg({
        type: 'ok',
        text: cloudConnected
          ? 'Prenda actualizada y publicada en la nube.'
          : 'Prenda actualizada localmente.',
      });
    } else {
      const id =
        form.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') +
        '-' +
        Date.now().toString().slice(-4);
      const createdProduct: Product = { ...finalProductData, id };
      await onUpsertProduct(createdProduct, true);
      setEditingId(id);
      setFormMsg({
        type: 'ok',
        text: cloudConnected
          ? 'Prenda añadida y publicada para tus clientes.'
          : 'Prenda añadida al catálogo local.',
      });
    }
  };

  const profitMarginPercent =
    form.price > 0 && form.costPrice !== undefined && form.costPrice >= 0
      ? Math.round(((form.price - form.costPrice) / form.price) * 100)
      : null;

  return (
    <div className="space-y-6" data-testid="ceo-tab-inventory">
      {/* Low Stock Top Alert Banner */}
      {lowStockProducts.length > 0 && (
        <div
          data-testid="ceo-inventory-low-banner"
          className="rounded-2xl bg-[#FDF4E7] border border-[#B45309]/25 px-5 py-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0" aria-hidden="true" />
            <p className="text-xs sm:text-sm font-medium text-[#2C221E]">
              <strong>
                {lowStockProducts.length}{' '}
                {lowStockProducts.length === 1 ? 'prenda tiene' : 'prendas tienen'} stock bajo
              </strong>{' '}
              (menos de 5 unidades en alguna talla).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onRestockAllLow()}
            data-testid="ceo-inventory-restock-all"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2C221E] px-4 py-2 text-xs font-medium text-[#F5F3EE] hover:bg-[#42342E] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reabastecer todo</span>
          </button>
        </div>
      )}

      {/* Filter Pills + Search + Add CTA */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {CEO_INVENTORY_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                data-testid={`ceo-inv-cat-${cat.toLowerCase().replace(/\s+/g, '-')}`}
                className={`rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2C221E] text-[#F5F3EE]'
                    : 'bg-white text-[#5D4C42] border border-[#2C221E]/10 hover:text-[#2C221E]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="w-3.5 h-3.5 text-[#8C7A70] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Buscar prenda..."
              aria-label="Buscar prenda en Prendas y Stock"
              data-testid="ceo-inventory-search"
              className="w-full rounded-xl border border-[#2C221E]/12 bg-white pl-9 pr-3.5 py-2 text-xs text-[#2C221E]"
            />
          </div>
          <button
            type="button"
            onClick={startNewProduct}
            data-testid="ceo-add-product-btn"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2C221E] px-4 py-2 text-xs font-medium text-[#F5F3EE] hover:bg-[#42342E] cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Añadir Prenda</span>
          </button>
        </div>
      </div>

      {/* Uniform Bento Product Grid (2 cols mobile, 4 cols desktop) */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl bg-white p-12 text-center border border-[#2C221E]/8 space-y-2">
          <p className="font-editorial text-2xl text-[#2C221E]">
            No hay prendas en esta búsqueda
          </p>
          <p className="text-xs text-[#6E5C52]">
            Prueba cambiando la categoría o añade una prenda nueva.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {filteredProducts.map((p) => {
            const fullIdx = products.findIndex((item) => item.id === p.id);
            const totalStock = getProductTotalStock(p);
            const capacity = getProductStockCapacity(p);
            const ratio = Math.min(100, Math.round((totalStock / capacity) * 100));
            const low = isProductLowStock(p);
            const soldOut = isProductSoldOut(p);
            const isFeatured = Boolean(p.featured);
            const isActive = p.active !== false;
            const pricing = getEffectivePricing(p);

            return (
              <article
                key={p.id}
                data-testid={`ceo-product-card-${p.id}`}
                className={`rounded-2xl bg-white p-3.5 shadow-sm border border-[#2C221E]/8 flex flex-col justify-between gap-3 transition-opacity ${
                  isActive ? '' : 'opacity-70'
                }`}
              >
                <div className="space-y-3">
                  {/* Photo with corner price & status badges */}
                  <div className="relative aspect-[4/5] w-full rounded-xl bg-[#F5F3EE] overflow-hidden">
                    {p.imageUrl && (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        loading="lazy"
                        className={`w-full h-full object-cover ${
                          soldOut ? 'opacity-70 grayscale-[20%]' : ''
                        }`}
                      />
                    )}
                    <span className="absolute top-2.5 right-2.5 rounded-lg bg-[#2C221E]/90 px-2.5 py-1 text-xs font-mono-tabular font-semibold text-[#F5F3EE]">
                      {formatCurrency(pricing.currentPrice)}
                    </span>

                    <div className="absolute top-2.5 left-2.5 flex flex-col items-start gap-1">
                      <span className="rounded-md bg-white/92 px-1.5 py-0.5 text-[10px] font-mono-tabular font-semibold text-[#2C221E]">
                        #{fullIdx >= 0 ? fullIdx + 1 : '—'}
                      </span>
                      {soldOut && (
                        <span
                          data-testid={`ceo-soldout-badge-${p.id}`}
                          className="rounded-lg bg-[#9E3F35] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white"
                        >
                          Agotado
                        </span>
                      )}
                      {!isActive && (
                        <span className="rounded-lg bg-white/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#6E5C52]">
                          Pausada
                        </span>
                      )}
                      {isFeatured && (
                        <span className="rounded-lg bg-[#E6C79C] px-2 py-0.5 text-[10px] font-semibold text-[#2C221E]">
                          ★ Destacada
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Title & Category + Visibility Toggle Switch */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-semibold text-[#2C221E] line-clamp-2 leading-snug">
                        {p.name}
                      </h3>
                      <p className="text-[11px] text-[#6E5C52] mt-0.5 truncate">
                        {getCollectionById(p.collectionId).name}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={isActive}
                      aria-label={
                        isActive ? `Pausar ${p.name}` : `Activar ${p.name}`
                      }
                      title={isActive ? 'Visible en tienda' : 'Oculta en tienda'}
                      data-testid={`ceo-toggle-active-${p.id}`}
                      onClick={() => void onToggleProductActive(p)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                        isActive ? 'bg-[#5E755F]' : 'bg-[#D6CFC5]'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                          isActive ? 'translate-x-4.5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Stock Bar, Sold-Out Toggle, Priority & Actions */}
                <div className="space-y-2.5 pt-1 border-t border-[#2C221E]/8">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={`font-medium ${
                          soldOut
                            ? 'text-[#9E3F35]'
                            : low
                              ? 'text-[#B45309]'
                              : 'text-[#5E755F]'
                        }`}
                      >
                        {soldOut ? 'Agotado' : low ? 'Stock bajo' : 'En stock'}
                      </span>
                      <span className="font-mono-tabular text-[#6E5C52]">
                        {totalStock} u.
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#F0ECE4] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          soldOut
                            ? 'bg-[#9E3F35]'
                            : low
                              ? 'bg-[#D97706]'
                              : 'bg-[#5E755F]'
                        }`}
                        style={{ width: `${soldOut ? 0 : ratio}%` }}
                      />
                    </div>
                  </div>

                  {/* Quick CEO Sold-Out & Featured Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void onToggleProductSoldOut(p)}
                      data-testid={`ceo-toggle-soldout-${p.id}`}
                      className={`flex-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        soldOut
                          ? 'bg-[#9E3F35] text-white hover:bg-[#82322A]'
                          : 'bg-[#F5F3EE] text-[#2C221E] hover:bg-[#EAE5DC]'
                      }`}
                    >
                      {soldOut ? 'Reponer stock' : 'Marcar agotado'}
                    </button>

                    <button
                      type="button"
                      onClick={() => void onToggleProductFeatured(p)}
                      data-testid={`ceo-toggle-featured-${p.id}`}
                      title={
                        isFeatured
                          ? 'Quitar de destacadas al inicio'
                          : 'Destacar al inicio de la tienda'
                      }
                      aria-label={
                        isFeatured ? `Quitar destacado de ${p.name}` : `Destacar ${p.name}`
                      }
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        isFeatured
                          ? 'bg-[#E6C79C] text-[#2C221E]'
                          : 'bg-[#F5F3EE] text-[#6E5C52] hover:text-[#2C221E]'
                      }`}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${isFeatured ? 'fill-[#2C221E]' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  {/* Order Priority + Edit/Delete */}
                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <div className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={fullIdx <= 0}
                        onClick={() => moveProduct(p.id, 'top')}
                        title="Mover al inicio del catálogo"
                        aria-label={`Mover ${p.name} al inicio`}
                        data-testid={`ceo-move-top-${p.id}`}
                        className="p-1 rounded-md text-[#6E5C52] hover:bg-[#F5F3EE] hover:text-[#2C221E] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUpToLine className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={fullIdx <= 0}
                        onClick={() => moveProduct(p.id, 'up')}
                        title="Subir prioridad"
                        aria-label={`Subir ${p.name}`}
                        data-testid={`ceo-move-up-${p.id}`}
                        className="p-1 rounded-md text-[#6E5C52] hover:bg-[#F5F3EE] hover:text-[#2C221E] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={fullIdx < 0 || fullIdx >= products.length - 1}
                        onClick={() => moveProduct(p.id, 'down')}
                        title="Bajar prioridad"
                        aria-label={`Bajar ${p.name}`}
                        data-testid={`ceo-move-down-${p.id}`}
                        className="p-1 rounded-md text-[#6E5C52] hover:bg-[#F5F3EE] hover:text-[#2C221E] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditProduct(p)}
                        data-testid={`ceo-edit-product-${p.id}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#5D4C42] hover:bg-[#F5F3EE] hover:text-[#2C221E] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" aria-hidden="true" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteProduct(p.id)}
                        aria-label={`Eliminar ${p.name}`}
                        className="inline-flex items-center gap-1 rounded-lg p-1 text-[11px] font-medium text-[#8C7A70] hover:bg-[#FDF0ED] hover:text-[#9E3F35] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Garment Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C221E]/55 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Editar prenda' : 'Añadir nueva prenda'}
          data-testid="ceo-product-modal"
        >
          <form
            onSubmit={(e) => void handleSaveProduct(e)}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-[#2C221E]/10 p-6 sm:p-7 shadow-2xl space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#2C221E]/10">
              <h3 className="font-editorial text-2xl font-medium text-[#2C221E]">
                {editingId ? 'Editar prenda' : 'Añadir nueva prenda'}
              </h3>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleOptimizeWithAi()}
                  disabled={aiGenerating}
                  data-testid="ceo-ai-optimize-button"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E6C79C]/55 px-3.5 py-2 text-xs font-semibold text-[#2C221E] hover:bg-[#E6C79C]/85 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{aiGenerating ? 'Redactando…' : 'Optimizar con IA'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Cerrar modal de prenda"
                  className="p-2 rounded-xl text-[#6E5C52] hover:bg-[#F5F3EE] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                  Nombre de la prenda
                </label>
                <input
                  type="text"
                  data-testid="ceo-prod-name"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Ej: Body Sol de Algodón Orgánico"
                  className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm text-[#2C221E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                  Colección
                </label>
                <select
                  value={form.collectionId}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      collectionId: e.target.value as CollectionId,
                    }))
                  }
                  className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm text-[#2C221E]"
                >
                  {COLLECTIONS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                  Precio actual (USD)
                </label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={form.price}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      price: parseFloat(e.target.value) || 0,
                    }))
                  }
                  className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm font-mono-tabular text-[#2C221E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                  Precio anterior tachado (opcional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={form.compareAtPrice ?? ''}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setForm((f) => ({
                      ...f,
                      compareAtPrice: Number.isFinite(val) && val > 0 ? val : undefined,
                    }));
                  }}
                  className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm font-mono-tabular text-[#2C221E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                  Costo unitario (USD){' '}
                  {profitMarginPercent !== null ? `· Margen ${profitMarginPercent}%` : ''}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={form.costPrice ?? ''}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      costPrice: parseFloat(e.target.value) || 0,
                    }))
                  }
                  className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm font-mono-tabular text-[#2C221E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                  Sección
                </label>
                <select
                  value={form.gender}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, gender: e.target.value as BabyGender }))
                  }
                  className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm text-[#2C221E]"
                >
                  {ALL_BABY_GENDERS.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                  Tipo
                </label>
                <select
                  value={form.garmentType}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      garmentType: e.target.value as GarmentType3D,
                    }))
                  }
                  className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs text-[#2C221E]"
                >
                  {ALL_GARMENT_TYPES.map((gt) => (
                    <option key={gt.id} value={gt.id}>
                      {gt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                  Estampado
                </label>
                <select
                  value={form.garmentPattern}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      garmentPattern: e.target.value as GarmentPattern3D,
                    }))
                  }
                  className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs text-[#2C221E]"
                >
                  {ALL_GARMENT_PATTERNS.map((gp) => (
                    <option key={gp.id} value={gp.id}>
                      {gp.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                  Color principal
                </label>
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  {QUICK_COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          garmentColor: hex,
                          colorName: inferColorName(hex),
                        }))
                      }
                      aria-label={`Color ${hex}`}
                      className={`w-6 h-6 rounded-full border cursor-pointer ${
                        form.garmentColor.toUpperCase() === hex
                          ? 'ring-2 ring-[#2C221E] ring-offset-1'
                          : 'border-[#2C221E]/25'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                Tela orgánica / detalle
              </label>
              <input
                type="text"
                value={form.fabricDetail}
                onChange={(e) =>
                  setForm((f) => ({ ...f, fabricDetail: e.target.value }))
                }
                className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm text-[#2C221E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                Descripción orgánica de la prenda
              </label>
              <textarea
                rows={3}
                data-testid="ceo-prod-desc"
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
                className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm text-[#2C221E]"
              />
            </div>

            {/* Sold Out & Featured Priority Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-start gap-2.5 rounded-xl border border-[#2C221E]/12 bg-[#F5F3EE]/60 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="ceo-prod-soldout-toggle"
                  checked={Boolean(form.soldOut)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setForm((f) => {
                      if (!checked) {
                        const hasAnyStock = f.sizes.some(
                          (sz) => (f.stockBySize?.[sz] ?? 6) > 0
                        );
                        if (!hasAnyStock) {
                          const restored: Partial<Record<BabySize, number>> = {
                            ...(f.stockBySize ?? {}),
                          };
                          f.sizes.forEach((sz) => {
                            restored[sz] = 6;
                          });
                          return { ...f, soldOut: false, stockBySize: restored };
                        }
                      }
                      return { ...f, soldOut: checked };
                    });
                  }}
                  className="mt-0.5 rounded accent-[#9E3F35]"
                />
                <span className="text-xs text-[#2C221E]">
                  <strong className="block font-semibold">Marcar como Agotado</strong>
                  <span className="text-[11px] text-[#6E5C52]">
                    Muestra etiqueta “Agotado” en la tienda y bloquea compras.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-[#2C221E]/12 bg-[#F5F3EE]/60 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="ceo-prod-featured-toggle"
                  checked={Boolean(form.featured)}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, featured: e.target.checked }))
                  }
                  className="mt-0.5 rounded accent-[#2C221E]"
                />
                <span className="text-xs text-[#2C221E]">
                  <strong className="block font-semibold">Destacar al inicio ★</strong>
                  <span className="text-[11px] text-[#6E5C52]">
                    Posiciona esta prenda en los primeros lugares del catálogo.
                  </span>
                </span>
              </label>
            </div>

            {/* Sizes & Stock per size */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#5D4C42]">
                Tallas disponibles y stock inicial (pon 0 si alguna talla se agotó)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PDP_SIZE_GRID.map((size) => {
                  const selected = form.sizes.includes(size);
                  return (
                    <div
                      key={size}
                      className={`rounded-xl border p-2 flex items-center justify-between gap-2 ${
                        selected
                          ? 'border-[#2C221E] bg-[#F5F3EE]'
                          : 'border-[#2C221E]/10 bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSize(size)}
                        className="text-xs font-semibold text-[#2C221E] cursor-pointer"
                      >
                        {size}
                      </button>
                      {selected && (
                        <input
                          type="number"
                          min="0"
                          max="999"
                          aria-label={`Stock ${size}`}
                          value={form.stockBySize?.[size] ?? 6}
                          onChange={(e) => {
                            const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                            setForm((f) => ({
                              ...f,
                              stockBySize: { ...(f.stockBySize ?? {}), [size]: val },
                            }));
                          }}
                          className="w-12 rounded-lg border border-[#2C221E]/15 bg-white px-1.5 py-1 text-center text-xs font-mono-tabular text-[#2C221E]"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Photo Upload */}
            <div className="rounded-xl bg-[#F5F3EE] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {form.imageUrl && (
                  <img
                    src={form.imageUrl}
                    alt="Vista previa"
                    className="w-14 h-14 rounded-xl object-cover border border-[#2C221E]/10 bg-white"
                  />
                )}
                <div>
                  <p className="text-xs font-medium text-[#2C221E]">
                    Fotografía de la prenda
                  </p>
                  <p className="text-[11px] text-[#6E5C52]">
                    {compressInfo || 'Se optimiza automáticamente para carga rápida.'}
                  </p>
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePhotoUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2C221E]/20 bg-white px-3.5 py-2 text-xs font-medium text-[#2C221E] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Subir foto</span>
              </button>
            </div>

            {formMsg && (
              <p
                className={`text-xs font-medium ${
                  formMsg.type === 'ok' ? 'text-[#5E755F]' : 'text-[#9E3F35]'
                }`}
              >
                {formMsg.text}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-[#2C221E]/18 bg-white px-4 py-2.5 text-xs font-medium text-[#5D4C42] cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="submit"
                data-testid="ceo-prod-save-btn"
                className="rounded-xl bg-[#2C221E] px-5 py-2.5 text-xs font-medium text-[#F5F3EE] hover:bg-[#42342E] cursor-pointer"
              >
                {editingId ? 'Guardar cambios' : 'Publicar prenda'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
