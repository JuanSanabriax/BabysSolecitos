import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type {
  BabyGender,
  BabySize,
  CollectionId,
  GarmentPattern3D,
  GarmentType3D,
  OrderInvoice,
  OrderStatus,
  Product,
  PromoCoupon,
  SocialLink,
  SocialPlatform,
  StoreConfig,
  TrafficSource,
} from '../types';
import { ALL_BABY_SIZES } from '../types';
import { DEFAULT_STORE_CONFIG } from '../data/defaultStore';
import { inferColorName, normalizeHexColor, normalizeSocialUrl } from './commerce';

const VALID_COLLECTIONS = new Set<CollectionId>([
  'rayito-de-sol',
  'algodon-puro',
  'dulce-arruyo',
  'bosque-tierno',
]);

const VALID_GENDERS = new Set<BabyGender>(['nina', 'nino', 'unisex']);
const VALID_GARMENT_TYPES = new Set<GarmentType3D>([
  'enterito',
  'vestido',
  'conjunto',
  'abrigo',
  'pijama',
]);
const VALID_PATTERNS = new Set<GarmentPattern3D>([
  'liso',
  'rayas',
  'lunares',
  'flores',
]);
const VALID_PLATFORMS = new Set<SocialPlatform>([
  'instagram',
  'tiktok',
  'facebook',
  'youtube',
  'web',
]);
const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'Pendiente',
  'Pagado',
  'Enviado',
  'Entregado',
  'Cancelado',
]);

const VALID_TRAFFIC_SOURCES = new Set<TrafficSource>([
  'TikTok',
  'Instagram',
  'WhatsApp',
  'Directo',
]);

function sanitizeSocialLinks(links: unknown): SocialLink[] {
  if (!Array.isArray(links)) return [];
  const result: SocialLink[] = [];
  for (const item of links.slice(0, 10)) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Partial<SocialLink>;
    const platform: SocialPlatform =
      raw.platform && VALID_PLATFORMS.has(raw.platform) ? raw.platform : 'web';
    const url = normalizeSocialUrl(String(raw.url ?? ''), platform);
    if (!url || !/^https?:\/\//i.test(url)) continue;
    result.push({
      id: String(raw.id ?? `social-${result.length + 1}`).slice(0, 64),
      platform,
      label: String(raw.label ?? platform).trim().slice(0, 40) || platform,
      url: url.slice(0, 300),
    });
  }
  return result;
}

function sanitizeCoupons(coupons: unknown): PromoCoupon[] {
  if (!Array.isArray(coupons)) return DEFAULT_STORE_CONFIG.coupons;
  const result: PromoCoupon[] = [];
  for (const item of coupons.slice(0, 15)) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Partial<PromoCoupon>;
    const code = String(raw.code ?? '').trim().toUpperCase().slice(0, 24);
    if (!code) continue;
    result.push({
      code,
      discountPercent: Math.min(
        Math.max(1, Math.round(Number(raw.discountPercent) || 10)),
        90
      ),
      active: Boolean(raw.active ?? true),
    });
  }
  return result;
}

function sanitizeStockBySize(
  rawStock: unknown,
  sizes: BabySize[]
): Partial<Record<BabySize, number>> {
  const result: Partial<Record<BabySize, number>> = {};
  if (rawStock && typeof rawStock === 'object') {
    const map = rawStock as Record<string, unknown>;
    for (const s of ALL_BABY_SIZES) {
      if (typeof map[s] === 'number' && Number.isFinite(map[s])) {
        result[s] = Math.min(999, Math.max(0, Math.round(map[s] as number)));
      }
    }
  }
  if (Object.keys(result).length === 0) {
    for (const s of sizes) {
      result[s] = 6;
    }
  }
  return result;
}

