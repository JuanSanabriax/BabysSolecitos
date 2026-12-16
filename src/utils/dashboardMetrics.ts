import type {
  OrderInvoice,
  Product,
  TrafficSource,
} from '../types';
import { getSizeStock, inferColorName, isProductSoldOut } from './commerce';

export type CeoInventoryCategory =
  | 'Todas'
  | 'Recién Nacido'
  | 'Bodies'
  | 'Conjuntos'
  | 'Pijamas'
  | 'Agotadas'
  | 'Stock Bajo';

export const CEO_INVENTORY_CATEGORIES: CeoInventoryCategory[] = [
  'Todas',
  'Recién Nacido',
  'Bodies',
  'Conjuntos',
  'Pijamas',
  'Agotadas',
  'Stock Bajo',
];

export interface DashboardKpis {
  totalRevenue: number;
  totalOrders: number;
  validOrdersCount: number;
  activeProductsCount: number;
  pausedProductsCount: number;
  pendingOrdersCount: number;
  avgTicket: number;
  conversionRate: number;
  monthlyGoal: number;
  goalProgressPercent: number;
  lowStockProducts: Product[];
}

export interface DailySalesPoint {
  dayLabel: string;
  isoDate: string;
  revenue: number;
  orders: number;
}

export interface TopProductMetric {
  productId: string;
  name: string;
  imageUrl: string;
  price: number;
  unitsSold: number;
  revenue: number;
  active: boolean;
}

export interface TrafficSourceStat {
  source: TrafficSource;
  count: number;
  revenue: number;
  sharePercent: number;
  colorHex: string;
}

export interface CityOrderStat {
  city: 'Guayaquil' | 'Quito' | 'Cuenca' | 'Otras';
  count: number;
  revenue: number;
  sharePercent: number;
}

export interface ActivityFeedItem {
  id: string;
  kind: 'order' | 'stock';
  title: string;
  subtitle: string;
  timestamp: string;
  badge: string;
  tone: 'neutral' | 'success' | 'warning';
}

export function detectTrafficSource(search = '', referrer = ''): TrafficSource {
  const combined = `${search} ${referrer}`.toLowerCase();
  if (/tiktok|ttclid/.test(combined)) return 'TikTok';
  if (/instagram|ig_source|fbclid|l\.instagram/.test(combined)) return 'Instagram';
  if (/whatsapp|wa\.me|utm_source=wa/.test(combined)) return 'WhatsApp';
  return 'Directo';
}

export function getProductTotalStock(product: Product): number {
  if (product.soldOut) return 0;
  return product.sizes.reduce((sum, s) => sum + getSizeStock(product, s), 0);
}

export function getProductStockCapacity(product: Product): number {
  return Math.max(1, product.sizes.length * 10);
}

export function isProductLowStock(
  product: Product,
  sizeThreshold = 5,
  totalThreshold = 5
): boolean {
  if (isProductSoldOut(product)) return true;
  if (product.sizes.length === 0) return true;
  const hasLowSize = product.sizes.some((s) => getSizeStock(product, s) < sizeThreshold);
  return hasLowSize || getProductTotalStock(product) < totalThreshold;
}

export function restockProductSizes(product: Product, targetPerSize = 8): Product {
  const nextStock: Product['stockBySize'] = { ...(product.stockBySize ?? {}) };
  for (const size of product.sizes) {
    const current = getSizeStock(product, size);
    nextStock[size] = Math.max(current, targetPerSize);
  }
  return {
    ...product,
    soldOut: false,
    stockBySize: nextStock,
  };
}

