export type BabySize =
  | '0-3M'
  | '3-6M'
  | '6-9M'
  | '9-12M'
  | '6-12M'
  | '12-18M'
  | '18-24M';

export const ALL_BABY_SIZES: BabySize[] = [
  '0-3M',
  '3-6M',
  '6-9M',
  '9-12M',
  '6-12M',
  '12-18M',
  '18-24M',
];

export const PDP_SIZE_GRID: BabySize[] = [
  '0-3M',
  '3-6M',
  '6-9M',
  '9-12M',
  '6-12M',
  '12-18M',
  '18-24M',
];

export type GarmentType3D =
  | 'enterito'
  | 'vestido'
  | 'conjunto'
  | 'abrigo'
  | 'pijama';

export const ALL_GARMENT_TYPES: { id: GarmentType3D; label: string }[] = [
  { id: 'enterito', label: 'Enterito (mameluco)' },
  { id: 'vestido', label: 'Vestido con vuelo y lazo' },
  { id: 'conjunto', label: 'Conjunto (camiseta + bombacho)' },
  { id: 'abrigo', label: 'Abrigo / Cárdigan tejido' },
  { id: 'pijama', label: 'Pijama con piecitos' },
];

export type GarmentPattern3D = 'liso' | 'rayas' | 'lunares' | 'flores';

export const ALL_GARMENT_PATTERNS: { id: GarmentPattern3D; label: string }[] = [
  { id: 'liso', label: 'Liso (tejido suave)' },
  { id: 'rayas', label: 'Rayas delicadas' },
  { id: 'lunares', label: 'Lunares tiernos' },
  { id: 'flores', label: 'Flores / Motivos botánicos' },
];

export type BabyGender = 'nina' | 'nino' | 'unisex';

export const ALL_BABY_GENDERS: { id: BabyGender; label: string }[] = [
  { id: 'nina', label: 'Niña' },
  { id: 'nino', label: 'Niño' },
  { id: 'unisex', label: 'Unisex' },
];

export type CollectionId =
  | 'rayito-de-sol'
  | 'algodon-puro'
  | 'dulce-arruyo'
  | 'bosque-tierno';

export interface CollectionTheme {
  id: CollectionId;
  name: string;
  tagline: string;
  fabricNote: string;
  bgHex: string;
  surfaceHex: string;
  accentHex: string;
  accentDeepHex: string;
  softTintHex: string;
  romperHex: string;
  cloudTintHex: string;
  cuffHex: string;
}

export interface Product {
  id: string;
  name: string;
  collectionId: CollectionId;
  gender: BabyGender;
  price: number;
  compareAtPrice?: number;
  costPrice?: number;
  description: string;
  imageUrl: string;
  sizes: BabySize[];
  stockBySize?: Partial<Record<BabySize, number>>;
  fabricDetail: string;
  garmentType: GarmentType3D;
  garmentColor: string;
  colorName?: string;
  garmentPattern: GarmentPattern3D;
  active?: boolean;
  soldOut?: boolean;
  featured?: boolean;
}

export interface CartItem {
  productId: string;
  size: BabySize;
  quantity: number;
  colorName?: string;
  colorHex?: string;
}

export type SocialPlatform = 'instagram' | 'tiktok' | 'facebook' | 'youtube' | 'web';

export const ALL_SOCIAL_PLATFORMS: {
  id: SocialPlatform;
  label: string;
  placeholder: string;
}[] = [
  {
    id: 'instagram',
    label: 'Instagram',
    placeholder: 'https://instagram.com/tu_tienda o @tu_tienda',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    placeholder: 'https://tiktok.com/@tu_tienda o @tu_tienda',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    placeholder: 'https://facebook.com/tu_tienda',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    placeholder: 'https://youtube.com/@tu_tienda',
  },
  { id: 'web', label: 'Sitio / Enlace', placeholder: 'https://tuweb.com' },
];

export interface SocialLink {
  id: string;
  platform: SocialPlatform;
  label: string;
  url: string;
}

export interface PromoCoupon {
  code: string;
  discountPercent: number;
  active: boolean;
}

export interface StoreConfig {
  storeName: string;
  heroHeadline: string;
  heroSubheadline: string;
  editorialQuote: string;
  whatsappNumber: string;
  welcomeDiscountPercent: number;
  promoBanner?: string;
  logoUrl: string;
  heroImageUrl: string;
  shippingCost: number;
  businessRuc: string;
  businessAddress: string;
  bankDetails: string;
  shippingPolicy: string;
  coupons: PromoCoupon[];
  socialLinks: SocialLink[];
  adminPin: string;
  monthlyGoal?: number;
}

export type OrderStatus =
  | 'Pendiente'
  | 'Pagado'
  | 'Enviado'
  | 'Entregado'
  | 'Cancelado';

export type BillingType = 'consumidor-final' | 'datos-factura';
export type PaymentMethod = 'transferencia' | 'tarjeta' | 'contraentrega';
export type TrafficSource = 'TikTok' | 'Instagram' | 'WhatsApp' | 'Directo';

export interface OrderLineItem {
  productId: string;
  name: string;
  size: BabySize;
  colorName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  imageUrl: string;
}

export interface OrderInvoice {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  billingType: BillingType;
  customerName: string;
  taxId: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  reference: string;
  giftNote: string;
  paymentMethod: PaymentMethod;
  transferReceiptUrl?: string;
  trafficSource?: TrafficSource;
  couponCode: string;
  subtotal: number;
  discountAmount: number;
  shippingCost: number;
  total: number;
  items: OrderLineItem[];
  createdAt: string;
  updatedAt: string;
}

export interface StoreSnapshot {
  config: StoreConfig;
  products: Product[];
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export type HeaderCategoryTab =
  | 'todo'
  | 'recien-nacido'
  | 'bodies'
  | 'conjuntos';

export type CatalogSortOption =
  | 'recent'
  | 'price-asc'
  | 'price-desc'
  | 'discount-desc';
