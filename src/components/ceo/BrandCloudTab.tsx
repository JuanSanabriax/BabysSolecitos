import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Download,
  Globe,
  Image as ImageIcon,
  LogOut,
  Plus,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ALL_SOCIAL_PLATFORMS,
  type Product,
  type PromoCoupon,
  type SocialLink,
  type SocialPlatform,
  type StoreConfig,
  type StoreSnapshot,
} from '../../types';
import { normalizeSocialUrl, parseBackupJson } from '../../utils/commerce';
import { compressImageFile } from '../../utils/imageCompress';

interface BrandCloudTabProps {
  config: StoreConfig;
  products: Product[];
  cloudUser: User | null;
  cloudBusy: boolean;
  cloudFeedback: { type: 'ok' | 'err'; text: string } | null;
  onConnectCloud: () => Promise<boolean>;
  onDisconnectCloud: () => Promise<void>;
  onPublishAllToCloud: () => Promise<void>;
  onSaveStoreConfig: (next: StoreConfig) => Promise<void> | void;
  onApplySnapshot: (snapshot: StoreSnapshot) => Promise<void> | void;
}

export const BrandCloudTab: React.FC<BrandCloudTabProps> = ({
  config,
  products,
  cloudUser,
  cloudBusy,
  cloudFeedback,
  onConnectCloud,
  onDisconnectCloud,
  onPublishAllToCloud,
  onSaveStoreConfig,
  onApplySnapshot,
}) => {
  const [storeDraft, setStoreDraft] = useState<StoreConfig>(config);
  const [savedMsg, setSavedMsg] = useState('');
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponPercent, setNewCouponPercent] = useState(10);

  const [socialPlatform, setSocialPlatform] = useState<SocialPlatform>('instagram');
  const [socialLabel, setSocialLabel] = useState('');
  const [socialUrl, setSocialUrl] = useState('');
  const [socialMsg, setSocialMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [backupStatus, setBackupStatus] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const heroInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setStoreDraft(config);
  }, [config]);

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
      setSavedMsg(
        `${field === 'logoUrl' ? 'Logo' : 'Foto de portada'} optimizada (${sizeKb} KB). Guarda cambios para publicar.`
      );
    } catch {
      setSavedMsg('No pudimos procesar la imagen.');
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

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = storeDraft.adminPin.trim();
    if (cleanPin.length < 4 || !/^\d+$/.test(cleanPin)) {
      setSavedMsg('El PIN debe tener al menos 4 dígitos numéricos.');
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
    setSavedMsg(
      cloudUser
        ? 'Cambios de marca, datos bancarios y RUC publicados en vivo.'
        : 'Cambios guardados en este dispositivo.'
    );
  };

  const handleAddSocialLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setSocialMsg(null);
    const normalizedUrl = normalizeSocialUrl(socialUrl, socialPlatform);
    if (!normalizedUrl || !/^https?:\/\/.+\..+/i.test(normalizedUrl)) {
      setSocialMsg({
        type: 'err',
        text: 'Ingresa un usuario o enlace válido (ej: @babysolecito).',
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
    await onSaveStoreConfig({
      ...config,
      socialLinks: [...(config.socialLinks ?? []), newLink],
    });
    setSocialLabel('');
    setSocialUrl('');
    setSocialMsg({ type: 'ok', text: 'Red social añadida al pie de página.' });
  };

  const handleRemoveSocialLink = async (id: string) => {
    await onSaveStoreConfig({
      ...config,
      socialLinks: (config.socialLinks ?? []).filter((l) => l.id !== id),
    });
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
        text: 'El archivo JSON no tiene un formato válido.',
      });
      return;
    }
    await onApplySnapshot(parsed);
    setStoreDraft(parsed.config);
    setBackupStatus({
      type: 'ok',
      text: `Respaldo restaurado (${parsed.products.length} prendas).`,
    });
  };

  const activePlaceholder =
    ALL_SOCIAL_PLATFORMS.find((p) => p.id === socialPlatform)?.placeholder ??
    'https://...';

  return (
    <div className="space-y-6 max-w-5xl" data-testid="ceo-tab-brand-cloud">
      {/* Firebase Cloud Sync Card */}
      <div className="rounded-2xl bg-white p-6 shadow-sm border border-[#2C221E]/8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Cloud className="w-5 h-5 text-[#A67C46]" aria-hidden="true" />
              <h3 className="font-editorial text-2xl font-medium text-[#2C221E]">
                Estado de Conexión con Firebase
              </h3>
            </div>
            <p className="text-xs text-[#6E5C52]">
              {cloudUser
                ? `Sincronización en vivo activa (${cloudUser.email}). Cada cambio se refleja en toda la tienda y facturas.`
                : 'Conecta tu cuenta Google del dueño para sincronizar catálogo, facturas y ajustes en la nube.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!cloudUser ? (
              <button
                type="button"
                disabled={cloudBusy}
                onClick={() => void onConnectCloud()}
                data-testid="ceo-cloud-connect-btn"
                className="inline-flex items-center gap-2 rounded-xl bg-[#2C221E] px-4 py-2.5 text-xs font-medium text-[#F5F3EE] hover:bg-[#42342E] disabled:opacity-50 cursor-pointer"
              >
                <Cloud className="w-4 h-4 text-[#E6C79C]" aria-hidden="true" />
                <span>{cloudBusy ? 'Conectando…' : 'Conectar con Google'}</span>
              </button>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#EBF3EC] px-3 py-2 text-xs font-medium text-[#466348]">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Conectado</span>
                </span>
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={() => void onPublishAllToCloud()}
                  className="rounded-xl bg-[#2C221E] px-4 py-2 text-xs font-medium text-[#F5F3EE] hover:bg-[#42342E] disabled:opacity-50 cursor-pointer"
                >
                  {cloudBusy ? 'Sincronizando…' : 'Sincronizar todo ahora'}
                </button>
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={() => void onDisconnectCloud()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#2C221E]/18 bg-white px-3.5 py-2 text-xs font-medium text-[#5D4C42] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Desconectar</span>
                </button>
              </>
            )}
          </div>
        </div>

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

      {/* Brand, Fiscal, Bank & Shipping Form */}
      <form
        onSubmit={(e) => void handleSaveStore(e)}
        className="rounded-2xl bg-white p-6 shadow-sm border border-[#2C221E]/8 space-y-6"
      >
        <h3 className="font-editorial text-2xl font-medium text-[#2C221E]">
          Marca, Portada, Datos Bancarios y Facturación
        </h3>

        {/* Logo & Hero Upload */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-[#F5F3EE]/70 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={storeDraft.logoUrl || '/assets/babysolecito-sun-boutique.jpg'}
                alt="Logo"
                className="w-12 h-12 rounded-full object-cover border border-[#2C221E]/12 bg-white"
              />
              <div>
                <p className="text-xs font-semibold text-[#2C221E]">Logo oficial</p>
                <p className="text-[11px] text-[#6E5C52]">Visible en barra y facturas</p>
              </div>
            </div>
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2C221E]/18 bg-white px-3 py-1.5 text-xs font-medium text-[#2C221E] cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cambiar</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={storeDraft.heroImageUrl}
                alt="Portada"
                className="w-16 h-12 rounded-lg object-cover border border-[#2C221E]/12 bg-white"
              />
              <div>
                <p className="text-xs font-semibold text-[#2C221E]">Foto portada</p>
                <p className="text-[11px] text-[#6E5C52]">Hero de la tienda</p>
              </div>
            </div>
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2C221E]/18 bg-white px-3 py-1.5 text-xs font-medium text-[#2C221E] cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cambiar</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Nombre de la tienda
            </label>
            <input
              type="text"
              value={storeDraft.storeName}
              onChange={(e) =>
                setStoreDraft((s) => ({ ...s, storeName: e.target.value }))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm text-[#2C221E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              WhatsApp de ventas (recepción de pedidos)
            </label>
            <input
              type="text"
              value={storeDraft.whatsappNumber}
              onChange={(e) =>
                setStoreDraft((s) => ({ ...s, whatsappNumber: e.target.value }))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm font-mono-tabular text-[#2C221E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              RUC fiscal (impreso en facturas)
            </label>
            <input
              type="text"
              data-testid="ceo-brand-ruc"
              value={storeDraft.businessRuc}
              onChange={(e) =>
                setStoreDraft((s) => ({ ...s, businessRuc: e.target.value }))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm font-mono-tabular text-[#2C221E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Tarifa de envío asegurado (USD)
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              data-testid="ceo-brand-shipping"
              value={storeDraft.shippingCost}
              onChange={(e) =>
                setStoreDraft((s) => ({
                  ...s,
                  shippingCost: parseFloat(e.target.value) || 0,
                }))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm font-mono-tabular text-[#2C221E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Descuento bienvenida (%)
            </label>
            <input
              type="number"
              min="0"
              max="90"
              value={storeDraft.welcomeDiscountPercent}
              onChange={(e) =>
                setStoreDraft((s) => ({
                  ...s,
                  welcomeDiscountPercent: parseInt(e.target.value, 10) || 0,
                }))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm font-mono-tabular text-[#2C221E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              PIN ejecutivo del panel CEO
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={storeDraft.adminPin}
              onChange={(e) =>
                setStoreDraft((s) => ({ ...s, adminPin: e.target.value }))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm font-mono-tabular text-[#2C221E]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Dirección fiscal y comercial
            </label>
            <input
              type="text"
              value={storeDraft.businessAddress}
              onChange={(e) =>
                setStoreDraft((s) => ({ ...s, businessAddress: e.target.value }))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm text-[#2C221E]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Datos bancarios para transferencias
            </label>
            <input
              type="text"
              data-testid="ceo-brand-bank"
              value={storeDraft.bankDetails}
              onChange={(e) =>
                setStoreDraft((s) => ({ ...s, bankDetails: e.target.value }))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm text-[#2C221E]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Titular principal de portada (Hero)
            </label>
            <input
              type="text"
              value={storeDraft.heroHeadline}
              onChange={(e) =>
                setStoreDraft((s) => ({ ...s, heroHeadline: e.target.value }))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm text-[#2C221E]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Subtítulo de portada
            </label>
            <input
              type="text"
              value={storeDraft.heroSubheadline}
              onChange={(e) =>
                setStoreDraft((s) => ({ ...s, heroSubheadline: e.target.value }))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm text-[#2C221E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Banner promocional superior (opcional)
            </label>
            <input
              type="text"
              value={storeDraft.promoBanner ?? ''}
              onChange={(e) =>
                setStoreDraft((s) => ({ ...s, promoBanner: e.target.value }))
              }
              placeholder="Ej: Envíos a todo el país en 24-48h"
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm text-[#2C221E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Cita editorial en pie de página
            </label>
            <input
              type="text"
              value={storeDraft.editorialQuote}
              onChange={(e) =>
                setStoreDraft((s) => ({ ...s, editorialQuote: e.target.value }))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm text-[#2C221E]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#5D4C42] mb-1">
              Política de envíos y cambios
            </label>
            <textarea
              rows={2}
              value={storeDraft.shippingPolicy}
              onChange={(e) =>
                setStoreDraft((s) => ({ ...s, shippingPolicy: e.target.value }))
              }
              className="w-full rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3.5 py-2 text-sm text-[#2C221E]"
            />
          </div>
        </div>

        {/* Promo Coupons Manager */}
        <div className="rounded-xl bg-[#F5F3EE]/70 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#A67C46]" aria-hidden="true" />
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#2C221E]">
              Cupones Promocionales
            </h4>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newCouponCode}
              onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
              placeholder="Código (ej: MAMA15)"
              className="flex-1 min-w-[140px] rounded-xl border border-[#2C221E]/15 bg-white px-3 py-1.5 text-xs uppercase"
            />
            <input
              type="number"
              min="1"
              max="90"
              value={newCouponPercent}
              onChange={(e) =>
                setNewCouponPercent(parseInt(e.target.value, 10) || 10)
              }
              className="w-20 rounded-xl border border-[#2C221E]/15 bg-white px-3 py-1.5 text-xs font-mono-tabular"
            />
            <button
              type="button"
              onClick={handleAddCoupon}
              className="rounded-xl bg-[#2C221E] px-3.5 py-1.5 text-xs font-medium text-[#F5F3EE] cursor-pointer"
            >
              + Cupón
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(storeDraft.coupons ?? []).map((c: PromoCoupon) => (
              <div
                key={c.code}
                className="inline-flex items-center gap-2 rounded-xl bg-white border border-[#2C221E]/12 px-3 py-1.5 text-xs"
              >
                <button
                  type="button"
                  onClick={() =>
                    setStoreDraft((prev) => ({
                      ...prev,
                      coupons: (prev.coupons ?? []).map((item) =>
                        item.code === c.code
                          ? { ...item, active: !item.active }
                          : item
                      ),
                    }))
                  }
                  className={`font-mono-tabular font-semibold cursor-pointer ${
                    c.active ? 'text-[#5E755F]' : 'text-[#8C7A70] line-through'
                  }`}
                >
                  {c.code} (-{c.discountPercent}%)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStoreDraft((prev) => ({
                      ...prev,
                      coupons: (prev.coupons ?? []).filter(
                        (item) => item.code !== c.code
                      ),
                    }))
                  }
                  aria-label={`Eliminar cupón ${c.code}`}
                  className="text-[#8C7A70] hover:text-[#9E3F35] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {savedMsg && <p className="text-xs font-medium text-[#5E755F]">{savedMsg}</p>}

        <button
          type="submit"
          data-testid="ceo-save-brand-btn"
          className="rounded-xl bg-[#2C221E] px-6 py-3 text-xs font-semibold text-[#F5F3EE] hover:bg-[#42342E] cursor-pointer"
        >
          Guardar y publicar cambios
        </button>
      </form>

      {/* Social Links + JSON Backup Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Social Links */}
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-[#2C221E]/8 space-y-4">
          <h3 className="font-editorial text-2xl font-medium text-[#2C221E]">
            Redes Sociales
          </h3>
          <form onSubmit={(e) => void handleAddSocialLink(e)} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={socialPlatform}
                onChange={(e) => setSocialPlatform(e.target.value as SocialPlatform)}
                className="rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs text-[#2C221E]"
              >
                {ALL_SOCIAL_PLATFORMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={socialLabel}
                onChange={(e) => setSocialLabel(e.target.value)}
                placeholder="Etiqueta (opcional)"
                className="rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs text-[#2C221E]"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={socialUrl}
                onChange={(e) => setSocialUrl(e.target.value)}
                placeholder={activePlaceholder}
                className="flex-1 rounded-xl border border-[#2C221E]/15 bg-[#F5F3EE]/60 px-3 py-2 text-xs text-[#2C221E]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-[#2C221E] px-3.5 py-2 text-xs font-medium text-[#F5F3EE] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Añadir</span>
              </button>
            </div>
            {socialMsg && (
              <p
                className={`text-xs font-medium ${
                  socialMsg.type === 'ok' ? 'text-[#5E755F]' : 'text-[#9E3F35]'
                }`}
              >
                {socialMsg.text}
              </p>
            )}
          </form>

          <ul className="space-y-2">
            {(config.socialLinks ?? []).map((link) => (
              <li
                key={link.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#F5F3EE]/70 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Globe className="w-3.5 h-3.5 text-[#A67C46] shrink-0" aria-hidden="true" />
                  <span className="font-medium text-[#2C221E] truncate">
                    {link.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRemoveSocialLink(link.id)}
                  aria-label={`Eliminar ${link.label}`}
                  className="text-[#8C7A70] hover:text-[#9E3F35] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* JSON Backup */}
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-[#2C221E]/8 space-y-4">
          <h3 className="font-editorial text-2xl font-medium text-[#2C221E]">
            Respaldo JSON de Tienda
          </h3>
          <p className="text-xs text-[#6E5C52] leading-relaxed">
            Descarga una copia completa de tus {products.length} prendas, cupones y configuración o restaura una copia anterior en cualquier momento.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 rounded-xl border border-[#2C221E]/20 bg-[#F5F3EE] px-4 py-2.5 text-xs font-medium text-[#2C221E] hover:bg-[#EAE5DC] cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Exportar JSON</span>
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
              className="inline-flex items-center gap-2 rounded-xl border border-[#2C221E]/20 bg-white px-4 py-2.5 text-xs font-medium text-[#2C221E] hover:bg-[#F5F3EE] cursor-pointer"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>Importar JSON</span>
            </button>
          </div>
          {backupStatus && (
            <p
              className={`text-xs font-medium ${
                backupStatus.type === 'ok' ? 'text-[#5E755F]' : 'text-[#9E3F35]'
              }`}
            >
              {backupStatus.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