export function computeDashboardMetrics(
  products: Product[],
  orders: OrderInvoice[],
  monthlyGoalRaw = 2500,
  sessionVisits = 0
): DashboardKpis {
  const validOrders = orders.filter((o) => o.status !== 'Cancelado');
  const totalRevenue =
    Math.round(
      validOrders.reduce((sum, o) => sum + Number(o.total || 0), 0) * 100
    ) / 100;
  const validOrdersCount = validOrders.length;
  const totalOrders = orders.length;
  const activeProductsCount = products.filter((p) => p.active !== false).length;
  const pausedProductsCount = products.length - activeProductsCount;
  const pendingOrdersCount = orders.filter((o) => o.status === 'Pendiente').length;
  const avgTicket =
    validOrdersCount > 0
      ? Math.round((totalRevenue / validOrdersCount) * 100) / 100
      : 0;

  const monthlyGoal = Math.max(100, Number(monthlyGoalRaw) || 2500);
  const goalProgressPercent = Math.min(
    100,
    Math.round((totalRevenue / monthlyGoal) * 100)
  );

  const effectiveVisits = Math.max(sessionVisits, validOrdersCount);
  const conversionRate =
    effectiveVisits > 0 && validOrdersCount > 0
      ? Math.min(
          100,
          Math.round((validOrdersCount / effectiveVisits) * 1000) / 10
        )
      : 0;

  const lowStockProducts = products
    .filter((p) => isProductLowStock(p))
    .sort((a, b) => getProductTotalStock(a) - getProductTotalStock(b));

  return {
    totalRevenue,
    totalOrders,
    validOrdersCount,
    activeProductsCount,
    pausedProductsCount,
    pendingOrdersCount,
    avgTicket,
    conversionRate,
    monthlyGoal,
    goalProgressPercent,
    lowStockProducts,
  };
}

