import {
  ALL_BABY_SIZES,
  type BabyGender,
  type BabySize,
  type CartItem,
  type CollectionId,
  type Product,
  type SocialLink,
  type SocialPlatform,
  type StoreConfig,
  type StoreSnapshot,
} from '../types';

export interface LineItemDetail {
  product: Product;
  size: BabySize;
  quantity: number;
  lineTotal: number;
}

export interface CartSummary {
  lineItems: LineItemDetail[];
  itemCount: number;
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  total: number;
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  return `$${safe.toFixed(2)}`;
}

export function calculateCartTotals(
  cartItems: CartItem[],
  products: Product[],
  welcomeDiscountPercent: number
): CartSummary {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const lineItems: LineItemDetail[] = [];

  for (const item of cartItems) {
    if (item.quantity <= 0) continue;
    const product = productMap.get(item.productId);
    if (!product) continue;
    const lineTotal = Math.round(product.price * item.quantity * 100) / 100;
    lineItems.push({
      product,
      size: item.size,
      quantity: item.quantity,
      lineTotal,
    });
  }

  const itemCount = lineItems.reduce((sum, l) => sum + l.quantity, 0);
  const subtotal =
    Math.round(lineItems.reduce((sum, l) => sum + l.lineTotal, 0) * 100) / 100;
  const clampedDiscount = Math.min(Math.max(0, welcomeDiscountPercent), 90);
  const discountAmount =
    Math.round(subtotal * (clampedDiscount / 100) * 100) / 100;
  const total = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);

  return {
    lineItems,
    itemCount,
    subtotal,
    discountPercent: clampedDiscount,
    discountAmount,
    total,
  };
}

export function buildWhatsAppOrderMessage(params: {
  storeName: string;
  summary: CartSummary;
  giftNote: string;
}): string {
  const { storeName, summary, giftNote } = params;
  const lines: string[] = [
    `Hola ${storeName} ✨ Quisiera realizar el siguiente pedido:`,
    '',
  ];

  summary.lineItems.forEach((item, index) => {
    lines.push(
      `${index + 1}. *${item.product.name}* — Talla: ${item.size} × ${item.quantity} (${formatCurrency(item.lineTotal)})`
    );
  });

  lines.push('');
  lines.push(`Subtotal: ${formatCurrency(summary.subtotal)}`);
  if (summary.discountAmount > 0) {
    lines.push(
      `Descuento promocional (${summary.discountPercent}%): -${formatCurrency(summary.discountAmount)}`
    );
  }
  lines.push(`*Total estimado: ${formatCurrency(summary.total)}*`);

  const trimmedNote = giftNote.trim();
  if (trimmedNote.length > 0) {
    lines.push('');
    lines.push(`Nota de regalo / dedicatoria: "${trimmedNote}"`);
  }

  lines.push('');
  lines.push('Quedo atenta para coordinar envío y pago. ¡Muchas gracias!');

  return lines.join('\n');
}

export function normalizeWhatsAppDigits(whatsappNumber: string): string {
  const digits = whatsappNumber.replace(/\D/g, '');
  if (/^09\d{8}$/.test(digits)) {
    return `593${digits.slice(1)}`;
  }
  return digits.length >= 7 ? digits : '593993167765';
}

export function buildWhatsAppUrl(
  whatsappNumber: string,
  message: string
): string {
  const cleanNumber = normalizeWhatsAppDigits(whatsappNumber);
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
}

const VALID_SOCIAL_PLATFORMS = new Set<SocialPlatform>([
  'instagram',
  'tiktok',
  'facebook',
  'youtube',
  'web',
]);

export function normalizeSocialUrl(rawUrl: string, platform: SocialPlatform): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('@')) {
    const handle = trimmed.slice(1).replace(/\s+/g, '');
    if (!handle) return '';
    if (platform === 'instagram') return `https://instagram.com/${handle}`;
    if (platform === 'tiktok') return `https://tiktok.com/@${handle}`;
    if (platform === 'youtube') return `https://youtube.com/@${handle}`;
    if (platform === 'facebook') return `https://facebook.com/${handle}`;
    return `https://${handle}`;
  }
  if (/^[a-zA-Z0-9._-]+$/.test(trimmed) && !trimmed.includes('.')) {
    if (platform === 'instagram') return `https://instagram.com/${trimmed}`;
    if (platform === 'tiktok') return `https://tiktok.com/@${trimmed}`;
    if (platform === 'facebook') return `https://facebook.com/${trimmed}`;
    if (platform === 'youtube') return `https://youtube.com/@${trimmed}`;
  }
  return `https://${trimmed.replace(/^\/+/, '')}`;
}

export function verifyAdminPin(inputPin: string, storedPin: string): boolean {
  const normalizedInput = inputPin.trim();
  const normalizedStored = storedPin.trim() || '2026';
  return normalizedInput.length >= 4 && normalizedInput === normalizedStored;
}

