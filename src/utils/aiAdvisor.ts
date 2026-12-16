import type {
  BabySize,
  CollectionId,
  GarmentType3D,
  Product,
  StoreConfig,
} from '../types';
import { getCollectionById } from '../data/collections';
import {
  formatCurrency,
  getEffectivePricing,
  inferColorName,
  isProductSoldOut,
} from './commerce';

export function recommendSizeFromMessage(message: string): string | null {
  const lower = message.toLowerCase();

  const kgMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(kg|kilos?|kilogramos?)/);
  if (kgMatch) {
    const kg = parseFloat(kgMatch[1].replace(',', '.'));
    if (kg <= 5.5) return '0-3M';
    if (kg <= 7.5) return '3-6M';
    if (kg <= 9.8) return '6-12M';
    if (kg <= 11.8) return '12-18M';
    return '18-24M';
  }

  if (
    /reci[eé]n\s*nacid|newborn|cl[ií]nica|0\s*a\s*3|1\s*mes|2\s*meses/.test(lower)
  ) {
    return '0-3M';
  }

  const monthMatch = lower.match(/(\d+)\s*mes/);
  if (monthMatch) {
    const months = parseInt(monthMatch[1], 10);
    if (months <= 3) return '0-3M';
    if (months <= 6) return '3-6M';
    if (months <= 12) return '6-12M';
    if (months <= 18) return '12-18M';
    return '18-24M';
  }

  return null;
}

