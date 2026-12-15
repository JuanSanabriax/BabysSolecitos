import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Download,
  Globe,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { COLLECTIONS, getCollectionById } from '../data/collections';
import {
  ALL_BABY_GENDERS,
  ALL_BABY_SIZES,
  ALL_GARMENT_PATTERNS,
  ALL_GARMENT_TYPES,
  ALL_SOCIAL_PLATFORMS,
  type BabyGender,
  type BabySize,
  type CollectionId,
  type GarmentPattern3D,
  type GarmentType3D,
  type Product,
  type SocialLink,
  type SocialPlatform,
  type StoreConfig,
  type StoreSnapshot,
} from '../types';
import {
  formatCurrency,
  normalizeSocialUrl,
  parseBackupJson,
  validateProductInput,
  verifyAdminPin,
} from '../utils/commerce';
import { requestProductDescription } from '../utils/aiClient';
import { compressImageFile } from '../utils/imageCompress';

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
  config: StoreConfig;
  products: Product[];
  cloudUser: User | null;
  cloudBusy: boolean;
  cloudFeedback: { type: 'ok' | 'err'; text: string } | null;
  onConnectCloud: () => Promise<boolean>;
  onDisconnectCloud: () => Promise<void>;
  onPublishAllToCloud: () => Promise<void>;
  onSaveStoreConfig: (next: StoreConfig) => Promise<void> | void;
  onUpsertProduct: (product: Product, isNew: boolean) => Promise<void> | void;
  onDeleteProduct: (id: string) => Promise<void> | void;
  onApplySnapshot: (snapshot: StoreSnapshot) => Promise<void> | void;
}

type AdminTab = 'products' | 'store' | 'social' | 'cloud';

const EMPTY_FORM: Omit<Product, 'id'> = {
  name: '',
  collectionId: 'rayito-de-sol',
  gender: 'unisex',
  price: 10,
  description: '',
  imageUrl: '',
  sizes: ['0-3M', '3-6M', '6-12M'],
  fabricDetail: '100% Algodón Suave Orgánico',
  garmentType: 'enterito',
  garmentColor: '#DFBC87',
  garmentPattern: 'liso',
};

const QUICK_COLOR_SWATCHES = [
  '#DFBC87',
  '#F3ECE0',
  '#EED8D4',
  '#A4B2A0',
  '#9EA8C8',
  '#C83B3F',
  '#2B3A54',
];