function sanitizeProductPayload(product: Product, sortOrder: number) {
  const cleanSizes = product.sizes.filter((s): s is BabySize =>
    ALL_BABY_SIZES.includes(s)
  );
  const finalSizes: BabySize[] =
    cleanSizes.length > 0 ? cleanSizes.slice(0, 7) : ['0-3M', '3-6M'];
  const safeId =
    product.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128) || 'prenda';
  const safeDesc = product.description.trim();
  const safePrice = Math.min(Math.max(0.5, Number(product.price) || 10), 10000);
  const safeCompare =
    typeof product.compareAtPrice === 'number' &&
    product.compareAtPrice > safePrice
      ? Math.min(10000, Math.round(product.compareAtPrice * 100) / 100)
      : 0;
  const safeCost =
    typeof product.costPrice === 'number' && product.costPrice >= 0
      ? Math.min(10000, Math.round(product.costPrice * 100) / 100)
      : 0;
  const garmentColor = normalizeHexColor(product.garmentColor, '#DFBC87');

  return {
    id: safeId,
    name: product.name.trim().slice(0, 120) || 'Prenda Babysolecito',
    collectionId: VALID_COLLECTIONS.has(product.collectionId)
      ? product.collectionId
      : 'rayito-de-sol',
    gender: VALID_GENDERS.has(product.gender) ? product.gender : 'unisex',
    price: safePrice,
    compareAtPrice: safeCompare,
    costPrice: safeCost,
    description: (
      safeDesc.length >= 8
        ? safeDesc
        : `${safeDesc} Algodón suave para bebé.`.trim()
    ).slice(0, 600),
    imageUrl: String(product.imageUrl ?? '').slice(0, 450000),
    sizes: finalSizes,
    stockBySize: sanitizeStockBySize(product.stockBySize, finalSizes),
    fabricDetail:
      product.fabricDetail.trim().slice(0, 120) || '100% Algodón Suave Orgánico',
    garmentType: VALID_GARMENT_TYPES.has(product.garmentType)
      ? product.garmentType
      : 'enterito',
    garmentColor,
    colorName: inferColorName(garmentColor, product.colorName).slice(0, 40),
    garmentPattern: VALID_PATTERNS.has(product.garmentPattern)
      ? product.garmentPattern
      : 'liso',
    active: product.active !== false,
    soldOut: Boolean(product.soldOut),
    featured: Boolean(product.featured),
    sortOrder: Math.min(Math.max(0, Math.round(sortOrder)), 10000),
    updatedAt: serverTimestamp(),
  };
}

function sanitizeStorePublicPayload(config: StoreConfig) {
  const cleanPhone = config.whatsappNumber.replace(/[^0-9+\-\s]/g, '').trim();
  return {
    storeName: config.storeName.trim().slice(0, 80) || 'Babysolecito',
    heroHeadline:
      config.heroHeadline.trim().slice(0, 240) ||
      DEFAULT_STORE_CONFIG.heroHeadline,
    heroSubheadline: config.heroSubheadline.trim().slice(0, 400),
    editorialQuote: config.editorialQuote.trim().slice(0, 400),
    whatsappNumber: (cleanPhone.length >= 7 ? cleanPhone : '0993167765').slice(
      0,
      24
    ),
    welcomeDiscountPercent: Math.min(
      Math.max(0, Math.round(Number(config.welcomeDiscountPercent) || 0)),
      90
    ),
    promoBanner: (config.promoBanner ?? '').trim().slice(0, 200),
    logoUrl: String(
      config.logoUrl || DEFAULT_STORE_CONFIG.logoUrl
    ).slice(0, 300000),
    heroImageUrl: String(
      config.heroImageUrl || DEFAULT_STORE_CONFIG.heroImageUrl
    ).slice(0, 450000),
    shippingCost: Math.min(
      Math.max(0, Math.round((Number(config.shippingCost) || 0) * 100) / 100),
      500
    ),
    businessRuc: (config.businessRuc ?? DEFAULT_STORE_CONFIG.businessRuc)
      .trim()
      .slice(0, 32),
    businessAddress: (
      config.businessAddress ?? DEFAULT_STORE_CONFIG.businessAddress
    )
      .trim()
      .slice(0, 200),
    bankDetails: (config.bankDetails ?? DEFAULT_STORE_CONFIG.bankDetails)
      .trim()
      .slice(0, 400),
    shippingPolicy: (
      config.shippingPolicy ?? DEFAULT_STORE_CONFIG.shippingPolicy
    )
      .trim()
      .slice(0, 400),
    coupons: sanitizeCoupons(config.coupons),
    socialLinks: sanitizeSocialLinks(config.socialLinks),
    monthlyGoal: Math.min(
      Math.max(0, Math.round((Number(config.monthlyGoal) || 2500) * 100) / 100),
      1000000
    ),
    updatedAt: serverTimestamp(),
  };
}