function searchCatalogMatches(userMessage: string, products: Product[]): Product[] {
  const tokens = userMessage
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  const stopWords = new Set([
    'hola',
    'busco',
    'tienen',
    'para',
    'bebe',
    'bebes',
    'ropa',
    'quiero',
    'precio',
    'cuanto',
    'cuesta',
    'como',
    'sobre',
    'esta',
    'talla',
  ]);

  const keywords = tokens.filter((t) => !stopWords.has(t));
  if (keywords.length === 0) return [];

  const scored = products
    .filter((p) => !isProductSoldOut(p))
    .map((p) => {
      const haystack = `${p.name} ${p.garmentType} ${p.gender} ${p.fabricDetail} ${p.description} ${inferColorName(p.garmentColor, p.colorName)}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      const hits = keywords.reduce(
        (count, kw) => (haystack.includes(kw) ? count + 1 : count),
        0
      );
      return { product: p, hits };
    })
    .filter((item) => item.hits > 0)
    .sort((a, b) => b.hits - a.hits);

  return scored.slice(0, 3).map((s) => s.product);
}

export function generateLocalAdvisorReply(
  userMessage: string,
  products: Product[],
  config: StoreConfig
): string {
  const lower = userMessage.toLowerCase();
  const size = recommendSizeFromMessage(userMessage);

  if (size) {
    const matching = products
      .filter((p) => !isProductSoldOut(p) && p.sizes.includes(size as BabySize))
      .slice(0, 2);
    const names =
      matching.length > 0
        ? matching
            .map(
              (m) =>
                `"${m.name}" (${formatCurrency(getEffectivePricing(m).currentPrice)})`
            )
            .join(' o ')
        : 'nuestros enteritos y bodies envolventes';

    return `Por la edad o peso que me compartes, la talla ideal es ${size} para que tenga espacio cómodo y libre movimiento. Nuestra tela de algodón orgánico cede con suavidad; te recomiendo ver ${names} en talla ${size}.`;
  }

  if (/gu[ií]a|medid|cm|estatura|altura|peso/.test(lower)) {
    return 'Nuestra guía oficial Babysolecito: 0-3M (hasta 5.5 kg / 56-62 cm), 3-6M (5.5-7.5 kg / 62-68 cm), 6-9M (7.5-9 kg / 68-74 cm), 9-12M (9-10.5 kg / 74-80 cm), 12-18M (10.5-12 kg / 80-86 cm) y 18-24M (12-14 kg / 86-92 cm). Si dudas entre dos tallas, te sugerimos elegir la más amplia.';
  }

  if (/tela|algod[oó]n|suav|alerg|sensible|piel|lavar|cuidado|planch/.test(lower)) {
    return 'Todas nuestras prendas están confeccionadas en algodón orgánico hipoalergénico certificado. Lávalas en ciclo delicado con agua fría (máx. 30 °C) y jabón neutro para bebé, sin blanqueadores; así conservan su suavidad desde el primer abrazo.';
  }

  if (/env[ií]o|entreg|demor|cambio|devoluci|garant/.test(lower)) {
    return `${config.shippingPolicy} El costo estándar de envío asegurado es ${formatCurrency(config.shippingCost)} en todo el país y al confirmar tu compra recibes tu número de orden oficial y factura imprimible al instante.`;
  }

  if (/pago|transfer|tarjeta|efectivo|banco|factur|ruc|cup[oó]n|descuento/.test(lower)) {
    const activeCoupons = (config.coupons ?? []).filter((c) => c.active);
    const couponMsg =
      activeCoupons.length > 0
        ? ` Puedes aplicar el cupón ${activeCoupons[0].code} (${activeCoupons[0].discountPercent}% OFF) en tu bolsa.`
        : '';
    const welcomeMsg =
      config.welcomeDiscountPercent > 0
        ? ` Tienes ${config.welcomeDiscountPercent}% de descuento automático activo.`
        : '';
    return `Aceptamos transferencia bancaria (${config.bankDetails}), tarjeta/link de pago y pago contra entrega, con opción de factura a Consumidor Final o con Cédula/RUC.${welcomeMsg}${couponMsg}`;
  }

  if (/regal|baby\s*shower|nacimiento|cl[ií]nica|ajuar|dedicatoria/.test(lower)) {
    const giftItem =
      products.find((p) => p.garmentType === 'abrigo' || p.garmentType === 'vestido') ??
      products[0];
    return `Para un regalo inolvidable te sugiero "${giftItem?.name ?? 'Vestido Body Tul Lazo Dorado'}" (${formatCurrency(giftItem?.price ?? 10)}). En la bolsa puedes añadir una nota de dedicatoria sin costo adicional y enviar tu pedido en 1 clic.`;
  }

  const matches = searchCatalogMatches(userMessage, products);
  if (matches.length > 0) {
    const summary = matches
      .map(
        (m) =>
          `• ${m.name} (${formatCurrency(getEffectivePricing(m).currentPrice)}, tallas ${m.sizes.join(', ')})`
      )
      .join(' ');
    return `¡Encontré estas opciones preciosas en el catálogo actual de ${config.storeName}! ${summary}. Toca cualquier tarjeta para ver colores, guía de tallas y añadirla a tu bolsa.`;
  }

  return `¡Hola mamá! Soy tu asesora de ${config.storeName}. Puedo ayudarte con la talla exacta según edad o peso, cuidados del algodón orgánico, envíos (${formatCurrency(config.shippingCost)}), formas de pago, facturación o buscar cualquier prenda del catálogo.`;
}

export function generateLocalProductDescription(params: {
  name: string;
  collectionId: CollectionId;
  fabricDetail?: string;
}): string {
  const collection = getCollectionById(params.collectionId);
  const name = params.name.trim() || 'Esta prenda';
  const fabric = params.fabricDetail?.trim() || 'algodón orgánico suave';

  return `${name} está confeccionada en ${fabric} hipoalergénico de tacto sedoso, pensado para cuidar la piel delicada del bebé todo el día. Parte de la línea ${collection.name.toLowerCase()}, ofrece costuras suaves y calce cómodo para cada siesta y primer abrazo.`;
}

export interface ProductOptimizationSuggestion {
  description: string;
  fabricDetail: string;
  colorName: string;
  suggestedPrice: number;
  suggestedCompareAtPrice: number;
  suggestedCostPrice: number;
  marginPercent: number;
  recommendedSizes: BabySize[];
  stockBySize: Partial<Record<BabySize, number>>;
}

export function generateLocalProductOptimization(params: {
  name: string;
  collectionId: CollectionId;
  garmentType?: GarmentType3D;
  garmentColor?: string;
  currentPrice?: number;
  fabricDetail?: string;
}): ProductOptimizationSuggestion {
  const name = params.name.trim() || 'Prenda Orgánica Babysolecito';
  const lower = name.toLowerCase();
  const basePrice =
    params.currentPrice && params.currentPrice > 0
      ? Number(params.currentPrice)
      : /abrigo|vestido|conjunto/.test(lower)
      ? 14
      : 10;

  const suggestedPrice = Math.round(basePrice * 100) / 100;
  const suggestedCompareAtPrice =
    Math.round(suggestedPrice * 1.25 * 100) / 100;
  const suggestedCostPrice = Math.round(suggestedPrice * 0.45 * 100) / 100;
  const marginPercent = Math.round(
    ((suggestedPrice - suggestedCostPrice) / suggestedPrice) * 100
  );

  const recommendedSizes: BabySize[] =
    /recien|newborn|clinica/.test(lower)
      ? ['0-3M', '3-6M', '6-9M']
      : ['0-3M', '3-6M', '6-9M', '9-12M', '12-18M'];

  const stockBySize: Partial<Record<BabySize, number>> = {};
  recommendedSizes.forEach((s, idx) => {
    stockBySize[s] = idx < 2 ? 8 : 5;
  });

  const fabricDetail =
    params.fabricDetail?.trim() || '100% Algodón Orgánico Certificado';

  return {
    description: generateLocalProductDescription({
      name,
      collectionId: params.collectionId,
      fabricDetail,
    }),
    fabricDetail,
    colorName: inferColorName(params.garmentColor ?? '#F5EFE2'),
    suggestedPrice,
    suggestedCompareAtPrice,
    suggestedCostPrice,
    marginPercent,
    recommendedSizes,
    stockBySize,
  };
}

export interface CeoCopilotResponse {
  text: string;
  draftProduct?: Product;
}

export function generateLocalCeoCopilotReply(params: {
  prompt: string;
  products: Product[];
  orders: Array<{
    total: number;
    status: string;
    city: string;
    orderNumber: string;
  }>;
  config: StoreConfig;
  draftProductBuilder: (prompt: string) => Product;
}): CeoCopilotResponse {
  const lower = params.prompt.toLowerCase();

  if (
    /crea|crear|agrega|agregar|añad|nueva\s*prenda|nuevo\s*(body|enterito|pijama|conjunto|vestido|abrigo)/.test(
      lower
    )
  ) {
    const draft = params.draftProductBuilder(params.prompt);
    return {
      text: `Preparé la ficha orgánica de "${draft.name}" (${draft.colorName}, $${draft.price.toFixed(2)}) con descripción boutique y stock inicial por talla. Haz clic en "Publicar prenda en catálogo" para añadirla al instante.`,
      draftProduct: draft,
    };
  }

  if (/promo|campaña|descuento|tiktok|instagram|redes|copy|anuncio/.test(lower)) {
    const activeCoupon = (params.config.coupons ?? []).find((c) => c.active);
    const couponLine = activeCoupon
      ? `Usa el código ${activeCoupon.code} (${activeCoupon.discountPercent}% OFF)`
      : 'Envío asegurado en 24-48h a todo el país';
    const topItem = params.products[0];
    return {
      text: `Idea de campaña para ${params.config.storeName}: "Suavidad orgánica desde el primer abrazo. ${topItem ? `Descubre ${topItem.name} por ${formatCurrency(topItem.price)}. ` : ''}${couponLine}. Pide directo en nuestra tienda y recibe factura al instante."`,
    };
  }

  if (/stock|inventar|reabast|agot|bajo/.test(lower)) {
    const lowCount = params.products.filter((p) =>
      p.sizes.some((s) => (p.stockBySize?.[s] ?? 6) < 5)
    ).length;
    return {
      text:
        lowCount > 0
          ? `Detecté ${lowCount} prenda${lowCount === 1 ? '' : 's'} con menos de 5 unidades en alguna talla. Te recomiendo entrar a Prendas y Stock y usar "Reabastecer todo" para asegurar disponibilidad en 0-3M y 3-6M.`
          : `Tu inventario luce saludable: todas tus ${params.products.length} prendas tienen al menos 5 unidades por talla.`,
    };
  }

  const validOrders = params.orders.filter((o) => o.status !== 'Cancelado');
  const revenue = validOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const pending = params.orders.filter((o) => o.status === 'Pendiente').length;

  return {
    text: `Resumen ejecutivo de ${params.config.storeName}: acumulas ${formatCurrency(revenue)} en ${validOrders.length} pedido${validOrders.length === 1 ? '' : 's'} válidos${pending > 0 ? ` (${pending} pendiente${pending === 1 ? '' : 's'} por confirmar)` : ''}. Puedo redactar descripciones de prendas, ideas de campaña para TikTok/Instagram o crear una prenda nueva si me dices el modelo y precio.`,
  };
}
