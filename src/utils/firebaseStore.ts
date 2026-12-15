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
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type {
  BabyGender,
  BabySize,
  CollectionId,
  GarmentPattern3D,
  GarmentType3D,
  Product,
  SocialLink,
  SocialPlatform,
  StoreConfig,
} from '../types';
import { ALL_BABY_SIZES } from '../types';
import { normalizeHexColor, normalizeSocialUrl } from './commerce';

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

function sanitizeProductPayload(product: Product, sortOrder: number) {
  const cleanSizes = product.sizes.filter((s): s is BabySize =>
    ALL_BABY_SIZES.includes(s)
  );
  const safeId = product.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128) || 'prenda';
  const safeDesc = product.description.trim();
  return {
    id: safeId,
    name: product.name.trim().slice(0, 120) || 'Prenda Babysolecito',
    collectionId: VALID_COLLECTIONS.has(product.collectionId)
      ? product.collectionId
      : 'rayito-de-sol',
    gender: VALID_GENDERS.has(product.gender) ? product.gender : 'unisex',
    price: Math.min(Math.max(0.5, Number(product.price) || 10), 10000),
    description:
      (safeDesc.length >= 8 ? safeDesc : `${safeDesc} Algodón suave para bebé.`.trim()).slice(
        0,
        600
      ),
    imageUrl: String(product.imageUrl ?? '').slice(0, 450000),
    sizes: cleanSizes.length > 0 ? cleanSizes.slice(0, 5) : ['0-3M', '3-6M'],
    fabricDetail:
      product.fabricDetail.trim().slice(0, 120) || '100% Algodón Suave Orgánico',
    garmentType: VALID_GARMENT_TYPES.has(product.garmentType)
      ? product.garmentType
      : 'enterito',
    garmentColor: normalizeHexColor(product.garmentColor, '#DFBC87'),
    garmentPattern: VALID_PATTERNS.has(product.garmentPattern)
      ? product.garmentPattern
      : 'liso',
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
      'Como un rayito de sol sobre su piel recién llegada.',
    heroSubheadline: config.heroSubheadline.trim().slice(0, 400),
    editorialQuote: config.editorialQuote.trim().slice(0, 400),
    whatsappNumber: (cleanPhone.length >= 7 ? cleanPhone : '0993167765').slice(0, 24),
    welcomeDiscountPercent: Math.min(
      Math.max(0, Math.round(Number(config.welcomeDiscountPercent) || 0)),
      90
    ),
    promoBanner: (config.promoBanner ?? '').trim().slice(0, 200),
    socialLinks: sanitizeSocialLinks(config.socialLinks),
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
      handlers.onConfig({
        storeName: String(data.storeName ?? 'Babysolecito'),
        heroHeadline: String(
          data.heroHeadline ?? 'Como un rayito de sol sobre su piel recién llegada.'
        ),
        heroSubheadline: String(data.heroSubheadline ?? ''),
        editorialQuote: String(data.editorialQuote ?? ''),
        whatsappNumber: String(data.whatsappNumber ?? '0993167765'),
        welcomeDiscountPercent:
          typeof data.welcomeDiscountPercent === 'number'
            ? data.welcomeDiscountPercent
            : 0,
        promoBanner: String(data.promoBanner ?? ''),
        socialLinks: sanitizeSocialLinks(data.socialLinks),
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
        return {
          id: String(data.id ?? d.id),
          name: String(data.name ?? ''),
          collectionId: VALID_COLLECTIONS.has(data.collectionId)
            ? (data.collectionId as CollectionId)
            : 'rayito-de-sol',
          gender: VALID_GENDERS.has(data.gender)
            ? (data.gender as BabyGender)
            : 'unisex',
          price: Number(data.price) > 0 ? Number(data.price) : 10,
          description: String(data.description ?? ''),
          imageUrl: String(data.imageUrl ?? ''),
          sizes: Array.isArray(data.sizes)
            ? data.sizes.filter((s): s is BabySize => ALL_BABY_SIZES.includes(s))
            : ['0-3M', '3-6M'],
          fabricDetail: String(data.fabricDetail ?? '100% Algodón Suave Orgánico'),
          garmentType: VALID_GARMENT_TYPES.has(data.garmentType)
            ? (data.garmentType as GarmentType3D)
            : 'enterito',
          garmentColor: normalizeHexColor(data.garmentColor, '#DFBC87'),
          garmentPattern: VALID_PATTERNS.has(data.garmentPattern)
            ? (data.garmentPattern as GarmentPattern3D)
            : 'liso',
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
      getDocs(query(collection(db, 'products'), where('sortOrder', '>=', 0), limit(1))),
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

export async function publishStoreConfigToCloud(config: StoreConfig): Promise<void> {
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
