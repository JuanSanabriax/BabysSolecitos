import type { CollectionId, Product, StoreConfig } from '../types';
import { getCollectionById } from '../data/collections';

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

  if (/reci[eé]n\s*nacid|newborn|cl[ií]nica|0\s*a\s*3|1\s*mes|2\s*meses/.test(lower)) {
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

export function generateLocalAdvisorReply(
  userMessage: string,
  products: Product[],
  config: StoreConfig
): string {
  const lower = userMessage.toLowerCase();
  const size = recommendSizeFromMessage(userMessage);

  if (size) {
    const matching = products
      .filter((p) => p.sizes.includes(size as Product['sizes'][number]))
      .slice(0, 2);
    const names =
      matching.length > 0
        ? matching.map((m) => `"${m.name}"`).join(' o ')
        : 'nuestros enteritos y bodies envolventes';

    return `Por la edad o peso que me compartes, la talla ideal es ${size} para que tenga espacio cómodo sin perder suavidad. Nuestra tela orgánica cede con delicadeza; te recomiendo mirar ${names} en esa talla.`;
  }

  if (
    /tela|algod[oó]n|suav|alerg|sensible|piel|lavar|cuidado/.test(lower)
  ) {
    return 'Todas nuestras prendas están confeccionadas en algodón orgánico hipoalergénico de fibra extra suave, libre de químicos agresivos. Respira de forma natural sobre la piel del recién nacido y se mantiene delicada con cada lavado en ciclo suave.';
  }

  if (/regal|baby\s*shower|nacimiento|cl[ií]nica|ajuar|dedicatoria/.test(lower)) {
    const giftItem =
      products.find((p) => p.garmentType === 'abrigo' || p.garmentType === 'vestido') ??
      products[0];
    const discountNote =
      config.welcomeDiscountPercent > 0
        ? ` y aprovechar nuestro ${config.welcomeDiscountPercent}% de descuento activo`
        : '';
    return `Para un obsequio especial te sugiero "${giftItem?.name ?? 'Vestido Body Tul Lazo Dorado'}" ($10.00) de nuestro catálogo. Al tocar "Finalizar compra" puedes agregar una nota personalizada${discountNote}.`;
  }

  if (/env[ií]o|whatsapp|pago|descuento|promoci|precio/.test(lower)) {
    const promoNote =
      config.welcomeDiscountPercent > 0
        ? ` Actualmente tenemos un ${config.welcomeDiscountPercent}% de descuento automático en el carrito.`
        : '';
    return `Toda la ropa del stock está a $10.00 cada prenda.${promoNote} Cuando estés lista, toca el botón "Finalizar compra" y coordinamos contigo envío y pago por WhatsApp al instante.`;
  }

  return `¡Hola mamá! Soy tu asesora de ${config.storeName}. Cuéntame cuántos meses tiene o cuánto pesa tu bebé y te recomiendo la talla exacta, o dime si buscas un ajuar de recién nacido, tela para piel sensible o un detalle especial.`;
}

export function generateLocalProductDescription(params: {
  name: string;
  collectionId: CollectionId;
  fabricDetail?: string;
}): string {
  const collection = getCollectionById(params.collectionId);
  const name = params.name.trim() || 'Esta prenda';
  const fabric = params.fabricDetail?.trim() || 'algodón orgánico suave';

  return `${name} está confeccionada en ${fabric} de tacto sedoso e hipoalergénico, pensada para abrazar la piel del recién nacido como un suave rayito de sol. Inspirada en la colección ${collection.name.toLowerCase()}, acompaña cada siesta y primer abrazo con total frescura y ternura.`;
}
