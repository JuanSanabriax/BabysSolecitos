export type BabySize = '0-3M' | '3-6M' | '6-12M' | '12-18M' | '18-24M';

export const ALL_BABY_SIZES: BabySize[] = [
  '0-3M',
  '3-6M',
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
  description: string;
  imageUrl: string;
  sizes: BabySize[];
  fabricDetail: string;
  garmentType: GarmentType3D;
  garmentColor: string;
  garmentPattern: GarmentPattern3D;
}

export interface CartItem {
  productId: string;
  size: BabySize;
  quantity: number;
}

export type SocialPlatform = 'instagram' | 'tiktok' | 'facebook' | 'youtube' | 'web';

export const ALL_SOCIAL_PLATFORMS: { id: SocialPlatform; label: string; placeholder: string }[] = [
  { id: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/tu_tienda o @tu_tienda' },
  { id: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@tu_tienda o @tu_tienda' },
  { id: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/tu_tienda' },
  { id: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@tu_tienda' },
  { id: 'web', label: 'Sitio / Enlace', placeholder: 'https://tuweb.com' },
];

export interface SocialLink {
  id: string;
  platform: SocialPlatform;
  label: string;
  url: string;
}

export interface StoreConfig {
  storeName: string;
  heroHeadline: string;
  heroSubheadline: string;
  editorialQuote: string;
  whatsappNumber: string;
  welcomeDiscountPercent: number;
  promoBanner?: string;
  socialLinks: SocialLink[];
  adminPin: string;
}

export interface CloudConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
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
