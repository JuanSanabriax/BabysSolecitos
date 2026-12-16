import {
  ALL_BABY_SIZES,
  type BabyGender,
  type BabySize,
  type CartItem,
  type CollectionId,
  type OrderInvoice,
  type OrderLineItem,
  type Product,
  type PromoCoupon,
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
  colorName: string;
  colorHex: string;
}

export interface CartSummary {
  lineItems: LineItemDetail[];
  itemCount: number;
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  shippingCost: number;
  total: number;
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  return `$${safe.toFixed(2)}`;
}

const KNOWN_COLOR_PALETTE: Array<{ name: string; r: number; g: number; b: number }> = [
  { name: 'Crema', r: 245, g: 239, b: 226 },
  { name: 'Marfil', r: 251, g: 248, b: 243 },
  { name: 'Blanco Puro', r: 255, g: 255, b: 255 },
  { name: 'Miel', r: 203, g: 177, b: 149 },
  { name: 'Caramelo', r: 196, g: 149, b: 102 },
  { name: 'Cacao', r: 92, g: 64, b: 51 },
  { name: 'Arena', r: 223, g: 188, b: 135 },
  { name: 'Rosa', r: 233, g: 183, b: 192 },
  { name: 'Palo de Rosa', r: 214, g: 158, b: 165 },
  { name: 'Carmesí', r: 200, g: 59, b: 63 },
  { name: 'Terracota', r: 196, g: 91, b: 68 },
  { name: 'Salvia', r: 158, g: 174, b: 157 },
  { name: 'Oliva Suave', r: 128, g: 143, b: 112 },
  { name: 'Celeste', r: 176, g: 202, b: 222 },
  { name: 'Azul Marino', r: 53, g: 76, b: 102 },
  { name: 'Gris Perla', r: 189, g: 189, b: 186 },
  { name: 'Negro Carbón', r: 44, g: 37, b: 34 },
];

export function inferColorName(hexColor: string, explicitName?: string): string {
  const cleanExplicit = explicitName?.trim();
  if (cleanExplicit) return cleanExplicit;
  const clean = normalizeHexColor(hexColor, '#F5EFE2').slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);

  let bestName = 'Crema';
  let bestDist = Number.POSITIVE_INFINITY;
  for (const entry of KNOWN_COLOR_PALETTE) {
    const dist =
      (r - entry.r) ** 2 + (g - entry.g) ** 2 + (b - entry.b) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      bestName = entry.name;
    }
  }
  return bestName;
}

export interface ProductColorChoice {
  name: string;
  hex: string;
  isOriginal: boolean;
}

export interface GarmentColorVisual {
  isShifted: boolean;
  filter: string;
  tintHex: string;
  tintOpacity: number;
  blendMode: 'normal' | 'color' | 'soft-light' | 'multiply';
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = normalizeHexColor(hex, '#F5EFE2').slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l: Math.round(l * 100) };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) {
    h = (g - b) / d + (g < b ? 6 : 0);
  } else if (max === g) {
    h = (b - r) / d + 2;
  } else {
    h = (r - g) / d + 4;
  }
  h /= 6;

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function getProductColorChoices(product: Product): ProductColorChoice[] {
  const primaryHex = normalizeHexColor(product.garmentColor, '#F5EFE2');
  const primaryName = inferColorName(primaryHex, product.colorName);

  return [{ name: primaryName, hex: primaryHex, isOriginal: true }];
}