const SPANISH_WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function computeWeeklySalesSeries(
  orders: OrderInvoice[],
  now = new Date()
): DailySalesPoint[] {
  const validOrders = orders.filter((o) => o.status !== 'Cancelado');
  const byDate = new Map<string, { revenue: number; orders: number }>();

  for (const order of validOrders) {
    const dt = new Date(order.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = dt.toISOString().slice(0, 10);
    const prev = byDate.get(key) ?? { revenue: 0, orders: 0 };
    byDate.set(key, {
      revenue: Math.round((prev.revenue + Number(order.total || 0)) * 100) / 100,
      orders: prev.orders + 1,
    });
  }

  const points: DailySalesPoint[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const day = new Date(now);
    day.setUTCHours(12, 0, 0, 0);
    day.setUTCDate(day.getUTCDate() - offset);
    const isoDate = day.toISOString().slice(0, 10);
    const bucket = byDate.get(isoDate) ?? { revenue: 0, orders: 0 };
    points.push({
      dayLabel: SPANISH_WEEKDAYS[day.getUTCDay()],
      isoDate,
      revenue: bucket.revenue,
      orders: bucket.orders,
    });
  }

  return points;
}

export function computeTopSellingProducts(
  products: Product[],
  orders: OrderInvoice[],
  limit = 4
): TopProductMetric[] {
  const salesMap = new Map<string, { units: number; revenue: number }>();
  for (const order of orders) {
    if (order.status === 'Cancelado') continue;
    for (const item of order.items) {
      const prev = salesMap.get(item.productId) ?? { units: 0, revenue: 0 };
      salesMap.set(item.productId, {
        units: prev.units + Number(item.quantity || 0),
        revenue:
          Math.round((prev.revenue + Number(item.lineTotal || 0)) * 100) / 100,
      });
    }
  }

  return products
    .map((p, index) => {
      const stat = salesMap.get(p.id) ?? { units: 0, revenue: 0 };
      return {
        productId: p.id,
        name: p.name,
        imageUrl: p.imageUrl,
        price: p.price,
        unitsSold: stat.units,
        revenue: stat.revenue,
        active: p.active !== false,
        index,
      };
    })
    .sort((a, b) => b.unitsSold - a.unitsSold || a.index - b.index)
    .slice(0, limit)
    .map(({ index: _idx, ...rest }) => rest);
}

const TRAFFIC_COLORS: Record<TrafficSource, string> = {
  TikTok: '#2C221E',
  Instagram: '#C58A52',
  WhatsApp: '#5E755F',
  Directo: '#D9CBB9',
};

export function computeTrafficSourcesBreakdown(
  orders: OrderInvoice[]
): TrafficSourceStat[] {
  const valid = orders.filter((o) => o.status !== 'Cancelado');
  const totals: Record<TrafficSource, { count: number; revenue: number }> = {
    TikTok: { count: 0, revenue: 0 },
    Instagram: { count: 0, revenue: 0 },
    WhatsApp: { count: 0, revenue: 0 },
    Directo: { count: 0, revenue: 0 },
  };

  for (const order of valid) {
    const src: TrafficSource =
      order.trafficSource && order.trafficSource in totals
        ? order.trafficSource
        : 'Directo';
    totals[src].count += 1;
    totals[src].revenue =
      Math.round((totals[src].revenue + Number(order.total || 0)) * 100) / 100;
  }

  const totalOrders = valid.length;
  return (['TikTok', 'Instagram', 'WhatsApp', 'Directo'] as TrafficSource[]).map(
    (source) => ({
      source,
      count: totals[source].count,
      revenue: totals[source].revenue,
      sharePercent:
        totalOrders > 0
          ? Math.round((totals[source].count / totalOrders) * 100)
          : 0,
      colorHex: TRAFFIC_COLORS[source],
    })
  );
}

export function computeCityBreakdown(orders: OrderInvoice[]): CityOrderStat[] {
  const valid = orders.filter((o) => o.status !== 'Cancelado');
  const buckets: Record<CityOrderStat['city'], { count: number; revenue: number }> = {
    Guayaquil: { count: 0, revenue: 0 },
    Quito: { count: 0, revenue: 0 },
    Cuenca: { count: 0, revenue: 0 },
    Otras: { count: 0, revenue: 0 },
  };

  for (const order of valid) {
    const norm = (order.city || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    let cityKey: CityOrderStat['city'] = 'Otras';
    if (norm.includes('guayaquil') || norm.includes('samborondon')) {
      cityKey = 'Guayaquil';
    } else if (norm.includes('quito') || norm.includes('cumbaya')) {
      cityKey = 'Quito';
    } else if (norm.includes('cuenca')) {
      cityKey = 'Cuenca';
    }
    buckets[cityKey].count += 1;
    buckets[cityKey].revenue =
      Math.round((buckets[cityKey].revenue + Number(order.total || 0)) * 100) / 100;
  }

  const total = valid.length;
  return (['Guayaquil', 'Quito', 'Cuenca', 'Otras'] as CityOrderStat['city'][]).map(
    (city) => ({
      city,
      count: buckets[city].count,
      revenue: buckets[city].revenue,
      sharePercent: total > 0 ? Math.round((buckets[city].count / total) * 100) : 0,
    })
  );
}

export function filterCeoInventoryCategory(
  product: Product,
  category: CeoInventoryCategory
): boolean {
  if (category === 'Todas') return true;
  if (category === 'Agotadas') return isProductSoldOut(product);
  if (category === 'Stock Bajo') return isProductLowStock(product);
  const text = `${product.name} ${product.description}`.toLowerCase();
  if (category === 'Recién Nacido') {
    return (
      product.sizes.includes('0-3M') ||
      /reci[eé]n\s*nacid|0-3m|cl[ií]nica/i.test(text)
    );
  }
  if (category === 'Bodies') {
    return (
      product.garmentType === 'enterito' ||
      /body|enterito|mameluco/i.test(text)
    );
  }
  if (category === 'Conjuntos') {
    return (
      product.garmentType === 'conjunto' ||
      product.garmentType === 'vestido' ||
      product.garmentType === 'abrigo' ||
      /conjunto|vestido|abrigo|c[aá]rdigan/i.test(text)
    );
  }
  if (category === 'Pijamas') {
    return product.garmentType === 'pijama' || /pijama|dormir/i.test(text);
  }
  return true;
}

export function buildRecentActivityFeed(
  orders: OrderInvoice[],
  products: Product[],
  filter: 'Todos' | 'Pedidos' | 'Stock'
): ActivityFeedItem[] {
  const orderItems: ActivityFeedItem[] = orders.slice(0, 8).map((o) => ({
    id: `act-ord-${o.id}`,
    kind: 'order',
    title: `${o.orderNumber} · ${o.customerName}`,
    subtitle: `${o.items.length} prenda${o.items.length === 1 ? '' : 's'} · ${o.city || 'Ecuador'}`,
    timestamp: o.createdAt,
    badge: o.status,
    tone:
      o.status === 'Pagado' || o.status === 'Entregado'
        ? 'success'
        : o.status === 'Pendiente'
          ? 'warning'
          : 'neutral',
  }));

  const stockItems: ActivityFeedItem[] = products
    .filter((p) => isProductLowStock(p) || p.active === false)
    .slice(0, 6)
    .map((p) => {
      const soldOut = isProductSoldOut(p);
      const total = getProductTotalStock(p);
      return {
        id: `act-stk-${p.id}`,
        kind: 'stock',
        title: p.name,
        subtitle:
          p.active === false
            ? 'Pausada en tienda pública'
            : soldOut
              ? 'Marcada como agotada en vitrina'
              : `${total} unidades totales en inventario`,
        timestamp: new Date().toISOString(),
        badge:
          p.active === false ? 'Pausado' : soldOut ? 'Agotado' : 'Stock bajo',
        tone: p.active === false ? 'neutral' : 'warning',
      };
    });

  if (filter === 'Pedidos') return orderItems.slice(0, 6);
  if (filter === 'Stock') return stockItems.slice(0, 6);
  return [...orderItems.slice(0, 4), ...stockItems.slice(0, 3)];
}

export function buildDraftProductFromPrompt(
  prompt: string,
  catalogFallbackImage = '/assets/aistudio/WhatsApp_Image_2026-12-14_at_10.41.20_PM__2__2da0cf48.jpeg'
): Product {
  const clean = prompt.trim();
  const lower = clean.toLowerCase();

  let garmentType: Product['garmentType'] = 'enterito';
  if (/pijama|dormir/.test(lower)) garmentType = 'pijama';
  else if (/vestido|tul|fald/.test(lower)) garmentType = 'vestido';
  else if (/conjunto|set/.test(lower)) garmentType = 'conjunto';
  else if (/abrigo|c[aá]rdigan|su[eé]ter|saco/.test(lower)) garmentType = 'abrigo';

  let gender: Product['gender'] = 'unisex';
  if (/ni[ñn]a|rosa|tul|flores/.test(lower)) gender = 'nina';
  else if (/ni[ñn]o|celeste|azul|marino/.test(lower)) gender = 'nino';

  let garmentColor = '#F5EFE2';
  if (/rosa|rosad/.test(lower)) garmentColor = '#E9B7C0';
  else if (/celeste|cielo/.test(lower)) garmentColor = '#B0CADE';
  else if (/salvia|menta|verde/.test(lower)) garmentColor = '#9EAE9D';
  else if (/miel|camel|arena/.test(lower)) garmentColor = '#CBB195';
  else if (/rojo|carmes/.test(lower)) garmentColor = '#C83B3F';
  else if (/marino|azul/.test(lower)) garmentColor = '#354C66';

  const priceMatch = clean.match(/\$?\s*(\d+(?:[.,]\d{1,2})?)/);
  const price = priceMatch
    ? Math.min(250, Math.max(5, parseFloat(priceMatch[1].replace(',', '.'))))
    : 12;

  const collectionId: Product['collectionId'] =
    gender === 'nina'
      ? 'dulce-arruyo'
      : gender === 'nino'
        ? 'bosque-tierno'
        : 'algodon-puro';

  const colorName = inferColorName(garmentColor);
  const typeTitle: Record<Product['garmentType'], string> = {
    enterito: 'Enterito',
    vestido: 'Vestido Body',
    conjunto: 'Conjunto',
    abrigo: 'Cárdigan',
    pijama: 'Pijama',
  };

  const quotedName = clean.match(/[""«]([^""»]{3,60})[""»]/)?.[1];
  const generatedName =
    quotedName ||
    `${typeTitle[garmentType]} ${colorName} Algodón Orgánico`;

  const idSlug = generatedName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  return {
    id: `${idSlug || 'prenda-ia'}-${Date.now().toString().slice(-4)}`,
    name: generatedName,
    collectionId,
    gender,
    price,
    compareAtPrice: Math.round(price * 1.25 * 100) / 100,
    costPrice: Math.round(price * 0.45 * 100) / 100,
    description: `${generatedName} en algodón orgánico certificado de tacto sedoso, costuras planas hipoalergénicas y calce delicado ideal para proteger la piel del bebé en sus primeros meses.`,
    imageUrl: catalogFallbackImage,
    sizes: ['0-3M', '3-6M', '6-12M', '12-18M'],
    stockBySize: { '0-3M': 8, '3-6M': 8, '6-12M': 6, '12-18M': 6 },
    fabricDetail: '100% Algodón Suave Orgánico',
    garmentType,
    garmentColor,
    colorName,
    garmentPattern: /flores/.test(lower)
      ? 'flores'
      : /rayas/.test(lower)
        ? 'rayas'
        : /osito|lunar/.test(lower)
          ? 'lunares'
          : 'liso',
    active: true,
  };
}
