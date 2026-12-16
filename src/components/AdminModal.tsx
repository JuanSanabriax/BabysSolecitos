import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Download,
  FileText,
  Globe,
  Image as ImageIcon,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { COLLECTIONS, getCollectionById } from '../data/collections';
import {
  ALL_BABY_GENDERS,
  ALL_GARMENT_PATTERNS,
  ALL_GARMENT_TYPES,
  ALL_SOCIAL_PLATFORMS,
  PDP_SIZE_GRID,
  type BabyGender,
  type BabySize,
  type CollectionId,
  type GarmentPattern3D,
  type GarmentType3D,
  type OrderInvoice,
  type OrderStatus,
  type PaymentMethod,
  type Product,
  type PromoCoupon,
  type SocialLink,
  type SocialPlatform,
  type StoreConfig,
  type StoreSnapshot,
} from '../types';
import {
  formatCurrency,
  getSizeStock,
  inferColorName,
  normalizeSocialUrl,
  parseBackupJson,
  validateProductInput,
  verifyAdminPin,
} from '../utils/commerce';
import { requestProductOptimization } from '../utils/aiClient';
import { compressImageFile } from '../utils/imageCompress';
import { PrintableOfficialInvoice } from './CheckoutInvoiceView';

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
  config: StoreConfig;
  products: Product[];
  orders: OrderInvoice[];
  cloudUser: User | null;
  cloudBusy: boolean;
  cloudFeedback: { type: 'ok' | 'err'; text: string } | null;
  onConnectCloud: () => Promise<boolean>;
  onDisconnectCloud: () => Promise<void>;
  onPublishAllToCloud: () => Promise<void>;
  onSaveStoreConfig: (next: StoreConfig) => Promise<void> | void;
  onUpsertProduct: (product: Product, isNew: boolean) => Promise<void> | void;
  onDeleteProduct: (id: string) => Promise<void> | void;
  onUpdateOrderStatus: (orderId: string, nextStatus: OrderStatus) => Promise<void> | void;
  onUpdateOrder: (order: OrderInvoice) => Promise<void> | void;
  onDeleteOrder: (orderId: string) => Promise<void> | void;
  onRefreshOrders: () => Promise<void>;
  onApplySnapshot: (snapshot: StoreSnapshot) => Promise<void> | void;
}

type AdminTab = 'products' | 'orders' | 'store' | 'social' | 'cloud';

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

const ORDER_STATUSES: OrderStatus[] = [
  'Pendiente',
  'Pagado',
  'Enviado',
  'Entregado',
  'Cancelado',
];