export function computeGarmentColorVisual(
  fromHex: string,
  toHex: string,
  isOriginal: boolean
): GarmentColorVisual {
  const normalizedFrom = normalizeHexColor(fromHex, '#F5EFE2');
  const normalizedTo = normalizeHexColor(toHex, '#F5EFE2');

  if (isOriginal || normalizedFrom === normalizedTo) {
    return {
      isShifted: false,
      filter: 'none',
      tintHex: normalizedTo,
      tintOpacity: 0,
      blendMode: 'normal',
    };
  }

  const from = hexToHsl(normalizedFrom);
  const to = hexToHsl(normalizedTo);
  const deltaHue = ((to.h - from.h + 540) % 360) - 180;

  // Light neutral shade (Crema, Marfil, Blanco): in HSL near-white creams have high L (>= 86) even with S ~ 40-50
  if (to.l >= 86 || (to.s < 22 && to.l >= 78)) {
    return {
      isShifted: true,
      filter: 'grayscale(1) contrast(0.84) brightness(1.76) sepia(0.14)',
      tintHex: normalizedTo,
      tintOpacity: 0.24,
      blendMode: 'soft-light',
    };
  }

  // Deep / dark shade (Azul Marino, Carbón, Cacao)
  if (to.l <= 34) {
    return {
      isShifted: true,
      filter: `hue-rotate(${Math.round(deltaHue)}deg) saturate(0.74) brightness(0.78) contrast(1.06)`,
      tintHex: normalizedTo,
      tintOpacity: 0.48,
      blendMode: 'multiply',
    };
  }

  // Neutral original being tinted into a pastel/warm shade
  if (from.s < 18) {
    return {
      isShifted: true,
      filter: 'brightness(0.98) contrast(1.02)',
      tintHex: normalizedTo,
      tintOpacity: 0.56,
      blendMode: 'multiply',
    };
  }

  const satRatio = Math.min(1.22, Math.max(0.55, to.s / Math.max(from.s, 22)));
  const isLiftingToPastel = to.l >= 65 && from.l < 58;
  const lightRatio = isLiftingToPastel
    ? Math.min(1.48, Math.max(1.22, (to.l / Math.max(from.l, 38)) * 0.98))
    : Math.min(1.28, Math.max(0.9, to.l / Math.max(from.l, 38)));
  const contrastAdj = isLiftingToPastel ? ' contrast(0.90)' : '';

  return {
    isShifted: true,
    filter: `hue-rotate(${Math.round(deltaHue)}deg) saturate(${satRatio.toFixed(2)}) brightness(${lightRatio.toFixed(2)})${contrastAdj}`,
    tintHex: normalizedTo,
    tintOpacity: 0.46,
    blendMode: 'color',
  };
}

export function getEffectivePricing(product: Product): {
  currentPrice: number;
  compareAtPrice: number | null;
  discountPercent: number;
} {
  const currentPrice = Math.max(0.5, Number(product.price) || 10);
  const compareRaw = Number(product.compareAtPrice ?? 0);
  if (Number.isFinite(compareRaw) && compareRaw > currentPrice) {
    const discountPercent = Math.min(
      90,
      Math.max(1, Math.round(((compareRaw - currentPrice) / compareRaw) * 100))
    );
    return {
      currentPrice,
      compareAtPrice: Math.round(compareRaw * 100) / 100,
      discountPercent,
    };
  }
  return {
    currentPrice,
    compareAtPrice: null,
    discountPercent: 0,
  };
}

export function getSizeStock(product: Product, size: BabySize): number {
  if (!product.sizes.includes(size)) return 0;
  if (product.stockBySize && typeof product.stockBySize[size] === 'number') {
    return Math.max(0, Math.round(product.stockBySize[size]!));
  }
  return 6;
}

export function isProductSoldOut(product: Product): boolean {
  if (product.soldOut === true) return true;
  if (!product.sizes || product.sizes.length === 0) return true;
  return product.sizes.every((s) => getSizeStock(product, s) <= 0);
}

export function sortProductsByPriority(products: Product[]): Product[] {
  return products
    .map((p, idx) => ({ p, idx }))
    .sort((a, b) => {
      const featA = a.p.featured === true ? 0 : 1;
      const featB = b.p.featured === true ? 0 : 1;
      if (featA !== featB) return featA - featB;
      return a.idx - b.idx;
    })
    .map(({ p }) => p);
}