export function subscribePublicStore(handlers: {
  onConfig: (publicConfig: Omit<StoreConfig, 'adminPin'>) => void;
  onProducts: (products: Product[]) => void;
}): Unsubscribe {
  const configRef = doc(db, 'store', 'public');
  const unsubConfig = onSnapshot(
    configRef,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const rawHeadline = String(
        data.heroHeadline ?? DEFAULT_STORE_CONFIG.heroHeadline
      );
      const rawSub = String(
        data.heroSubheadline ?? DEFAULT_STORE_CONFIG.heroSubheadline
      );
      const heroHeadline =
        rawHeadline === 'Como un rayito de sol sobre su piel recién llegada.'
          ? DEFAULT_STORE_CONFIG.heroHeadline
          : rawHeadline;
      const heroSubheadline =
        rawSub ===
        'Prendas suaves e hipoalergénicas confeccionadas con delicadeza para guardar la ternura de sus primeros meses.'
          ? DEFAULT_STORE_CONFIG.heroSubheadline
          : rawSub;

      handlers.onConfig({
        storeName: String(data.storeName ?? 'Babysolecito'),
        heroHeadline,
        heroSubheadline,
        editorialQuote: String(
          data.editorialQuote ?? DEFAULT_STORE_CONFIG.editorialQuote
        ),
        whatsappNumber: String(data.whatsappNumber ?? '0993167765'),
        welcomeDiscountPercent:
          typeof data.welcomeDiscountPercent === 'number'
            ? data.welcomeDiscountPercent
            : 0,
        promoBanner: String(data.promoBanner ?? ''),
        logoUrl:
          !data.logoUrl ||
          data.logoUrl === '/assets/babysolecito-logo.jpg' ||
          data.logoUrl === '/assets/babysolecito-sun-logo.jpg'
            ? DEFAULT_STORE_CONFIG.logoUrl
            : String(data.logoUrl),
        heroImageUrl: String(
          data.heroImageUrl || DEFAULT_STORE_CONFIG.heroImageUrl
        ),
        shippingCost:
          typeof data.shippingCost === 'number'
            ? data.shippingCost
            : DEFAULT_STORE_CONFIG.shippingCost,
        businessRuc: String(
          data.businessRuc || DEFAULT_STORE_CONFIG.businessRuc
        ),
        businessAddress: String(
          data.businessAddress || DEFAULT_STORE_CONFIG.businessAddress
        ),
        bankDetails: String(
          data.bankDetails || DEFAULT_STORE_CONFIG.bankDetails
        ),
        shippingPolicy: String(
          data.shippingPolicy || DEFAULT_STORE_CONFIG.shippingPolicy
        ),
        coupons: sanitizeCoupons(data.coupons),
        socialLinks: sanitizeSocialLinks(data.socialLinks),
        monthlyGoal:
          typeof data.monthlyGoal === 'number' && data.monthlyGoal >= 0
            ? data.monthlyGoal
            : DEFAULT_STORE_CONFIG.monthlyGoal,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'store/public');
    }
  );

  const productsQuery = query(
    collection(db, 'products'),
    where('sortOrder', '>=', 0),
    orderBy('sortOrder', 'asc'),
    limit(100)
  );
  const unsubProducts = onSnapshot(
    productsQuery,
    (snap) => {
      if (snap.empty) return;
      const items: Product[] = snap.docs.map((d) => {
        const data = d.data();
        const garmentColor = normalizeHexColor(data.garmentColor, '#DFBC87');
        const sizes = Array.isArray(data.sizes)
          ? data.sizes.filter((s): s is BabySize => ALL_BABY_SIZES.includes(s))
          : (['0-3M', '3-6M'] as BabySize[]);
        const price = Number(data.price) > 0 ? Number(data.price) : 10;
        const compareAtRaw = Number(data.compareAtPrice ?? 0);
        const costRaw = Number(data.costPrice ?? 0);
        return {
          id: String(data.id ?? d.id),
          name: String(data.name ?? ''),
          collectionId: VALID_COLLECTIONS.has(data.collectionId)
            ? (data.collectionId as CollectionId)
            : 'rayito-de-sol',
          gender: VALID_GENDERS.has(data.gender)
            ? (data.gender as BabyGender)
            : 'unisex',
          price,
          compareAtPrice: compareAtRaw > price ? compareAtRaw : undefined,
          costPrice: costRaw > 0 ? costRaw : undefined,
          description: String(data.description ?? ''),
          imageUrl: String(data.imageUrl ?? ''),
          sizes: sizes.length > 0 ? sizes : ['0-3M', '3-6M'],
          stockBySize:
            data.stockBySize && typeof data.stockBySize === 'object'
              ? sanitizeStockBySize(data.stockBySize, sizes)
              : undefined,
          fabricDetail: String(
            data.fabricDetail ?? '100% Algodón Suave Orgánico'
          ),
          garmentType: VALID_GARMENT_TYPES.has(data.garmentType)
            ? (data.garmentType as GarmentType3D)
            : 'enterito',
          garmentColor,
          colorName: inferColorName(garmentColor, data.colorName),
          garmentPattern: VALID_PATTERNS.has(data.garmentPattern)
            ? (data.garmentPattern as GarmentPattern3D)
            : 'liso',
          active: typeof data.active === 'boolean' ? data.active : true,
          soldOut: Boolean(data.soldOut),
          featured: Boolean(data.featured),
        };
      });
      handlers.onProducts(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'products');
    }
  );

  return () => {
    unsubConfig();
    unsubProducts();
  };
}