export const AdminModal: React.FC<AdminModalProps> = ({
  open,
  onClose,
  config,
  products,
  orders,
  cloudUser,
  cloudBusy,
  cloudFeedback,
  onConnectCloud,
  onDisconnectCloud,
  onPublishAllToCloud,
  onSaveStoreConfig,
  onUpsertProduct,
  onDeleteProduct,
  onUpdateOrderStatus,
  onUpdateOrder,
  onDeleteOrder,
  onRefreshOrders,
  onApplySnapshot,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('products');

  // Product editor & stock filter state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [productQuery, setProductQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low'>('all');
  const [form, setForm] = useState<Omit<Product, 'id'>>(EMPTY_FORM);
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [compressInfo, setCompressInfo] = useState<string>('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const heroInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  // Orders tab state
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | 'Todos'>('Todos');
  const [previewOrder, setPreviewOrder] = useState<OrderInvoice | null>(null);
  const [editingOrder, setEditingOrder] = useState<OrderInvoice | null>(null);
  const [orderSavedMsg, setOrderSavedMsg] = useState('');

  // Store settings draft
  const [storeDraft, setStoreDraft] = useState<StoreConfig>(config);
  const [storeSavedMsg, setStoreSavedMsg] = useState('');
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponPercent, setNewCouponPercent] = useState(10);

  // Social networks draft
  const [socialPlatform, setSocialPlatform] = useState<SocialPlatform>('instagram');
  const [socialLabel, setSocialLabel] = useState('');
  const [socialUrl, setSocialUrl] = useState('');
  const [socialMsg, setSocialMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Backup status
  const [backupStatus, setBackupStatus] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    setStoreDraft(config);
  }, [config]);

  const orderKpis = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'Cancelado');
    const totalRevenue = validOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const pendingCount = orders.filter((o) => o.status === 'Pendiente').length;
    const avgTicket = validOrders.length > 0 ? totalRevenue / validOrders.length : 0;
    return { totalRevenue, pendingCount, avgTicket, totalCount: orders.length };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'Todos') return orders;
    return orders.filter((o) => o.status === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !p.collectionId.toLowerCase().includes(q)) {
        return false;
      }
      if (stockFilter === 'low') {
        const hasLowSize = p.sizes.some((s) => getSizeStock(p, s) <= 3);
        const totalStock = p.sizes.reduce((sum, s) => sum + getSizeStock(p, s), 0);
        return hasLowSize || totalStock <= 10;
      }
      return true;
    });
  }, [products, productQuery, stockFilter]);

  if (!open) return null;

  const handleClose = () => {
    setUnlocked(false);
    setPinInput('');
    setPinError('');
    setFormMsg(null);
    setStoreSavedMsg('');
    setSocialMsg(null);
    setBackupStatus(null);
    setPreviewOrder(null);
    setEditingOrder(null);
    setOrderSavedMsg('');
    if (window.location.hash === '#admin' || window.location.search.includes('admin=1')) {
      const url = new URL(window.location.href);
      url.hash = '';
      url.searchParams.delete('admin');
      window.history.replaceState(null, '', url.pathname + url.search);
    }
    onClose();
  };

  const handleUnlock = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (verifyAdminPin(pinInput, config.adminPin)) {
      setUnlocked(true);
      setPinError('');
      setStoreDraft(config);
    } else {
      setPinError('PIN incorrecto. Verifica e intenta de nuevo (PIN inicial: 2026).');
    }
  };

  const handleUnlockWithGoogle = async () => {
    setPinError('');
    if (cloudUser?.email === 'juan.sanabria@uees.edu.ec') {
      setUnlocked(true);
      setStoreDraft(config);
      return;
    }
    const ok = await onConnectCloud();
    if (ok) {
      setUnlocked(true);
      setStoreDraft(config);
    }
  };

  const startNewProduct = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormMsg(null);
    setCompressInfo('');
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
    });
    setFormMsg(null);
    setCompressInfo('');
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

  const handleBrandImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoUrl' | 'heroImageUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, sizeKb } = await compressImageFile(
        file,
        field === 'logoUrl' ? 140 * 1024 : 260 * 1024
      );
      setStoreDraft((prev) => ({ ...prev, [field]: dataUrl }));
      setStoreSavedMsg(
        `${field === 'logoUrl' ? 'Logo' : 'Foto de portada'} optimizada (${sizeKb} KB). Guarda ajustes para publicar.`
      );
    } catch {
      setStoreSavedMsg('No pudimos procesar la imagen.');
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
      text: `Copiloto IA aplicó descripción, precio sugerido, margen estimado (~${suggestion.marginPercent}%) y stock por talla.`,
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
        text: cloudUser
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
        text: cloudUser
          ? 'Prenda agregada y publicada para todos tus clientes.'
          : 'Prenda agregada al catálogo local.',
      });
    }
  };

  const handleDelete = async (id: string) => {
    await onDeleteProduct(id);
    if (editingId === id) {
      startNewProduct();
    }
  };

  const handleAddCoupon = () => {
    const clean = newCouponCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (clean.length < 3) return;
    const pct = Math.min(90, Math.max(1, Math.round(Number(newCouponPercent) || 10)));
    setStoreDraft((prev) => {
      const existing = (prev.coupons ?? []).filter((c) => c.code !== clean);
      return {
        ...prev,
        coupons: [...existing, { code: clean, discountPercent: pct, active: true }],
      };
    });
    setNewCouponCode('');
  };

  const handleToggleCoupon = (code: string) => {
    setStoreDraft((prev) => ({
      ...prev,
      coupons: (prev.coupons ?? []).map((c) =>
        c.code === code ? { ...c, active: !c.active } : c
      ),
    }));
  };

  const handleRemoveCoupon = (code: string) => {
    setStoreDraft((prev) => ({
      ...prev,
      coupons: (prev.coupons ?? []).filter((c) => c.code !== code),
    }));
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = storeDraft.adminPin.trim();
    if (cleanPin.length < 4 || !/^\d+$/.test(cleanPin)) {
      setStoreSavedMsg('El PIN debe tener al menos 4 dígitos numéricos.');
      return;
    }
    const nextConfig: StoreConfig = {
      ...config,
      ...storeDraft,
      adminPin: cleanPin,
      promoBanner: storeDraft.promoBanner?.trim() ?? '',
      welcomeDiscountPercent: Math.min(
        Math.max(0, Number(storeDraft.welcomeDiscountPercent) || 0),
        90
      ),
      shippingCost: Math.max(0, Number(storeDraft.shippingCost) || 0),
      coupons: storeDraft.coupons ?? [],
      socialLinks: config.socialLinks ?? [],
    };
    await onSaveStoreConfig(nextConfig);
    setStoreSavedMsg(
      cloudUser
        ? 'Cambios guardados y publicados en vivo para tus clientes.'
        : 'Datos guardados en este dispositivo.'
    );
  };

  const handleAddSocialLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setSocialMsg(null);
    const normalizedUrl = normalizeSocialUrl(socialUrl, socialPlatform);
    if (!normalizedUrl || !/^https?:\/\/.+\..+/i.test(normalizedUrl)) {
      setSocialMsg({
        type: 'err',
        text: 'Ingresa un enlace o usuario válido (ej: @babysolecito o https://instagram.com/...).',
      });
      return;
    }
    if ((config.socialLinks ?? []).length >= 10) {
      setSocialMsg({
        type: 'err',
        text: 'Puedes agregar hasta 10 redes sociales.',
      });
      return;
    }
    const platformInfo = ALL_SOCIAL_PLATFORMS.find((p) => p.id === socialPlatform);
    const newLink: SocialLink = {
      id: `${socialPlatform}-${Date.now().toString().slice(-5)}`,
      platform: socialPlatform,
      label: socialLabel.trim() || platformInfo?.label || socialPlatform,
      url: normalizedUrl,
    };
    const nextConfig: StoreConfig = {
      ...config,
      socialLinks: [...(config.socialLinks ?? []), newLink],
    };
    await onSaveStoreConfig(nextConfig);
    setSocialLabel('');
    setSocialUrl('');
    setSocialMsg({
      type: 'ok',
      text: cloudUser
        ? 'Red social agregada y publicada en vivo.'
        : 'Red social agregada a tu tienda.',
    });
  };

  const handleRemoveSocialLink = async (id: string) => {
    const nextConfig: StoreConfig = {
      ...config,
      socialLinks: (config.socialLinks ?? []).filter((l) => l.id !== id),
    };
    await onSaveStoreConfig(nextConfig);
  };

  const handleExportJson = () => {
    const snapshot: StoreSnapshot = {
      config,
      products,
      updatedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `respaldo-${config.storeName.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await file.text();
    const parsed = parseBackupJson(raw);
    if (!parsed) {
      setBackupStatus({
        type: 'err',
        text: 'El archivo JSON no tiene un formato de respaldo válido.',
      });
      return;
    }
    await onApplySnapshot(parsed);
    setStoreDraft(parsed.config);
    setBackupStatus({
      type: 'ok',
      text: `Respaldo importado (${parsed.products.length} prendas).`,
    });
  };

  const activePlaceholder =
    ALL_SOCIAL_PLATFORMS.find((p) => p.id === socialPlatform)?.placeholder ??
    'https://...';

  const profitMarginPercent =
    form.price > 0 && form.costPrice !== undefined && form.costPrice >= 0
      ? Math.round(((form.price - form.costPrice) / form.price) * 100)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3B2D26]/65 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Panel privado de administración"
      data-testid="admin-modal"
    >
      <div className="relative w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl bg-[#FBF8F3] border border-[#3B2D26]/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#3B2D26] text-[#FBF8F3] no-print">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-[#E6C79C]" aria-hidden="true" />
            <h2 className="font-editorial text-2xl font-medium">
              Panel CEO · {config.storeName}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar panel de administración"
            className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {!unlocked ? (
          /* PIN Gate */
          <form
            onSubmit={handleUnlock}
            className="p-6 sm:p-10 max-w-sm mx-auto w-full text-center space-y-5 overflow-y-auto"
          >
            <div>
              <p className="font-editorial text-3xl text-[#3B2D26]">
                Acceso del Dueño
              </p>
              <p className="text-xs text-[#766257] mt-1">
                Ingresa tu PIN numérico para gestionar prendas, facturas, cupones, envíos y publicación en vivo.
              </p>
            </div>

            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError('');
              }}
              placeholder="PIN (inicial: 2026)"
              aria-label="PIN de acceso"
              data-testid="admin-pin-input"
              className={`w-full text-center font-mono-tabular text-lg rounded-xl border border-[#3B2D26]/20 bg-white px-4 py-3 text-[#3B2D26] focus:outline-none focus:border-[#B88B4E] ${
                pinInput.length > 0 ? 'tracking-[0.4em]' : 'tracking-normal'
              }`}
            />

            {/* Touch Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Borrar', '0', 'Limpiar'].map(
                (key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setPinError('');
                      if (key === 'Borrar') {
                        setPinInput((p) => p.slice(0, -1));
                      } else if (key === 'Limpiar') {
                        setPinInput('');
                      } else {
                        setPinInput((p) => p + key);
                      }
                    }}
                    className="rounded-xl border border-[#3B2D26]/12 bg-white py-2.5 text-sm font-medium text-[#3B2D26] hover:bg-[#F5EFE6] cursor-pointer"
                  >
                    {key}
                  </button>
                )
              )}
            </div>

            {pinError && (
              <p className="text-xs font-medium text-[#9E3F35]" role="alert">
                {pinError}
              </p>
            )}

            <button
              type="submit"
              data-testid="admin-pin-submit"
              className="w-full rounded-xl bg-[#3B2D26] py-3 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] transition-colors cursor-pointer"
            >
              Desbloquear panel
            </button>

            <div className="pt-2 border-t border-[#3B2D26]/10 space-y-2">
              <button
                type="button"
                disabled={cloudBusy}
                onClick={() => void handleUnlockWithGoogle()}
                data-testid="admin-google-unlock"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#3B2D26]/20 bg-white py-2.5 text-xs font-medium text-[#3B2D26] hover:bg-[#F5EFE6] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Cloud className="w-3.5 h-3.5 text-[#A67C46]" aria-hidden="true" />
                <span>
                  {cloudBusy
                    ? 'Verificando cuenta…'
                    : cloudUser?.email === 'juan.sanabria@uees.edu.ec'
                      ? 'Entrar como dueño (Google conectado)'
                      : 'O ingresar directo con cuenta Google del dueño'}
                </span>
              </button>
              {cloudFeedback && (
                <p
                  className={`text-xs font-medium ${
                    cloudFeedback.type === 'ok' ? 'text-[#5E755F]' : 'text-[#9E3F35]'
                  }`}
                >
                  {cloudFeedback.text}
                </p>
              )}
            </div>
          </form>
        ) : (
          /* Unlocked Owner Studio */
          <>
            {/* Cloud Auto-Publish Status Bar */}
            <div className="px-6 py-2.5 bg-[#F5EFE6] border-b border-[#3B2D26]/10 space-y-1.5 text-xs no-print">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {cloudUser ? (
                  <div className="flex items-center gap-2 text-[#3B2D26]">
                    <Check className="w-4 h-4 text-[#5E755F]" aria-hidden="true" />
                    <span>
                      <strong>Publicación automática activa</strong> ({cloudUser.email}) — todo cambio se publica al instante.
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-[#5D4C42]">
                    <Cloud className="w-4 h-4 text-[#A67C46]" aria-hidden="true" />
                    <span>
                      Conecta tu cuenta Google para sincronizar pedidos, stock y cambios en vivo con todos tus clientes.
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {!cloudUser ? (
                    <button
                      type="button"
                      disabled={cloudBusy}
                      onClick={() => void onConnectCloud()}
                      data-testid="admin-cloud-connect"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B2D26] px-3 py-1.5 text-xs font-medium text-[#FBF8F3] hover:bg-[#4F3D34] disabled:opacity-50 cursor-pointer"
                    >
                      <Cloud className="w-3.5 h-3.5 text-[#E6C79C]" aria-hidden="true" />
                      <span>{cloudBusy ? 'Conectando…' : 'Conectar cuenta Google'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={cloudBusy}
                      onClick={() => void onDisconnectCloud()}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#3B2D26]/20 bg-white px-2.5 py-1 text-xs font-medium text-[#5D4C42] hover:text-[#3B2D26] cursor-pointer"
                    >
                      <LogOut className="w-3 h-3" aria-hidden="true" />
                      <span>Desconectar</span>
                    </button>
                  )}
                </div>
              </div>
              {cloudFeedback && (
                <p
                  data-testid="admin-cloud-feedback"
                  className={`text-xs font-medium ${
                    cloudFeedback.type === 'ok' ? 'text-[#5E755F]' : 'text-[#9E3F35]'
                  }`}
                >
                  {cloudFeedback.text}
                </p>
              )}
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2 px-6 py-3 bg-white border-b border-[#3B2D26]/10 overflow-x-auto no-print">
              <button
                type="button"
                onClick={() => setActiveTab('products')}
                data-testid="admin-tab-products"
                className={`px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  activeTab === 'products'
                    ? 'bg-[#3B2D26] text-[#FBF8F3]'
                    : 'bg-[#F5EFE6] text-[#5D4C42] hover:text-[#3B2D26]'
                }`}
              >
                Prendas ({products.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                data-testid="admin-tab-orders"
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  activeTab === 'orders'
                    ? 'bg-[#3B2D26] text-[#FBF8F3]'
                    : 'bg-[#F5EFE6] text-[#5D4C42] hover:text-[#3B2D26]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pedidos y Facturas ({orders.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('store')}
                data-testid="admin-tab-store"
                className={`px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  activeTab === 'store'
                    ? 'bg-[#3B2D26] text-[#FBF8F3]'
                    : 'bg-[#F5EFE6] text-[#5D4C42] hover:text-[#3B2D26]'
                }`}
              >
                Tienda y Facturación
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('social')}
                data-testid="admin-tab-social"
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  activeTab === 'social'
                    ? 'bg-[#3B2D26] text-[#FBF8F3]'
                    : 'bg-[#F5EFE6] text-[#5D4C42] hover:text-[#3B2D26]'
                }`}
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Redes Sociales ({(config.socialLinks ?? []).length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('cloud')}
                data-testid="admin-tab-cloud"
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  activeTab === 'cloud'
                    ? 'bg-[#3B2D26] text-[#FBF8F3]'
                    : 'bg-[#F5EFE6] text-[#5D4C42] hover:text-[#3B2D26]'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Nube y Respaldo</span>
              </button>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {activeTab === 'products' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left: Existing Product List */}
                  <div className="lg:col-span-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-editorial text-xl text-[#3B2D26]">
                        Catálogo actual
                      </h3>
                      <button
                        type="button"
                        onClick={startNewProduct}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#3B2D26] px-3 py-1.5 text-xs font-medium text-[#FBF8F3] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Nueva prenda</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[160px]">
                        <Search
                          className="w-3.5 h-3.5 text-[#8C7A70] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          type="text"
                          value={productQuery}
                          onChange={(e) => setProductQuery(e.target.value)}
                          placeholder="Buscar prenda o colección…"
                          aria-label="Buscar prenda en inventario"
                          data-testid="admin-product-search"
                          className="w-full rounded-xl border border-[#3B2D26]/15 bg-white pl-8 pr-3 py-1.5 text-xs text-[#3B2D26]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setStockFilter((prev) => (prev === 'all' ? 'low' : 'all'))
                        }
                        data-testid="admin-stock-filter"
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          stockFilter === 'low'
                            ? 'border-[#9E3F35] bg-[#9E3F35] text-white'
                            : 'border-[#3B2D26]/15 bg-white text-[#5D4C42]'
                        }`}
                      >
                        {stockFilter === 'low' ? 'Solo stock bajo' : 'Ver stock bajo'}
                      </button>
                    </div>

                    <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                      {filteredProducts.map((p) => {
                        const totalStock = p.sizes.reduce(
                          (sum, s) => sum + getSizeStock(p, s),
                          0
                        );
                        return (
                          <div
                            key={p.id}
                            data-testid={`admin-product-row-${p.id}`}
                            className={`flex items-center justify-between gap-3 rounded-xl border p-3 bg-white ${
                              editingId === p.id
                                ? 'border-[#B88B4E]'
                                : 'border-[#3B2D26]/10'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-12 h-12 rounded-lg bg-[#F5EFE6] overflow-hidden shrink-0">
                                {p.imageUrl && (
                                  <img
                                    src={p.imageUrl}
                                    alt={p.name}
                                    className="w-full h-full object-cover"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-[#3B2D26] truncate">
                                  {p.name}
                                </p>
                                <p className="text-xs text-[#766257] font-mono-tabular">
                                  {getCollectionById(p.collectionId).name} ·{' '}
                                  {formatCurrency(p.price)}
                                  {p.compareAtPrice && p.compareAtPrice > p.price
                                    ? ` (antes ${formatCurrency(p.compareAtPrice)})`
                                    : ''}
                                </p>
                                <p
                                  className={`text-[11px] font-mono-tabular ${
                                    totalStock <= 8 ? 'text-[#9E3F35] font-medium' : 'text-[#5E755F]'
                                  }`}
                                >
                                  Stock total: {totalStock} u. ({p.sizes.length} tallas)
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => startEditProduct(p)}
                                aria-label={`Editar ${p.name}`}
                                data-testid={`admin-edit-product-${p.id}`}
                                className="p-2 rounded-lg text-[#5D4C42] hover:bg-[#F5EFE6] cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDelete(p.id)}
                                aria-label={`Eliminar ${p.name}`}
                                className="p-2 rounded-lg text-[#766257] hover:text-[#9E3F35] hover:bg-[#F5EFE6] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right: Add / Edit Form + AI Copilot */}
                  <form
                    onSubmit={(e) => void handleSaveProduct(e)}
                    className="lg:col-span-7 rounded-2xl bg-white border border-[#3B2D26]/12 p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-editorial text-2xl text-[#3B2D26]">
                        {editingId ? 'Editar prenda' : 'Agregar nueva prenda'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => void handleOptimizeWithAi()}
                        disabled={aiGenerating}
                        data-testid="ai-optimize-button"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#E6C79C]/50 px-3.5 py-2 text-xs font-semibold text-[#3B2D26] hover:bg-[#E6C79C]/80 transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {aiGenerating ? 'Optimizando…' : 'Optimizar con IA'}
                        </span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="prod-name"
                          className="block text-xs font-medium text-[#5D4C42] mb-1"
                        >
                          Nombre de la prenda
                        </label>
                        <input
                          id="prod-name"
                          type="text"
                          value={form.name}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, name: e.target.value }))
                          }
                          placeholder="Ej: Enterito Rayito de Luz"
                          className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm text-[#3B2D26]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="prod-collection"
                          className="block text-xs font-medium text-[#5D4C42] mb-1"
                        >
                          Colección
                        </label>
                        <select
                          id="prod-collection"
                          value={form.collectionId}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              collectionId: e.target.value as CollectionId,
                            }))
                          }
                          className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm text-[#3B2D26]"
                        >
                          {COLLECTIONS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="prod-price"
                          className="block text-xs font-medium text-[#5D4C42] mb-1"
                        >
                          Precio actual (USD)
                        </label>
                        <input
                          id="prod-price"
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
                          className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm text-[#3B2D26] font-mono-tabular"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="prod-compare-price"
                          className="block text-xs font-medium text-[#5D4C42] mb-1"
                        >
                          Precio anterior tachado (para mostrar -% OFF)
                        </label>
                        <input
                          id="prod-compare-price"
                          type="number"
                          min="0"
                          step="0.5"
                          value={form.compareAtPrice ?? ''}
                          placeholder="Opcional (ej: 14.00)"
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setForm((f) => ({
                              ...f,
                              compareAtPrice: Number.isFinite(val) && val > 0 ? val : undefined,
                            }));
                          }}
                          className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm text-[#3B2D26] font-mono-tabular"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="prod-cost-price"
                          className="block text-xs font-medium text-[#5D4C42] mb-1"
                        >
                          Costo unitario (USD) {profitMarginPercent !== null ? `· Margen ${profitMarginPercent}%` : ''}
                        </label>
                        <input
                          id="prod-cost-price"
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
                          className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm text-[#3B2D26] font-mono-tabular"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="prod-gender"
                          className="block text-xs font-medium text-[#5D4C42] mb-1"
                        >
                          Sección (Niña / Niño / Unisex)
                        </label>
                        <select
                          id="prod-gender"
                          data-testid="admin-product-gender"
                          value={form.gender}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              gender: e.target.value as BabyGender,
                            }))
                          }
                          className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm text-[#3B2D26]"
                        >
                          {ALL_BABY_GENDERS.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="prod-fabric"
                          className="block text-xs font-medium text-[#5D4C42] mb-1"
                        >
                          Tela / Detalle
                        </label>
                        <input
                          id="prod-fabric"
                          type="text"
                          value={form.fabricDetail}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              fabricDetail: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm text-[#3B2D26]"
                        />
                      </div>
                    </div>

                    {/* Garment Category & Color Configuration */}
                    <div className="rounded-xl border border-[#3B2D26]/10 bg-[#FBF8F3] p-4 space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#766257]">
                        Categoría y Color de la Prenda
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label
                            htmlFor="prod-garment-type"
                            className="block text-xs font-medium text-[#5D4C42] mb-1"
                          >
                            Tipo de prenda
                          </label>
                          <select
                            id="prod-garment-type"
                            value={form.garmentType}
                            onChange={(e) =>
                              setForm((f) => ({
                                ...f,
                                garmentType: e.target.value as GarmentType3D,
                              }))
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-white px-3 py-2 text-xs font-medium text-[#3B2D26]"
                          >
                            {ALL_GARMENT_TYPES.map((gt) => (
                              <option key={gt.id} value={gt.id}>
                                {gt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="prod-garment-pattern"
                            className="block text-xs font-medium text-[#5D4C42] mb-1"
                          >
                            Estampado
                          </label>
                          <select
                            id="prod-garment-pattern"
                            value={form.garmentPattern}
                            onChange={(e) =>
                              setForm((f) => ({
                                ...f,
                                garmentPattern: e.target.value as GarmentPattern3D,
                              }))
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-white px-3 py-2 text-xs font-medium text-[#3B2D26]"
                          >
                            {ALL_GARMENT_PATTERNS.map((gp) => (
                              <option key={gp.id} value={gp.id}>
                                {gp.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="prod-color-name"
                            className="block text-xs font-medium text-[#5D4C42] mb-1"
                          >
                            Nombre del color
                          </label>
                          <input
                            id="prod-color-name"
                            type="text"
                            value={form.colorName ?? ''}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, colorName: e.target.value }))
                            }
                            placeholder="Crema / Miel / Rosa"
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-white px-3 py-2 text-xs text-[#3B2D26]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <input
                          id="prod-garment-color"
                          type="color"
                          value={form.garmentColor}
                          onChange={(e) => {
                            const hex = e.target.value.toUpperCase();
                            setForm((f) => ({
                              ...f,
                              garmentColor: hex,
                              colorName: inferColorName(hex),
                            }));
                          }}
                          className="h-9 w-12 rounded-lg border border-[#3B2D26]/20 bg-white p-0.5 cursor-pointer"
                        />
                        {QUICK_COLOR_SWATCHES.map((swatch) => (
                          <button
                            key={swatch}
                            type="button"
                            onClick={() =>
                              setForm((f) => ({
                                ...f,
                                garmentColor: swatch,
                                colorName: inferColorName(swatch),
                              }))
                            }
                            aria-label={`Usar color ${swatch}`}
                            className={`w-6 h-6 rounded-full border cursor-pointer ${
                              form.garmentColor.toUpperCase() === swatch
                                ? 'border-[#3B2D26] ring-2 ring-[#B88B4E]/50'
                                : 'border-[#3B2D26]/20'
                            }`}
                            style={{ backgroundColor: swatch }}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Sizes + Per-Size Stock Control */}
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#5D4C42]">
                        Tallas disponibles y stock por talla
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {PDP_SIZE_GRID.map((s) => {
                          const selected = form.sizes.includes(s);
                          const stockVal = form.stockBySize?.[s] ?? 6;
                          return (
                            <div
                              key={s}
                              className={`flex items-center justify-between gap-1.5 rounded-xl border p-2 ${
                                selected
                                  ? 'border-[#3B2D26] bg-[#FBF8F3]'
                                  : 'border-[#3B2D26]/10 bg-white opacity-65'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => toggleSize(s)}
                                className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                  selected
                                    ? 'bg-[#3B2D26] text-[#FBF8F3]'
                                    : 'bg-[#F5EFE6] text-[#5D4C42]'
                                }`}
                              >
                                {s}
                              </button>
                              {selected && (
                                <input
                                  type="number"
                                  min="0"
                                  max="999"
                                  aria-label={`Stock talla ${s}`}
                                  value={stockVal}
                                  onChange={(e) =>
                                    setForm((prev) => ({
                                      ...prev,
                                      stockBySize: {
                                        ...(prev.stockBySize ?? {}),
                                        [s]: Math.max(0, parseInt(e.target.value, 10) || 0),
                                      },
                                    }))
                                  }
                                  className="w-12 rounded-md border border-[#3B2D26]/15 bg-white px-1.5 py-1 text-center text-xs font-mono-tabular text-[#3B2D26]"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Photo upload with Canvas compression */}
                    <div>
                      <label className="block text-xs font-medium text-[#5D4C42] mb-1.5">
                        Foto de la prenda (compresión automática &lt; 250 KB)
                      </label>
                      <div className="flex flex-wrap items-center gap-3">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-2 rounded-xl border border-[#3B2D26]/20 bg-[#FBF8F3] px-3.5 py-2 text-xs font-medium text-[#3B2D26] hover:bg-[#F5EFE6] cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Subir foto desde celular o PC</span>
                        </button>
                        {compressInfo && (
                          <span className="text-xs text-[#5E755F]">
                            {compressInfo}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Description */}
                    <div>
                      <label
                        htmlFor="prod-desc"
                        className="block text-xs font-medium text-[#5D4C42] mb-1.5"
                      >
                        Descripción editorial
                      </label>
                      <textarea
                        id="prod-desc"
                        rows={3}
                        value={form.description}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            description: e.target.value,
                          }))
                        }
                        placeholder="Describe con calidez cómo abraza esta prenda al recién nacido…"
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm text-[#3B2D26]"
                      />
                    </div>

                    {formMsg && (
                      <p
                        className={`text-xs font-medium ${
                          formMsg.type === 'ok'
                            ? 'text-[#5E755F]'
                            : 'text-[#9E3F35]'
                        }`}
                      >
                        {formMsg.text}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="w-full rounded-xl bg-[#3B2D26] py-2.5 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] transition-colors cursor-pointer"
                    >
                      {editingId ? 'Guardar cambios de prenda' : 'Agregar prenda al catálogo'}
                    </button>
                  </form>
                </div>
              )}

              {activeTab === 'orders' && (
                <div className="space-y-6">
                  {/* KPIs */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-xl bg-white border border-[#3B2D26]/12 p-4">
                      <p className="text-[11px] uppercase tracking-[0.1em] text-[#766257]">
                        Ingresos totales
                      </p>
                      <p className="font-mono-tabular text-2xl font-semibold text-[#3B2D26] mt-1">
                        {formatCurrency(orderKpis.totalRevenue)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white border border-[#3B2D26]/12 p-4">
                      <p className="text-[11px] uppercase tracking-[0.1em] text-[#766257]">
                        Pedidos pendientes
                      </p>
                      <p className="font-mono-tabular text-2xl font-semibold text-[#A63A2B] mt-1">
                        {orderKpis.pendingCount}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white border border-[#3B2D26]/12 p-4">
                      <p className="text-[11px] uppercase tracking-[0.1em] text-[#766257]">
                        Ticket promedio
                      </p>
                      <p className="font-mono-tabular text-2xl font-semibold text-[#3B2D26] mt-1">
                        {formatCurrency(orderKpis.avgTicket)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white border border-[#3B2D26]/12 p-4">
                      <p className="text-[11px] uppercase tracking-[0.1em] text-[#766257]">
                        Facturas emitidas
                      </p>
                      <p className="font-mono-tabular text-2xl font-semibold text-[#3B2D26] mt-1">
                        {orderKpis.totalCount}
                      </p>
                    </div>
                  </div>

                  {/* Filters + Refresh */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(['Todos', ...ORDER_STATUSES] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setOrderStatusFilter(st)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                            orderStatusFilter === st
                              ? 'bg-[#3B2D26] text-[#FBF8F3]'
                              : 'bg-white border border-[#3B2D26]/12 text-[#5D4C42]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>

                    {cloudUser && (
                      <button
                        type="button"
                        onClick={() => void onRefreshOrders()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B2D26]/20 bg-white px-3 py-1.5 text-xs font-medium text-[#3B2D26] hover:bg-[#F5EFE6] cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Sincronizar pedidos</span>
                      </button>
                    )}
                  </div>

                  {orderSavedMsg && (
                    <p
                      data-testid="admin-order-saved-msg"
                      className="text-xs font-medium text-[#5E755F]"
                    >
                      {orderSavedMsg}
                    </p>
                  )}

                  {previewOrder ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between no-print">
                        <button
                          type="button"
                          onClick={() => setPreviewOrder(null)}
                          className="text-xs font-medium text-[#3B2D26] underline cursor-pointer"
                        >
                          ← Volver a la lista de pedidos
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B2D26] px-4 py-2 text-xs font-medium text-[#FBF8F3] cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Imprimir / Guardar PDF</span>
                        </button>
                      </div>
                      <PrintableOfficialInvoice order={previewOrder} config={config} />
                    </div>
                  ) : editingOrder ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const recomputedTotal = Math.max(
                          0,
                          Math.round(
                            (editingOrder.subtotal -
                              editingOrder.discountAmount +
                              editingOrder.shippingCost) *
                              100
                          ) / 100
                        );
                        const nextOrder: OrderInvoice = {
                          ...editingOrder,
                          total: recomputedTotal,
                          updatedAt: new Date().toISOString(),
                        };
                        await onUpdateOrder(nextOrder);
                        setEditingOrder(null);
                        setOrderSavedMsg(
                          `Factura ${nextOrder.orderNumber} actualizada (${formatCurrency(nextOrder.total)}).`
                        );
                      }}
                      data-testid="admin-order-edit-form"
                      className="rounded-2xl bg-white border border-[#3B2D26]/15 p-5 sm:p-6 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-editorial text-xl text-[#3B2D26]">
                          Editar Factura · {editingOrder.orderNumber}
                        </h4>
                        <button
                          type="button"
                          onClick={() => setEditingOrder(null)}
                          className="text-xs font-medium text-[#766257] underline cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                            Tipo de factura
                          </label>
                          <select
                            value={editingOrder.billingType}
                            onChange={(e) =>
                              setEditingOrder((o) =>
                                o
                                  ? {
                                      ...o,
                                      billingType: e.target.value as OrderInvoice['billingType'],
                                    }
                                  : o
                              )
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs text-[#3B2D26]"
                          >
                            <option value="consumidor-final">Consumidor Final</option>
                            <option value="datos-factura">Con Datos / RUC / Cédula</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                            Cliente / Razón Social
                          </label>
                          <input
                            type="text"
                            data-testid="admin-order-edit-name"
                            value={editingOrder.customerName}
                            onChange={(e) =>
                              setEditingOrder((o) =>
                                o ? { ...o, customerName: e.target.value } : o
                              )
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs text-[#3B2D26]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                            Cédula / RUC
                          </label>
                          <input
                            type="text"
                            value={editingOrder.taxId}
                            onChange={(e) =>
                              setEditingOrder((o) =>
                                o ? { ...o, taxId: e.target.value } : o
                              )
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs font-mono-tabular text-[#3B2D26]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                            Teléfono
                          </label>
                          <input
                            type="text"
                            value={editingOrder.phone}
                            onChange={(e) =>
                              setEditingOrder((o) =>
                                o ? { ...o, phone: e.target.value } : o
                              )
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs font-mono-tabular text-[#3B2D26]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                            Correo electrónico
                          </label>
                          <input
                            type="email"
                            value={editingOrder.email}
                            onChange={(e) =>
                              setEditingOrder((o) =>
                                o ? { ...o, email: e.target.value } : o
                              )
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs text-[#3B2D26]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                            Ciudad
                          </label>
                          <input
                            type="text"
                            value={editingOrder.city}
                            onChange={(e) =>
                              setEditingOrder((o) =>
                                o ? { ...o, city: e.target.value } : o
                              )
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs text-[#3B2D26]"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                            Dirección de entrega
                          </label>
                          <input
                            type="text"
                            value={editingOrder.address}
                            onChange={(e) =>
                              setEditingOrder((o) =>
                                o ? { ...o, address: e.target.value } : o
                              )
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs text-[#3B2D26]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                            Referencia
                          </label>
                          <input
                            type="text"
                            value={editingOrder.reference}
                            onChange={(e) =>
                              setEditingOrder((o) =>
                                o ? { ...o, reference: e.target.value } : o
                              )
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs text-[#3B2D26]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                            Método de pago
                          </label>
                          <select
                            value={editingOrder.paymentMethod}
                            onChange={(e) =>
                              setEditingOrder((o) =>
                                o
                                  ? {
                                      ...o,
                                      paymentMethod: e.target.value as PaymentMethod,
                                    }
                                  : o
                              )
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs text-[#3B2D26]"
                          >
                            <option value="transferencia">Transferencia Bancaria</option>
                            <option value="tarjeta">Tarjeta / Link de Pago</option>
                            <option value="contraentrega">Pago Contra Entrega</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                            Estado
                          </label>
                          <select
                            value={editingOrder.status}
                            onChange={(e) =>
                              setEditingOrder((o) =>
                                o ? { ...o, status: e.target.value as OrderStatus } : o
                              )
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs text-[#3B2D26]"
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                            Descuento (USD)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={editingOrder.discountAmount}
                            onChange={(e) =>
                              setEditingOrder((o) =>
                                o
                                  ? {
                                      ...o,
                                      discountAmount: Math.max(
                                        0,
                                        parseFloat(e.target.value) || 0
                                      ),
                                    }
                                  : o
                              )
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs font-mono-tabular text-[#3B2D26]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                            Costo de envío (USD)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            data-testid="admin-order-edit-shipping"
                            value={editingOrder.shippingCost}
                            onChange={(e) =>
                              setEditingOrder((o) =>
                                o
                                  ? {
                                      ...o,
                                      shippingCost: Math.max(
                                        0,
                                        parseFloat(e.target.value) || 0
                                      ),
                                    }
                                  : o
                              )
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs font-mono-tabular text-[#3B2D26]"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-[#5D4C42] mb-1">
                            Dedicatoria / Nota de regalo
                          </label>
                          <input
                            type="text"
                            value={editingOrder.giftNote}
                            onChange={(e) =>
                              setEditingOrder((o) =>
                                o ? { ...o, giftNote: e.target.value } : o
                              )
                            }
                            className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3 py-2 text-xs text-[#3B2D26]"
                          />
                        </div>
                      </div>

                      {editingOrder.transferReceiptUrl && (
                        <div className="rounded-xl bg-[#FBF8F3] border border-[#3B2D26]/10 p-3 space-y-1.5">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5E755F]">
                            Comprobante de transferencia adjuntado
                          </p>
                          <img
                            src={editingOrder.transferReceiptUrl}
                            alt="Comprobante adjuntado"
                            className="max-h-36 rounded-lg border border-[#3B2D26]/10 bg-white object-contain"
                          />
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#3B2D26]/10">
                        <p className="text-xs text-[#5D4C42] font-mono-tabular">
                          Nuevo total calculado:{' '}
                          <strong className="text-[#1C1613] text-sm">
                            {formatCurrency(
                              Math.max(
                                0,
                                editingOrder.subtotal -
                                  editingOrder.discountAmount +
                                  editingOrder.shippingCost
                              )
                            )}
                          </strong>
                        </p>
                        <button
                          type="submit"
                          data-testid="admin-order-save-btn"
                          className="rounded-xl bg-[#3B2D26] px-5 py-2 text-xs font-medium text-[#FBF8F3] hover:bg-[#4F3D34] cursor-pointer"
                        >
                          Guardar factura actualizada
                        </button>
                      </div>
                    </form>
                  ) : filteredOrders.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-[#3B2D26]/10 p-10 text-center text-xs text-[#766257]">
                      Aún no hay pedidos registrados en este filtro. Cuando una clienta confirme su compra en el checkout oficial aparecerá aquí automáticamente.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredOrders.map((order) => (
                        <div
                          key={order.id}
                          data-testid={`admin-order-${order.orderNumber}`}
                          className="rounded-xl bg-white border border-[#3B2D26]/12 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono-tabular text-sm font-semibold text-[#3B2D26]">
                                {order.orderNumber}
                              </span>
                              <span className="text-xs text-[#766257]">
                                · {new Date(order.createdAt).toLocaleDateString('es-EC')}
                              </span>
                              {order.couponCode && (
                                <span className="rounded-md bg-[#F5EFE6] px-2 py-0.5 text-[11px] font-medium text-[#5E755F]">
                                  Cupón {order.couponCode}
                                </span>
                              )}
                              {order.paymentMethod === 'transferencia' &&
                                order.transferReceiptUrl && (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-[#EBF3EC] px-2 py-0.5 text-[11px] font-medium text-[#5E755F]">
                                    <ImageIcon className="w-3 h-3" aria-hidden="true" />
                                    Comprobante adjunto
                                  </span>
                                )}
                            </div>
                            <p className="text-xs text-[#3B2D26]">
                              <strong>{order.customerName}</strong> · RUC/CI: {order.taxId} · {order.city}
                            </p>
                            <p className="text-xs text-[#766257]">
                              {order.items
                                .map((i) => `${i.name} (${i.size} × ${i.quantity})`)
                                .join(', ')}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <span className="font-mono-tabular text-base font-semibold text-[#3B2D26] mr-1">
                              {formatCurrency(order.total)}
                            </span>

                            <select
                              aria-label={`Estado pedido ${order.orderNumber}`}
                              value={order.status}
                              onChange={(e) =>
                                void onUpdateOrderStatus(
                                  order.id,
                                  e.target.value as OrderStatus
                                )
                              }
                              className="rounded-lg border border-[#3B2D26]/20 bg-[#FBF8F3] px-2.5 py-1.5 text-xs font-medium text-[#3B2D26]"
                            >
                              {ORDER_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() => {
                                setOrderSavedMsg('');
                                setEditingOrder({ ...order });
                              }}
                              data-testid={`admin-edit-order-${order.orderNumber}`}
                              aria-label={`Editar factura ${order.orderNumber}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#3B2D26]/20 bg-white px-2.5 py-1.5 text-xs font-medium text-[#3B2D26] hover:bg-[#F5EFE6] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Editar</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setPreviewOrder(order)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#3B2D26]/20 bg-white px-2.5 py-1.5 text-xs font-medium text-[#3B2D26] hover:bg-[#F5EFE6] cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Factura</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => void onDeleteOrder(order.id)}
                              data-testid={`admin-delete-order-${order.orderNumber}`}
                              aria-label={`Eliminar pedido ${order.orderNumber}`}
                              className="p-1.5 rounded-lg text-[#766257] hover:text-[#9E3F35] hover:bg-[#F5EFE6] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'store' && (
                <form
                  onSubmit={(e) => void handleSaveStore(e)}
                  className="max-w-3xl mx-auto rounded-2xl bg-white border border-[#3B2D26]/12 p-6 space-y-6"
                >
                  <h3 className="font-editorial text-2xl text-[#3B2D26]">
                    Identidad, Logo, Portada, Facturación y Cupones
                  </h3>

                  {/* Logo & Hero Upload */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-[#FBF8F3] border border-[#3B2D26]/10 p-4">
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#5D4C42]">
                        Logo oficial de marca
                      </p>
                      <div className="flex items-center gap-3">
                        <img
                          src={storeDraft.logoUrl || '/assets/babysolecito-sun-boutique.jpg'}
                          alt="Logo preview"
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-full object-cover border border-[#3B2D26]/15"
                        />
                        <input
                          ref={logoInputRef}
                          type="file"
                          accept="image/*"
                          onChange={(e) => void handleBrandImageUpload(e, 'logoUrl')}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => logoInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B2D26]/20 bg-white px-3 py-1.5 text-xs font-medium text-[#3B2D26] cursor-pointer"
                        >
                          <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cambiar logo</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#5D4C42]">
                        Foto editorial de portada (Hero)
                      </p>
                      <div className="flex items-center gap-3">
                        <img
                          src={storeDraft.heroImageUrl}
                          alt="Hero preview"
                          className="w-16 h-12 rounded-lg object-cover border border-[#3B2D26]/15"
                        />
                        <input
                          ref={heroInputRef}
                          type="file"
                          accept="image/*"
                          onChange={(e) => void handleBrandImageUpload(e, 'heroImageUrl')}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => heroInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B2D26]/20 bg-white px-3 py-1.5 text-xs font-medium text-[#3B2D26] cursor-pointer"
                        >
                          <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cambiar portada</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="cfg-name"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        Nombre de la tienda
                      </label>
                      <input
                        id="cfg-name"
                        type="text"
                        value={storeDraft.storeName}
                        onChange={(e) =>
                          setStoreDraft((s) => ({ ...s, storeName: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cfg-wa"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        WhatsApp privado (solo para recibir pedidos)
                      </label>
                      <input
                        id="cfg-wa"
                        type="text"
                        value={storeDraft.whatsappNumber}
                        onChange={(e) =>
                          setStoreDraft((s) => ({
                            ...s,
                            whatsappNumber: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm font-mono-tabular"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cfg-ruc"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        RUC / Identificación comercial para factura
                      </label>
                      <input
                        id="cfg-ruc"
                        type="text"
                        value={storeDraft.businessRuc}
                        onChange={(e) =>
                          setStoreDraft((s) => ({
                            ...s,
                            businessRuc: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm font-mono-tabular"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cfg-ship"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        Costo fijo de envío asegurado (USD)
                      </label>
                      <input
                        id="cfg-ship"
                        type="number"
                        min="0"
                        step="0.5"
                        value={storeDraft.shippingCost}
                        onChange={(e) =>
                          setStoreDraft((s) => ({
                            ...s,
                            shippingCost: parseFloat(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm font-mono-tabular"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cfg-disc"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        Descuento automático de bienvenida (%)
                      </label>
                      <input
                        id="cfg-disc"
                        type="number"
                        min="0"
                        max="90"
                        value={storeDraft.welcomeDiscountPercent}
                        onChange={(e) =>
                          setStoreDraft((s) => ({
                            ...s,
                            welcomeDiscountPercent:
                              parseInt(e.target.value, 10) || 0,
                          }))
                        }
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm font-mono-tabular"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cfg-pin"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        PIN de acceso secreto (4+ dígitos)
                      </label>
                      <input
                        id="cfg-pin"
                        type="text"
                        inputMode="numeric"
                        value={storeDraft.adminPin}
                        onChange={(e) =>
                          setStoreDraft((s) => ({ ...s, adminPin: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm font-mono-tabular"
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="cfg-address"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        Dirección comercial impresa en facturas
                      </label>
                      <input
                        id="cfg-address"
                        type="text"
                        value={storeDraft.businessAddress}
                        onChange={(e) =>
                          setStoreDraft((s) => ({
                            ...s,
                            businessAddress: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cfg-bank"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        Datos bancarios para transferencias
                      </label>
                      <input
                        id="cfg-bank"
                        type="text"
                        value={storeDraft.bankDetails}
                        onChange={(e) =>
                          setStoreDraft((s) => ({
                            ...s,
                            bankDetails: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cfg-policy"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        Política de envíos y cambios
                      </label>
                      <textarea
                        id="cfg-policy"
                        rows={2}
                        value={storeDraft.shippingPolicy}
                        onChange={(e) =>
                          setStoreDraft((s) => ({
                            ...s,
                            shippingPolicy: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cfg-headline"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        Titular principal de portada
                      </label>
                      <input
                        id="cfg-headline"
                        type="text"
                        value={storeDraft.heroHeadline}
                        onChange={(e) =>
                          setStoreDraft((s) => ({
                            ...s,
                            heroHeadline: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cfg-sub"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        Subtítulo de portada
                      </label>
                      <input
                        id="cfg-sub"
                        type="text"
                        value={storeDraft.heroSubheadline}
                        onChange={(e) =>
                          setStoreDraft((s) => ({
                            ...s,
                            heroSubheadline: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cfg-promo-banner"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        Banner promocional superior (opcional, aparece arriba del menú)
                      </label>
                      <input
                        id="cfg-promo-banner"
                        data-testid="admin-promo-banner-input"
                        type="text"
                        value={storeDraft.promoBanner ?? ''}
                        onChange={(e) =>
                          setStoreDraft((s) => ({
                            ...s,
                            promoBanner: e.target.value,
                          }))
                        }
                        placeholder="Ej: Envío asegurado a todo Ecuador · Algodón orgánico certificado"
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cfg-editorial-quote"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        Frase editorial en pie de página
                      </label>
                      <input
                        id="cfg-editorial-quote"
                        data-testid="admin-editorial-quote-input"
                        type="text"
                        value={storeDraft.editorialQuote}
                        onChange={(e) =>
                          setStoreDraft((s) => ({
                            ...s,
                            editorialQuote: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm"
                      />
                    </div>
                  </div>

                  {/* Promo Coupons Manager */}
                  <div className="rounded-xl bg-[#FBF8F3] border border-[#3B2D26]/12 p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Tag className="w-4 h-4 text-[#A67C46]" aria-hidden="true" />
                      <h4 className="text-sm font-medium text-[#3B2D26]">
                        Cupones promocionales (ej. MAMA10)
                      </h4>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={newCouponCode}
                        onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                        placeholder="Código (ej: MAMA15)"
                        className="flex-1 min-w-[140px] rounded-lg border border-[#3B2D26]/15 bg-white px-3 py-1.5 text-xs uppercase"
                      />
                      <input
                        type="number"
                        min="1"
                        max="90"
                        value={newCouponPercent}
                        onChange={(e) =>
                          setNewCouponPercent(parseInt(e.target.value, 10) || 10)
                        }
                        className="w-20 rounded-lg border border-[#3B2D26]/15 bg-white px-3 py-1.5 text-xs font-mono-tabular"
                      />
                      <button
                        type="button"
                        onClick={handleAddCoupon}
                        className="rounded-lg bg-[#3B2D26] px-3.5 py-1.5 text-xs font-medium text-[#FBF8F3] cursor-pointer"
                      >
                        + Cupón
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(storeDraft.coupons ?? []).map((c: PromoCoupon) => (
                        <div
                          key={c.code}
                          className="inline-flex items-center gap-2 rounded-lg bg-white border border-[#3B2D26]/15 px-3 py-1.5 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleCoupon(c.code)}
                            className={`font-mono-tabular font-semibold cursor-pointer ${
                              c.active ? 'text-[#5E755F]' : 'text-[#8C7A70] line-through'
                            }`}
                          >
                            {c.code} (-{c.discountPercent}%)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveCoupon(c.code)}
                            aria-label={`Eliminar cupón ${c.code}`}
                            className="text-[#8C7A70] hover:text-[#9E3F35] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {storeSavedMsg && (
                    <p className="text-xs font-medium text-[#5E755F]">
                      {storeSavedMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="rounded-xl bg-[#3B2D26] px-6 py-2.5 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] cursor-pointer"
                  >
                    Guardar y publicar ajustes
                  </button>
                </form>
              )}

              {activeTab === 'social' && (
                <div className="max-w-2xl mx-auto space-y-6">
                  <form
                    onSubmit={(e) => void handleAddSocialLink(e)}
                    className="rounded-2xl bg-white border border-[#3B2D26]/12 p-6 space-y-4"
                  >
                    <div>
                      <h3 className="font-editorial text-2xl text-[#3B2D26]">
                        Redes sociales de tu tienda
                      </h3>
                      <p className="text-xs text-[#766257] mt-1">
                        Aparecen únicamente como íconos limpios en el pie de página junto al ícono de WhatsApp.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="social-platform"
                          className="block text-xs font-medium text-[#5D4C42] mb-1"
                        >
                          Red social
                        </label>
                        <select
                          id="social-platform"
                          value={socialPlatform}
                          onChange={(e) =>
                            setSocialPlatform(e.target.value as SocialPlatform)
                          }
                          className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm text-[#3B2D26]"
                        >
                          {ALL_SOCIAL_PLATFORMS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="social-label"
                          className="block text-xs font-medium text-[#5D4C42] mb-1"
                        >
                          Nombre accesible (opcional)
                        </label>
                        <input
                          id="social-label"
                          type="text"
                          value={socialLabel}
                          onChange={(e) => setSocialLabel(e.target.value)}
                          placeholder="Ej: Instagram Babysolecito"
                          className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm text-[#3B2D26]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="social-url"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        Usuario o enlace completo
                      </label>
                      <input
                        id="social-url"
                        type="text"
                        value={socialUrl}
                        onChange={(e) => setSocialUrl(e.target.value)}
                        placeholder={activePlaceholder}
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm text-[#3B2D26]"
                      />
                    </div>

                    {socialMsg && (
                      <p
                        className={`text-xs font-medium ${
                          socialMsg.type === 'ok'
                            ? 'text-[#5E755F]'
                            : 'text-[#9E3F35]'
                        }`}
                      >
                        {socialMsg.text}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 rounded-xl bg-[#3B2D26] px-5 py-2.5 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Agregar red social</span>
                    </button>
                  </form>

                  <div className="rounded-2xl bg-white border border-[#3B2D26]/12 p-6 space-y-3">
                    <h4 className="font-editorial text-xl text-[#3B2D26]">
                      Íconos activos en la página
                    </h4>
                    <div className="flex items-center justify-between rounded-xl border border-[#3B2D26]/10 bg-[#FBF8F3] px-4 py-3 text-xs">
                      <span className="font-medium text-[#3B2D26]">
                        WhatsApp privado (solo ícono en pie de página y checkout)
                      </span>
                      <span className="font-mono-tabular text-[#766257]">
                        {config.whatsappNumber}
                      </span>
                    </div>

                    {(config.socialLinks ?? []).length === 0 ? (
                      <p className="text-xs text-[#766257]">
                        Aún no agregas redes adicionales (Instagram, TikTok, Facebook…).
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {(config.socialLinks ?? []).map((link) => (
                          <li
                            key={link.id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-[#3B2D26]/10 bg-[#FBF8F3] px-4 py-3"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Globe className="w-4 h-4 text-[#A67C46] shrink-0" aria-hidden="true" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-[#3B2D26] truncate">
                                  {link.label}
                                </p>
                                <p className="text-xs text-[#766257] truncate">
                                  {link.url}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleRemoveSocialLink(link.id)}
                              aria-label={`Eliminar ${link.label}`}
                              className="p-2 rounded-lg text-[#766257] hover:text-[#9E3F35] hover:bg-white cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'cloud' && (
                <div className="max-w-3xl mx-auto space-y-6">
                  <div className="rounded-2xl bg-white border border-[#3B2D26]/12 p-6 space-y-4">
                    <h3 className="font-editorial text-2xl text-[#3B2D26]">
                      Publicación automática en la nube (Firebase)
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5D4C42] leading-relaxed">
                      Conecta tu cuenta Google del dueño una sola vez para publicar automáticamente prendas, logo, portada, cupones y consultar las facturas enviadas por tus clientas.
                    </p>

                    {cloudFeedback && (
                      <p
                        className={`text-xs font-medium ${
                          cloudFeedback.type === 'ok'
                            ? 'text-[#5E755F]'
                            : 'text-[#9E3F35]'
                        }`}
                      >
                        {cloudFeedback.text}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-3 pt-1">
                      {!cloudUser ? (
                        <button
                          type="button"
                          disabled={cloudBusy}
                          onClick={() => void onConnectCloud()}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#3B2D26] px-5 py-2.5 text-xs font-medium text-[#FBF8F3] hover:bg-[#4F3D34] disabled:opacity-50 cursor-pointer"
                        >
                          <Cloud className="w-4 h-4 text-[#E6C79C]" aria-hidden="true" />
                          <span>
                            {cloudBusy ? 'Conectando…' : 'Conectar con Google y publicar'}
                          </span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={cloudBusy}
                            onClick={() => void onPublishAllToCloud()}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#3B2D26] px-5 py-2.5 text-xs font-medium text-[#FBF8F3] hover:bg-[#4F3D34] disabled:opacity-50 cursor-pointer"
                          >
                            <Cloud className="w-4 h-4 text-[#E6C79C]" aria-hidden="true" />
                            <span>
                              {cloudBusy ? 'Publicando…' : 'Sincronizar todo el catálogo ahora'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={cloudBusy}
                            onClick={() => void onDisconnectCloud()}
                            className="inline-flex items-center gap-2 rounded-xl border border-[#3B2D26]/20 bg-white px-4 py-2.5 text-xs font-medium text-[#3B2D26] hover:bg-[#F5EFE6] cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Cerrar sesión Google</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* JSON Backup */}
                  <div className="rounded-2xl bg-white border border-[#3B2D26]/12 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h4 className="font-editorial text-xl text-[#3B2D26]">
                        Respaldo local en JSON
                      </h4>
                      <p className="text-xs text-[#766257]">
                        Guarda o restaura todo tu catálogo, fotos comprimidas y configuración en un archivo.
                      </p>
                      {backupStatus && (
                        <p
                          className={`mt-2 text-xs font-medium ${
                            backupStatus.type === 'ok'
                              ? 'text-[#5E755F]'
                              : 'text-[#9E3F35]'
                          }`}
                        >
                          {backupStatus.text}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={handleExportJson}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#3B2D26]/20 bg-[#FBF8F3] px-4 py-2 text-xs font-medium text-[#3B2D26] hover:bg-[#F5EFE6] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Exportar respaldo</span>
                      </button>

                      <input
                        ref={backupInputRef}
                        type="file"
                        accept="application/json"
                        onChange={(e) => void handleImportJson(e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => backupInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#3B2D26]/20 bg-[#FBF8F3] px-4 py-2 text-xs font-medium text-[#3B2D26] hover:bg-[#F5EFE6] cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Importar respaldo</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