const LEGACY_DEFAULT_HEAD = [
  'vestido-tul-festivo',
  'enterito-henley-miel',
  'conjunto-rayas-salvia',
  'vestido-crema-flores',
];

export function upgradeLegacyDefaultOrder(
  products: Product[],
  defaultProducts: Product[]
): { products: Product[]; upgraded: boolean } {
  if (products.length < LEGACY_DEFAULT_HEAD.length) {
    return { products, upgraded: false };
  }
  const matchesLegacyHead = LEGACY_DEFAULT_HEAD.every(
    (id, index) => products[index]?.id === id
  );
  if (!matchesLegacyHead) {
    return { products, upgraded: false };
  }

  const defaultRank = new Map(defaultProducts.map((p, idx) => [p.id, idx]));
  const upgradedList = [...products].sort((a, b) => {
    const rankA = defaultRank.has(a.id) ? defaultRank.get(a.id)! : -1;
    const rankB = defaultRank.has(b.id) ? defaultRank.get(b.id)! : -1;
    return rankA - rankB;
  });
  return { products: upgradedList, upgraded: true };
}

export function validateCouponCode(
  rawCode: string,
  coupons: PromoCoupon[]
): PromoCoupon | null {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) return null;
  return (
    coupons.find(
      (c) => c.active && c.code.trim().toUpperCase() === normalized && c.discountPercent > 0
    ) ?? null
  );
}

export function calculateCartTotals(
  cartItems: CartItem[],
  products: Product[],
  welcomeDiscountPercent: number,
  couponDiscountPercent = 0,
  shippingCost = 0,
  includeShipping = false
): CartSummary {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const lineItems: LineItemDetail[] = [];

  for (const item of cartItems) {
    if (item.quantity <= 0) continue;
    const product = productMap.get(item.productId);
    if (!product) continue;
    const lineTotal = Math.round(product.price * item.quantity * 100) / 100;
    const fallbackHex = normalizeHexColor(product.garmentColor, '#F5EFE2');
    const colorHex = item.colorHex
      ? normalizeHexColor(item.colorHex, fallbackHex)
      : fallbackHex;
    const colorName =
      item.colorName?.trim() || inferColorName(colorHex, product.colorName);

    lineItems.push({
      product,
      size: item.size,
      quantity: item.quantity,
      lineTotal,
      colorName,
      colorHex,
    });
  }

  const itemCount = lineItems.reduce((sum, l) => sum + l.quantity, 0);
  const subtotal =
    Math.round(lineItems.reduce((sum, l) => sum + l.lineTotal, 0) * 100) / 100;
  const clampedDiscount = Math.min(
    Math.max(0, Number(welcomeDiscountPercent) || 0) +
      Math.max(0, Number(couponDiscountPercent) || 0),
    90
  );
  const discountAmount =
    Math.round(subtotal * (clampedDiscount / 100) * 100) / 100;
  const appliedShipping =
    includeShipping && lineItems.length > 0
      ? Math.max(0, Math.round((Number(shippingCost) || 0) * 100) / 100)
      : 0;
  const total = Math.max(
    0,
    Math.round((subtotal - discountAmount + appliedShipping) * 100) / 100
  );

  return {
    lineItems,
    itemCount,
    subtotal,
    discountPercent: clampedDiscount,
    discountAmount,
    shippingCost: appliedShipping,
    total,
  };
}

export function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `BS-${year}-${suffix}`;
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