export async function fetchAdminCloudState(): Promise<{
  hasPublicStore: boolean;
  hasProducts: boolean;
  adminPin?: string;
}> {
  try {
    const [publicSnap, productsSnap, securitySnap] = await Promise.all([
      getDoc(doc(db, 'store', 'public')),
      getDocs(
        query(collection(db, 'products'), where('sortOrder', '>=', 0), limit(1))
      ),
      getDoc(doc(db, 'adminSettings', 'security')),
    ]);
    return {
      hasPublicStore: publicSnap.exists(),
      hasProducts: !productsSnap.empty,
      adminPin: securitySnap.exists()
        ? String(securitySnap.data().adminPin ?? '2026')
        : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'adminSettings/security');
  }
}

export async function publishStoreConfigToCloud(
  config: StoreConfig
): Promise<void> {
  const publicPayload = sanitizeStorePublicPayload(config);
  const cleanPin = /^\d{4,12}$/.test(config.adminPin.trim())
    ? config.adminPin.trim()
    : '2026';

  try {
    await Promise.all([
      setDoc(doc(db, 'store', 'public'), publicPayload),
      setDoc(doc(db, 'adminSettings', 'security'), {
        adminPin: cleanPin,
        seeded: true,
        updatedAt: serverTimestamp(),
      }),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'store/public');
  }
}

export async function saveProductToCloud(
  product: Product,
  sortOrder: number
): Promise<void> {
  const payload = sanitizeProductPayload(product, sortOrder);
  const path = `products/${payload.id}`;
  try {
    await setDoc(doc(db, 'products', payload.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProductFromCloud(productId: string): Promise<void> {
  const safeId = productId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `products/${safeId}`;
  try {
    await deleteDoc(doc(db, 'products', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function publishFullCatalogToCloud(
  config: StoreConfig,
  products: Product[]
): Promise<void> {
  await publishStoreConfigToCloud(config);

  try {
    const chunkSize = 200;
    for (let i = 0; i < products.length; i += chunkSize) {
      const batch = writeBatch(db);
      const slice = products.slice(i, i + chunkSize);
      slice.forEach((p, idx) => {
        const payload = sanitizeProductPayload(p, i + idx);
        batch.set(doc(db, 'products', payload.id), payload);
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function createOrderInCloud(order: OrderInvoice): Promise<void> {
  const safeId = order.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80);
  const path = `orders/${safeId}`;
  // Strip base64 data URLs on product thumbnails to obey Firestore 300-char item imageUrl rule
  const safeItems = order.items.slice(0, 50).map((item) => ({
    productId: item.productId.slice(0, 128),
    name: item.name.slice(0, 120),
    size: item.size,
    colorName: item.colorName.slice(0, 40),
    quantity: Math.min(99, Math.max(1, Math.round(item.quantity))),
    unitPrice: Math.max(0, Math.round(item.unitPrice * 100) / 100),
    lineTotal: Math.max(0, Math.round(item.lineTotal * 100) / 100),
    imageUrl: item.imageUrl.startsWith('data:')
      ? ''
      : item.imageUrl.slice(0, 290),
  }));

  const payload = {
    id: safeId,
    orderNumber: order.orderNumber.slice(0, 40),
    status: 'Pendiente' as const,
    billingType: order.billingType,
    customerName: order.customerName.trim().slice(0, 120),
    taxId: order.taxId.trim().slice(0, 32),
    email: order.email.trim().slice(0, 120),
    phone: order.phone.trim().slice(0, 30),
    city: order.city.trim().slice(0, 60),
    address: order.address.trim().slice(0, 240),
    reference: order.reference.trim().slice(0, 200),
    giftNote: order.giftNote.trim().slice(0, 300),
    paymentMethod: order.paymentMethod,
    transferReceiptUrl: String(order.transferReceiptUrl ?? '').slice(0, 340000),
    trafficSource:
      order.trafficSource && VALID_TRAFFIC_SOURCES.has(order.trafficSource)
        ? order.trafficSource
        : ('Directo' as TrafficSource),
    couponCode: order.couponCode.trim().slice(0, 24),
    subtotal: Math.max(0, Math.round(order.subtotal * 100) / 100),
    discountAmount: Math.max(0, Math.round(order.discountAmount * 100) / 100),
    shippingCost: Math.max(0, Math.round(order.shippingCost * 100) / 100),
    total: Math.max(0, Math.round(order.total * 100) / 100),
    items: safeItems,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'orders', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function timestampToIso(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value) {
    try {
      return (value as Timestamp).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  return typeof value === 'string' && value ? value : new Date().toISOString();
}

export async function fetchAdminOrders(): Promise<OrderInvoice[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        orderNumber: String(data.orderNumber ?? d.id),
        status: VALID_ORDER_STATUSES.has(data.status)
          ? (data.status as OrderStatus)
          : 'Pendiente',
        billingType:
          data.billingType === 'datos-factura'
            ? 'datos-factura'
            : 'consumidor-final',
        customerName: String(data.customerName ?? ''),
        taxId: String(data.taxId ?? '9999999999999'),
        email: String(data.email ?? ''),
        phone: String(data.phone ?? ''),
        city: String(data.city ?? ''),
        address: String(data.address ?? ''),
        reference: String(data.reference ?? ''),
        giftNote: String(data.giftNote ?? ''),
        paymentMethod:
          data.paymentMethod === 'tarjeta' ||
          data.paymentMethod === 'contraentrega'
            ? data.paymentMethod
            : 'transferencia',
        transferReceiptUrl: String(data.transferReceiptUrl ?? ''),
        trafficSource: VALID_TRAFFIC_SOURCES.has(data.trafficSource)
          ? (data.trafficSource as TrafficSource)
          : 'Directo',
        couponCode: String(data.couponCode ?? ''),
        subtotal: Number(data.subtotal ?? 0),
        discountAmount: Number(data.discountAmount ?? 0),
        shippingCost: Number(data.shippingCost ?? 0),
        total: Number(data.total ?? 0),
        items: Array.isArray(data.items) ? data.items : [],
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export function subscribeAdminOrders(
  onOrders: (orders: OrderInvoice[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'orders'),
    orderBy('createdAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const mapped: OrderInvoice[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          orderNumber: String(data.orderNumber ?? d.id),
          status: VALID_ORDER_STATUSES.has(data.status)
            ? (data.status as OrderStatus)
            : 'Pendiente',
          billingType:
            data.billingType === 'datos-factura'
              ? 'datos-factura'
              : 'consumidor-final',
          customerName: String(data.customerName ?? ''),
          taxId: String(data.taxId ?? '9999999999999'),
          email: String(data.email ?? ''),
          phone: String(data.phone ?? ''),
          city: String(data.city ?? ''),
          address: String(data.address ?? ''),
          reference: String(data.reference ?? ''),
          giftNote: String(data.giftNote ?? ''),
          paymentMethod:
            data.paymentMethod === 'tarjeta' ||
            data.paymentMethod === 'contraentrega'
              ? data.paymentMethod
              : 'transferencia',
          transferReceiptUrl: String(data.transferReceiptUrl ?? ''),
          trafficSource: VALID_TRAFFIC_SOURCES.has(data.trafficSource)
            ? (data.trafficSource as TrafficSource)
            : 'Directo',
          couponCode: String(data.couponCode ?? ''),
          subtotal: Number(data.subtotal ?? 0),
          discountAmount: Number(data.discountAmount ?? 0),
          shippingCost: Number(data.shippingCost ?? 0),
          total: Number(data.total ?? 0),
          items: Array.isArray(data.items) ? data.items : [],
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      });
      onOrders(mapped);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  );
}

export async function syncProductsBatchToCloud(
  products: Product[]
): Promise<void> {
  try {
    const chunkSize = 200;
    for (let i = 0; i < products.length; i += chunkSize) {
      const batch = writeBatch(db);
      const slice = products.slice(i, i + chunkSize);
      slice.forEach((p, idx) => {
        const payload = sanitizeProductPayload(p, i + idx);
        batch.set(doc(db, 'products', payload.id), payload);
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function updateOrderStatusInCloud(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  const safeId = orderId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80);
  const path = `orders/${safeId}`;
  try {
    await updateDoc(doc(db, 'orders', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOrderInCloud(order: OrderInvoice): Promise<void> {
  const safeId = order.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80);
  const path = `orders/${safeId}`;
  const safeItems = order.items.slice(0, 30).map((item) => ({
    productId: item.productId.slice(0, 128),
    name: item.name.slice(0, 120),
    size: item.size,
    colorName: item.colorName.slice(0, 40),
    quantity: Math.min(99, Math.max(1, Math.round(item.quantity))),
    unitPrice: Math.max(0.01, Math.round(item.unitPrice * 100) / 100),
    lineTotal: Math.max(0.01, Math.round(item.lineTotal * 100) / 100),
    imageUrl: item.imageUrl.startsWith('data:')
      ? ''
      : item.imageUrl.slice(0, 290),
  }));

  try {
    await updateDoc(doc(db, 'orders', safeId), {
      status: order.status,
      billingType: order.billingType,
      customerName: order.customerName.trim().slice(0, 120) || 'Consumidor Final',
      taxId:
        order.billingType === 'consumidor-final'
          ? '9999999999999'
          : order.taxId.trim().slice(0, 32) || '9999999999999',
      email: order.email.trim().slice(0, 120),
      phone: order.phone.trim().slice(0, 30),
      city: order.city.trim().slice(0, 60) || 'Guayaquil',
      address: order.address.trim().slice(0, 240) || 'Dirección',
      reference: order.reference.trim().slice(0, 200),
      giftNote: order.giftNote.trim().slice(0, 300),
      paymentMethod: order.paymentMethod,
      transferReceiptUrl: String(order.transferReceiptUrl ?? '').slice(0, 340000),
      couponCode: order.couponCode.trim().slice(0, 24),
      subtotal: Math.max(0.01, Math.round(order.subtotal * 100) / 100),
      discountAmount: Math.max(0, Math.round(order.discountAmount * 100) / 100),
      shippingCost: Math.max(0, Math.round(order.shippingCost * 100) / 100),
      total: Math.max(0, Math.round(order.total * 100) / 100),
      items: safeItems,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderFromCloud(orderId: string): Promise<void> {
  const safeId = orderId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80);
  const path = `orders/${safeId}`;
  try {
    await deleteDoc(doc(db, 'orders', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