const VALID_COLLECTIONS = new Set<CollectionId>([
  'rayito-de-sol',
  'algodon-puro',
  'dulce-arruyo',
  'bosque-tierno',
]);

const VALID_GARMENT_TYPES = new Set([
  'enterito',
  'vestido',
  'conjunto',
  'abrigo',
  'pijama',
] as const);

const VALID_GARMENT_PATTERNS = new Set([
  'liso',
  'rayas',
  'lunares',
  'flores',
] as const);

const VALID_GENDERS = new Set<BabyGender>(['nina', 'nino', 'unisex']);

export function normalizeHexColor(value: string | undefined, fallback = '#DFBC87'): string {
  const clean = String(value ?? '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(clean) ? clean.toUpperCase() : fallback;
}

export function validateProductInput(input: Partial<Product>): {
  valid: boolean;
  error?: string;
} {
  if (!input.name || input.name.trim().length < 2) {
    return { valid: false, error: 'Escribe el nombre de la prenda.' };
  }
  if (
    input.price === undefined ||
    !Number.isFinite(Number(input.price)) ||
    Number(input.price) <= 0
  ) {
    return { valid: false, error: 'Ingresa un precio válido mayor a 0.' };
  }
  if (!input.description || input.description.trim().length < 8) {
    return {
      valid: false,
      error: 'Agrega una breve descripción tierna de la prenda.',
    };
  }
  if (!input.sizes || input.sizes.length === 0) {
    return { valid: false, error: 'Selecciona al menos una talla disponible.' };
  }
  return { valid: true };
}

export function parseBackupJson(raw: string): StoreSnapshot | null {
  try {
    const parsed = JSON.parse(raw) as Partial<StoreSnapshot>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.config || !Array.isArray(parsed.products)) return null;

    const cfg = parsed.config as Partial<StoreConfig>;
    if (!cfg.storeName || typeof cfg.storeName !== 'string') return null;

    const cleanProducts: Product[] = parsed.products
      .filter((p): p is Product => Boolean(p && p.id && p.name))
      .map((p) => ({
        id: String(p.id),
        name: String(p.name),
        collectionId: VALID_COLLECTIONS.has(p.collectionId)
          ? p.collectionId
          : 'rayito-de-sol',
        gender: VALID_GENDERS.has(p.gender) ? p.gender : 'unisex',
        price: Number(p.price) > 0 ? Number(p.price) : 10,
        description: String(p.description ?? ''),
        imageUrl: String(p.imageUrl ?? ''),
        sizes: Array.isArray(p.sizes)
          ? p.sizes.filter((s): s is BabySize => ALL_BABY_SIZES.includes(s))
          : ['0-3M', '3-6M'],
        fabricDetail: String(p.fabricDetail ?? '100% Algodón Suave Orgánico'),
        garmentType: VALID_GARMENT_TYPES.has(p.garmentType)
          ? p.garmentType
          : 'enterito',
        garmentColor: normalizeHexColor(p.garmentColor, '#EED8D4'),
        garmentPattern: VALID_GARMENT_PATTERNS.has(p.garmentPattern)
          ? p.garmentPattern
          : 'liso',
      }));

    const cleanSocialLinks: SocialLink[] = Array.isArray(cfg.socialLinks)
      ? cfg.socialLinks
          .slice(0, 10)
          .filter((l): l is SocialLink => Boolean(l && l.url))
          .map((l, idx) => {
            const platform: SocialPlatform = VALID_SOCIAL_PLATFORMS.has(l.platform)
              ? l.platform
              : 'web';
            return {
              id: String(l.id ?? `social-${idx + 1}`).slice(0, 64),
              platform,
              label: String(l.label ?? platform).slice(0, 40),
              url: normalizeSocialUrl(String(l.url), platform).slice(0, 300),
            };
          })
          .filter((l) => /^https?:\/\//i.test(l.url))
      : [];

    return {
      config: {
        storeName: cfg.storeName,
        heroHeadline: String(
          cfg.heroHeadline ??
            'Como un rayito de sol sobre su piel recién llegada.'
        ),
        heroSubheadline: String(cfg.heroSubheadline ?? ''),
        editorialQuote: String(cfg.editorialQuote ?? ''),
        whatsappNumber: String(cfg.whatsappNumber ?? '0993167765'),
        welcomeDiscountPercent:
          typeof cfg.welcomeDiscountPercent === 'number'
            ? Math.min(Math.max(0, cfg.welcomeDiscountPercent), 90)
            : 0,
        promoBanner: String(cfg.promoBanner ?? ''),
        socialLinks: cleanSocialLinks,
        adminPin: String(cfg.adminPin ?? '2026'),
      },
      products: cleanProducts,
      updatedAt: String(parsed.updatedAt ?? new Date().toISOString()),
    };
  } catch {
    return null;
  }
}