export function buildWhatsAppInvoiceMessage(
  order: OrderInvoice,
  storeName: string
): string {
  const paymentLabels: Record<OrderInvoice['paymentMethod'], string> = {
    transferencia: 'Transferencia Bancaria',
    tarjeta: 'Tarjeta / Link de Pago',
    contraentrega: 'Pago Contra Entrega',
  };

  const lines: string[] = [
    `Hola *${storeName}* ✨ Envío mi comprobante de pedido y factura:`,
    `*N° de Orden:* ${order.orderNumber}`,
    `*Fecha:* ${new Date(order.createdAt).toLocaleString('es-EC')}`,
    '',
    '*Datos de Facturación:*',
    order.billingType === 'consumidor-final'
      ? `• Consumidor Final (${order.customerName})`
      : `• Razón Social: ${order.customerName}\n• Cédula / RUC: ${order.taxId}`,
    order.phone ? `• Teléfono: ${order.phone}` : '',
    order.email ? `• Email: ${order.email}` : '',
    '',
    '*Entrega:*',
    `• Ciudad: ${order.city}`,
    `• Dirección: ${order.address}`,
    order.reference ? `• Referencia: ${order.reference}` : '',
    `• Método de pago: ${paymentLabels[order.paymentMethod]}`,
    order.paymentMethod === 'transferencia' && order.transferReceiptUrl
      ? '• Comprobante de transferencia: Adjuntado en la orden (envío captura por este chat)'
      : '',
    '',
    '*Detalle de prendas:*',
  ];

  order.items.forEach((item, idx) => {
    lines.push(
      `${idx + 1}. ${item.name} (${item.colorName}, Talla ${item.size}) × ${item.quantity} — ${formatCurrency(item.lineTotal)}`
    );
  });

  lines.push('');
  lines.push(`Subtotal: ${formatCurrency(order.subtotal)}`);
  if (order.discountAmount > 0) {
    lines.push(
      `Descuento${order.couponCode ? ` (${order.couponCode})` : ''}: -${formatCurrency(order.discountAmount)}`
    );
  }
  lines.push(`Envío asegurado: ${formatCurrency(order.shippingCost)}`);
  lines.push(`*TOTAL A PAGAR: ${formatCurrency(order.total)}*`);

  if (order.giftNote.trim()) {
    lines.push('');
    lines.push(`Nota de regalo: "${order.giftNote.trim()}"`);
  }

  lines.push('');
  lines.push('¡Quedo atenta para agendar, despachar y recibir mi pedido! 🤍');

  return lines.filter((line) => line !== '').join('\n');
}