export const AdminModal: React.FC<AdminModalProps> = ({
  open,
  onClose,
  config,
  products,
  cloudUser,
  cloudBusy,
  cloudFeedback,
  onConnectCloud,
  onDisconnectCloud,
  onPublishAllToCloud,
  onSaveStoreConfig,
  onUpsertProduct,
  onDeleteProduct,
  onApplySnapshot,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('products');

  // Product editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Product, 'id'>>(EMPTY_FORM);
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [compressInfo, setCompressInfo] = useState<string>('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  // Store settings draft
  const [storeDraft, setStoreDraft] = useState<StoreConfig>(config);
  const [storeSavedMsg, setStoreSavedMsg] = useState('');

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

  if (!open) return null;

  const handleClose = () => {
    setUnlocked(false);
    setPinInput('');
    setPinError('');
    setFormMsg(null);
    setStoreSavedMsg('');
    setSocialMsg(null);
    setBackupStatus(null);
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
    setForm({
      name: p.name,
      collectionId: p.collectionId,
      gender: p.gender ?? 'unisex',
      price: p.price,
      description: p.description,
      imageUrl: p.imageUrl,
      sizes: [...p.sizes],
      fabricDetail: p.fabricDetail,
      garmentType: p.garmentType ?? 'enterito',
      garmentColor: p.garmentColor ?? '#DFBC87',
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
      return { ...prev, sizes: nextSizes };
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

  const handleGenerateCopy = async () => {
    setAiGenerating(true);
    setFormMsg(null);
    const text = await requestProductDescription({
      name: form.name || 'Prenda orgánica Babysolecito',
      collectionId: form.collectionId,
      fabricDetail: form.fabricDetail,
    });
    setForm((prev) => ({ ...prev, description: text }));
    setAiGenerating(false);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateProductInput(form);
    if (!validation.valid) {
      setFormMsg({ type: 'err', text: validation.error ?? 'Revisa los campos.' });
      return;
    }

    if (editingId) {
      const updatedProduct: Product = { ...form, id: editingId };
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
      const createdProduct: Product = { ...form, id };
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3B2D26]/65 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Panel privado de administración"
      data-testid="admin-modal"
    >
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-[#FBF8F3] border border-[#3B2D26]/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#3B2D26] text-[#FBF8F3]">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-[#E6C79C]" aria-hidden="true" />
            <h2 className="font-editorial text-2xl font-medium">
              Estudio Privado · {config.storeName}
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
                Ingresa tu PIN numérico para gestionar prendas, WhatsApp, redes sociales y publicación automática.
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
            <div className="px-6 py-2.5 bg-[#F5EFE6] border-b border-[#3B2D26]/10 space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {cloudUser ? (
                  <div className="flex items-center gap-2 text-[#3B2D26]">
                    <Check className="w-4 h-4 text-[#5E755F]" aria-hidden="true" />
                    <span>
                      <strong>Publicación automática activa</strong> ({cloudUser.email}) — todo cambio se publica al instante para tus clientes.
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-[#5D4C42]">
                    <Cloud className="w-4 h-4 text-[#A67C46]" aria-hidden="true" />
                    <span>
                      Conecta tu cuenta Google una vez para publicar automáticamente cada cambio a todos tus clientes.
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
            <div className="flex items-center gap-2 px-6 py-3 bg-white border-b border-[#3B2D26]/10 overflow-x-auto">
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
                onClick={() => setActiveTab('store')}
                data-testid="admin-tab-store"
                className={`px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  activeTab === 'store'
                    ? 'bg-[#3B2D26] text-[#FBF8F3]'
                    : 'bg-[#F5EFE6] text-[#5D4C42] hover:text-[#3B2D26]'
                }`}
              >
                Tienda y WhatsApp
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

                    <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                      {products.map((p) => (
                        <div
                          key={p.id}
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
                              <p className="text-xs text-[#766257]">
                                {getCollectionById(p.collectionId).name} ·{' '}
                                {formatCurrency(p.price)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditProduct(p)}
                              aria-label={`Editar ${p.name}`}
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
                      ))}
                    </div>
                  </div>

                  {/* Right: Add / Edit Form */}
                  <form
                    onSubmit={(e) => void handleSaveProduct(e)}
                    className="lg:col-span-7 rounded-2xl bg-white border border-[#3B2D26]/12 p-5 space-y-4"
                  >
                    <h3 className="font-editorial text-2xl text-[#3B2D26]">
                      {editingId ? 'Editar prenda' : 'Agregar nueva prenda'}
                    </h3>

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
                          Precio (USD)
                        </label>
                        <input
                          id="prod-price"
                          type="number"
                          min="1"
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
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="prod-garment-type"
                            className="block text-xs font-medium text-[#5D4C42] mb-1"
                          >
                            Tipo de prenda
                          </label>
                          <select
                            id="prod-garment-type"
                            data-testid="admin-garment-type"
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
                            data-testid="admin-garment-pattern"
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
                      </div>

                      <div>
                        <label
                          htmlFor="prod-garment-color"
                          className="block text-xs font-medium text-[#5D4C42] mb-1.5"
                        >
                          Color principal
                        </label>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <input
                            id="prod-garment-color"
                            data-testid="admin-garment-color"
                            type="color"
                            value={form.garmentColor}
                            onChange={(e) =>
                              setForm((f) => ({
                                ...f,
                                garmentColor: e.target.value.toUpperCase(),
                              }))
                            }
                            className="h-9 w-12 rounded-lg border border-[#3B2D26]/20 bg-white p-0.5 cursor-pointer"
                          />
                          <span className="text-xs font-mono-tabular text-[#5D4C42]">
                            {form.garmentColor.toUpperCase()}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {QUICK_COLOR_SWATCHES.map((swatch) => (
                              <button
                                key={swatch}
                                type="button"
                                onClick={() =>
                                  setForm((f) => ({
                                    ...f,
                                    garmentColor: swatch,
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
                      </div>
                    </div>

                    {/* Sizes */}
                    <div>
                      <p className="text-xs font-medium text-[#5D4C42] mb-1.5">
                        Tallas disponibles
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_BABY_SIZES.map((s) => {
                          const selected = form.sizes.includes(s);
                          return (
                            <button
                              key={s}
                              type="button"
                              onClick={() => toggleSize(s)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                                selected
                                  ? 'bg-[#3B2D26] text-[#FBF8F3]'
                                  : 'bg-[#F5EFE6] text-[#5D4C42]'
                              }`}
                            >
                              {s}
                            </button>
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

                    {/* Description + AI Writer */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label
                          htmlFor="prod-desc"
                          className="text-xs font-medium text-[#5D4C42]"
                        >
                          Descripción tierna
                        </label>
                        <button
                          type="button"
                          onClick={handleGenerateCopy}
                          disabled={aiGenerating}
                          data-testid="ai-describe-button"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#E6C79C]/45 px-3 py-1 text-xs font-medium text-[#3B2D26] hover:bg-[#E6C79C]/70 transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {aiGenerating
                              ? 'Redactando…'
                              : 'Redactar descripción con IA'}
                          </span>
                        </button>
                      </div>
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

              {activeTab === 'store' && (
                <form
                  onSubmit={(e) => void handleSaveStore(e)}
                  className="max-w-2xl mx-auto rounded-2xl bg-white border border-[#3B2D26]/12 p-6 space-y-4"
                >
                  <h3 className="font-editorial text-2xl text-[#3B2D26]">
                    Identidad de tienda, WhatsApp y seguridad
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="cfg-name"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        Nombre de la boutique
                      </label>
                      <input
                        id="cfg-name"
                        type="text"
                        value={storeDraft.storeName}
                        onChange={(e) =>
                          setStoreDraft((s) => ({
                            ...s,
                            storeName: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cfg-wa"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        WhatsApp privado (solo para abrir el chat, oculto al público)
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
                        placeholder="Ej: 0993167765"
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm font-mono-tabular"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cfg-disc"
                        className="block text-xs font-medium text-[#5D4C42] mb-1"
                      >
                        Descuento global (% · 0 = sin descuento)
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
                          setStoreDraft((s) => ({
                            ...s,
                            adminPin: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#3B2D26]/15 bg-[#FBF8F3] px-3.5 py-2 text-sm font-mono-tabular"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="cfg-promo"
                      className="block text-xs font-medium text-[#5D4C42] mb-1"
                    >
                      Aviso de promoción en portada (opcional · vacío = oculto)
                    </label>
                    <input
                      id="cfg-promo"
                      type="text"
                      value={storeDraft.promoBanner ?? ''}
                      onChange={(e) =>
                        setStoreDraft((s) => ({
                          ...s,
                          promoBanner: e.target.value,
                        }))
                      }
                      placeholder="Ej: Promoción 3 prendas por $25 o envío gratis hoy"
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
                      Subtítulo emotivo
                    </label>
                    <textarea
                      id="cfg-sub"
                      rows={2}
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
                      htmlFor="cfg-quote"
                      className="block text-xs font-medium text-[#5D4C42] mb-1"
                    >
                      Cita editorial de la marca
                    </label>
                    <textarea
                      id="cfg-quote"
                      rows={2}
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

                  {storeSavedMsg && (
                    <p className="text-xs font-medium text-[#5E755F]">
                      {storeSavedMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="rounded-xl bg-[#3B2D26] px-6 py-2.5 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] cursor-pointer"
                  >
                    Guardar ajustes de tienda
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
                          data-testid="admin-social-platform"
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
                          data-testid="admin-social-label"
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
                        data-testid="admin-social-url"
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
                      data-testid="admin-social-add"
                      className="inline-flex items-center gap-2 rounded-xl bg-[#3B2D26] px-5 py-2.5 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Agregar red social</span>
                    </button>
                  </form>

                  {/* Configured Social Links */}
                  <div className="rounded-2xl bg-white border border-[#3B2D26]/12 p-6 space-y-3">
                    <h4 className="font-editorial text-xl text-[#3B2D26]">
                      Íconos activos en la página
                    </h4>
                    <div className="flex items-center justify-between rounded-xl border border-[#3B2D26]/10 bg-[#FBF8F3] px-4 py-3 text-xs">
                      <span className="font-medium text-[#3B2D26]">
                        WhatsApp (botón Finalizar compra e ícono en pie de página)
                      </span>
                      <span className="font-mono-tabular text-[#766257]">
                        {config.whatsappNumber}
                      </span>
                    </div>

                    {(config.socialLinks ?? []).length === 0 ? (
                      <p className="text-xs text-[#766257]">
                        Aún no agregas redes adicionales (Instagram, TikTok, Facebook…). Agrégalas arriba cuando quieras.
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
                      Publicación automática en la nube
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5D4C42] leading-relaxed">
                      Tu tienda ya tiene base de datos en la nube configurada. Conecta tu cuenta Google del dueño una sola vez para que cada cambio que hagas aquí (prendas, precios, promociones, WhatsApp y redes) se publique automáticamente para todos tus clientes.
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