export function deductInventoryForOrder(
  products: Product[],
  items: OrderLineItem[]
): Product[] {
  return products.map((product) => {
    const orderedForProduct = items.filter((i) => i.productId === product.id);
    if (orderedForProduct.length === 0) return product;

    const nextStockBySize: Partial<Record<BabySize, number>> = {
      ...(product.stockBySize ?? {}),
    };

    for (const size of product.sizes) {
      if (typeof nextStockBySize[size] !== 'number') {
        nextStockBySize[size] = 6;
      }
    }

    for (const ordered of orderedForProduct) {
      const current = getSizeStock(product, ordered.size);
      nextStockBySize[ordered.size] = Math.max(0, current - ordered.quantity);
    }

    return {
      ...product,
      stockBySize: nextStockBySize,
    };
  });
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
      .map((p) => {
        const garmentColor = normalizeHexColor(p.garmentColor, '#EED8D4');
        const stockBySize: Partial<Record<BabySize, number>> = {};
        if (p.stockBySize && typeof p.stockBySize === 'object') {
          for (const s of ALL_BABY_SIZES) {
            const val = p.stockBySize[s];
            if (typeof val === 'number' && Number.isFinite(val)) {
              stockBySize[s] = Math.max(0, Math.round(val));
            }
          }
        }
        return {
          id: String(p.id),
          name: String(p.name),
          collectionId: VALID_COLLECTIONS.has(p.collectionId)
            ? p.collectionId
            : 'rayito-de-sol',
          gender: VALID_GENDERS.has(p.gender) ? p.gender : 'unisex',
          price: Number(p.price) > 0 ? Number(p.price) : 10,
          compareAtPrice:
            typeof p.compareAtPrice === 'number' && p.compareAtPrice > Number(p.price)
              ? p.compareAtPrice
              : undefined,
          costPrice:
            typeof p.costPrice === 'number' && p.costPrice >= 0 ? p.costPrice : undefined,
          description: String(p.description ?? ''),
          imageUrl: String(p.imageUrl ?? ''),
          sizes: Array.isArray(p.sizes)
            ? p.sizes.filter((s): s is BabySize => ALL_BABY_SIZES.includes(s))
            : ['0-3M', '3-6M'],
          stockBySize:
            Object.keys(stockBySize).length > 0 ? stockBySize : undefined,
          fabricDetail: String(p.fabricDetail ?? '100% Algodón Suave Orgánico'),
          garmentType: VALID_GARMENT_TYPES.has(p.garmentType)
            ? p.garmentType
            : 'enterito',
          garmentColor,
          colorName: inferColorName(garmentColor, p.colorName),
          garmentPattern: VALID_GARMENT_PATTERNS.has(p.garmentPattern)
            ? p.garmentPattern
            : 'liso',
          active: p.active !== false,
          soldOut: Boolean(p.soldOut),
          featured: Boolean(p.featured),
        };
      });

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

    const cleanCoupons: PromoCoupon[] = Array.isArray(cfg.coupons)
      ? cfg.coupons
          .slice(0, 15)
          .filter((c): c is PromoCoupon => Boolean(c && c.code))
          .map((c) => ({
            code: String(c.code).trim().toUpperCase().slice(0, 24),
            discountPercent: Math.min(
              Math.max(1, Math.round(Number(c.discountPercent) || 10)),
              90
            ),
            active: Boolean(c.active ?? true),
          }))
      : [{ code: 'MAMA10', discountPercent: 10, active: true }];

    return {
      config: {
        storeName: cfg.storeName,
        heroHeadline: String(
          cfg.heroHeadline ?? 'Ropa orgánica de algodón para bebé'
        ),
        heroSubheadline: String(cfg.heroSubheadline ?? ''),
        editorialQuote: String(cfg.editorialQuote ?? ''),
        whatsappNumber: String(cfg.whatsappNumber ?? '0993167765'),
        welcomeDiscountPercent:
          typeof cfg.welcomeDiscountPercent === 'number'
            ? Math.min(Math.max(0, cfg.welcomeDiscountPercent), 90)
            : 0,
        promoBanner: String(cfg.promoBanner ?? ''),
        logoUrl: String(
          !cfg.logoUrl ||
            cfg.logoUrl === '/assets/babysolecito-logo.jpg' ||
            cfg.logoUrl === '/assets/babysolecito-sun-logo.jpg'
            ? '/assets/babysolecito-sun-boutique.jpg'
            : cfg.logoUrl
        ),
        heroImageUrl: String(
          cfg.heroImageUrl ??
            '/assets/aistudio/WhatsApp_Image_2026-12-14_at_10.41.25_PM__4__225c18df.jpeg'
        ),
        shippingCost:
          typeof cfg.shippingCost === 'number' && cfg.shippingCost >= 0
            ? cfg.shippingCost
            : 3.5,
        businessRuc: String(cfg.businessRuc ?? '0999999999001'),
        businessAddress: String(
          cfg.businessAddress ?? 'Guayaquil, Ecuador · Envíos a todo el país'
        ),
        bankDetails: String(
          cfg.bankDetails ??
            'Banco Pichincha · Cuenta de Ahorros · N° 2200000000 · Titular: Babysolecito'
        ),
        shippingPolicy: String(
          cfg.shippingPolicy ??
            'Envíos asegurados en 24-48h a todo el país. Cambios sin costo por talla dentro de los primeros 7 días con etiqueta intacta.'
        ),
        coupons: cleanCoupons,
        socialLinks: cleanSocialLinks,
        adminPin: String(cfg.adminPin ?? '2026'),
        monthlyGoal:
          typeof cfg.monthlyGoal === 'number' && cfg.monthlyGoal >= 0
            ? cfg.monthlyGoal
            : 2500,
      },
      products: cleanProducts,
      updatedAt: String(parsed.updatedAt ?? new Date().toISOString()),
    };
  } catch {
    return null;
  }
}
