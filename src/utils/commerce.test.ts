import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppInvoiceMessage,
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  calculateCartTotals,
  computeGarmentColorVisual,
  deductInventoryForOrder,
  generateOrderNumber,
  getEffectivePricing,
  getProductColorChoices,
  getSizeStock,
  inferColorName,
  normalizeHexColor,
  normalizeSocialUrl,
  parseBackupJson,
  validateCouponCode,
  validateProductInput,
  verifyAdminPin,
} from './commerce';
import {
  generateLocalAdvisorReply,
  generateLocalProductDescription,
  generateLocalProductOptimization,
  recommendSizeFromMessage,
} from './aiAdvisor';
import { DEFAULT_PRODUCTS, DEFAULT_STORE_CONFIG } from '../data/defaultStore';
import type { OrderInvoice } from '../types';

test('default catalog preloads all 40 garment cutouts at $10 with gender and model metadata', () => {
  assert.equal(DEFAULT_PRODUCTS.length, 40);
  let ninaCount = 0;
  let ninoCount = 0;
  let unisexCount = 0;
  for (const product of DEFAULT_PRODUCTS) {
    assert.equal(product.price, 10);
    assert.ok(product.imageUrl.startsWith('/assets/aistudio/'));
    assert.ok(['nina', 'nino', 'unisex'].includes(product.gender));
    if (product.gender === 'nina') ninaCount += 1;
    if (product.gender === 'nino') ninoCount += 1;
    if (product.gender === 'unisex') unisexCount += 1;
    assert.ok(['enterito', 'vestido', 'conjunto', 'abrigo', 'pijama'].includes(product.garmentType));
    assert.ok(['liso', 'rayas', 'lunares', 'flores'].includes(product.garmentPattern));
    assert.match(product.garmentColor, /^#[0-9A-Fa-f]{6}$/);
    assert.doesNotMatch(product.fabricDetail, /pima/i);
  }
  assert.ok(ninaCount > 0 && ninoCount > 0 && unisexCount > 0);
});

test('calculateCartTotals computes subtotal with 0% default discount and supports admin promo discounts & coupons', () => {
  const firstId = DEFAULT_PRODUCTS[0].id;
  const secondId = DEFAULT_PRODUCTS[1].id;
  assert.equal(DEFAULT_STORE_CONFIG.welcomeDiscountPercent, 0);

  const noDiscountSummary = calculateCartTotals(
    [
      { productId: firstId, size: '0-3M', quantity: 2 },
      { productId: secondId, size: '3-6M', quantity: 1 },
    ],
    DEFAULT_PRODUCTS,
    DEFAULT_STORE_CONFIG.welcomeDiscountPercent
  );
  assert.equal(noDiscountSummary.itemCount, 3);
  assert.equal(noDiscountSummary.subtotal, 30);
  assert.equal(noDiscountSummary.discountAmount, 0);
  assert.equal(noDiscountSummary.total, 30);

  const promoSummary = calculateCartTotals(
    [
      { productId: firstId, size: '0-3M', quantity: 2 },
      { productId: secondId, size: '3-6M', quantity: 1 },
    ],
    DEFAULT_PRODUCTS,
    10
  );
  assert.equal(promoSummary.discountAmount, 3);
  assert.equal(promoSummary.total, 27);

  const coupon = validateCouponCode('mama10', DEFAULT_STORE_CONFIG.coupons);
  assert.ok(coupon);
  assert.equal(coupon?.discountPercent, 10);

  const withShipping = calculateCartTotals(
    [{ productId: firstId, size: '0-3M', quantity: 2 }],
    DEFAULT_PRODUCTS,
    0,
    coupon!.discountPercent,
    3.5,
    true
  );
  assert.equal(withShipping.discountAmount, 2);
  assert.equal(withShipping.shippingCost, 3.5);
  assert.equal(withShipping.total, 21.5);
});

test('pricing discount badge, color names, and WhatsApp order/invoice formatters work accurately', () => {
  const discounted = getEffectivePricing({
    ...DEFAULT_PRODUCTS[0],
    price: 14,
    compareAtPrice: 20,
  });
  assert.equal(discounted.discountPercent, 30);
  assert.equal(discounted.compareAtPrice, 20);

  assert.equal(inferColorName('#F5EFE2'), 'Crema');
  assert.equal(inferColorName('#CBB195'), 'Miel');
  assert.equal(inferColorName('#FFFFFF', 'Blanco Nube'), 'Blanco Nube');

  const colorChoices = getProductColorChoices(DEFAULT_PRODUCTS[0]);
  assert.equal(colorChoices.length, 3);
  assert.equal(colorChoices[0].isOriginal, true);
  assert.equal(colorChoices[1].isOriginal, false);

  const originalVisual = computeGarmentColorVisual(
    colorChoices[0].hex,
    colorChoices[0].hex,
    true
  );
  assert.equal(originalVisual.isShifted, false);
  assert.equal(originalVisual.filter, 'none');

  const shiftedVisual = computeGarmentColorVisual(
    colorChoices[0].hex,
    colorChoices[1].hex,
    false
  );
  assert.equal(shiftedVisual.isShifted, true);
  assert.ok(shiftedVisual.tintOpacity > 0);
  const cremaVisual = computeGarmentColorVisual('#C83B3F', '#F5EFE2', false);
  assert.match(cremaVisual.filter, /^grayscale\(1\)/);
  assert.doesNotMatch(cremaVisual.filter, /hue-rotate/);

  const coloredCart = calculateCartTotals(
    [
      {
        productId: DEFAULT_PRODUCTS[0].id,
        size: '3-6M',
        quantity: 1,
        colorName: colorChoices[1].name,
        colorHex: colorChoices[1].hex,
      },
    ],
    DEFAULT_PRODUCTS,
    0
  );
  assert.equal(coloredCart.lineItems[0].colorName, colorChoices[1].name);
  assert.equal(coloredCart.lineItems[0].colorHex, colorChoices[1].hex);

  const target = DEFAULT_PRODUCTS[0];
  const summary = calculateCartTotals(
    [{ productId: target.id, size: '3-6M', quantity: 1 }],
    DEFAULT_PRODUCTS,
    DEFAULT_STORE_CONFIG.welcomeDiscountPercent
  );
  const message = buildWhatsAppOrderMessage({
    storeName: 'Babysolecito',
    summary,
    giftNote: 'Bienvenida pequeña Sofía',
  });

  assert.match(message, new RegExp(target.name));
  assert.match(message, /Talla: 3-6M × 1/);
  assert.match(message, /Bienvenida pequeña Sofía/);
  assert.match(message, /\$10\.00/);
  assert.doesNotMatch(message, /Descuento/i);

  assert.equal(DEFAULT_STORE_CONFIG.whatsappNumber, '0993167765');
  const localUrl = buildWhatsAppUrl(DEFAULT_STORE_CONFIG.whatsappNumber, message);
  assert.ok(localUrl.startsWith('https://wa.me/593993167765?text='));

  const orderNo = generateOrderNumber();
  assert.match(orderNo, /^BS-\d{4}-\d{4}$/);

  const order: OrderInvoice = {
    id: 'ord-1',
    orderNumber: orderNo,
    status: 'Pendiente',
    billingType: 'datos-factura',
    customerName: 'María José Pérez',
    taxId: '0912345678001',
    email: 'maria@example.com',
    phone: '0991112233',
    city: 'Guayaquil',
    address: 'Urdesa Central calle 5',
    reference: 'Portón beige',
    giftNote: 'Con amor',
    paymentMethod: 'transferencia',
    couponCode: 'MAMA10',
    subtotal: 20,
    discountAmount: 2,
    shippingCost: 3.5,
    total: 21.5,
    items: [
      {
        productId: target.id,
        name: target.name,
        size: '3-6M',
        colorName: 'Carmesí',
        quantity: 2,
        unitPrice: 10,
        lineTotal: 20,
        imageUrl: target.imageUrl,
      },
    ],
    createdAt: '2026-12-15T12:00:00Z',
    updatedAt: '2026-12-15T12:00:00Z',
  };
  const invoiceMsgWithReceipt = buildWhatsAppInvoiceMessage(
    {
      ...order,
      transferReceiptUrl: 'data:image/jpeg;base64,abc123receipt',
    },
    'Babysolecito'
  );
  assert.match(invoiceMsgWithReceipt, new RegExp(orderNo));
  assert.match(invoiceMsgWithReceipt, /0912345678001/);
  assert.match(invoiceMsgWithReceipt, /\$21\.50/);
  assert.match(invoiceMsgWithReceipt, /Comprobante de transferencia: Adjuntado/);
  assert.match(invoiceMsgWithReceipt, /agendar, despachar y recibir mi pedido/);

  const finalConsumerOrder: OrderInvoice = {
    ...order,
    billingType: 'consumidor-final',
    taxId: '9999999999999',
    phone: '',
    email: '',
  };
  const finalConsumerMsg = buildWhatsAppInvoiceMessage(finalConsumerOrder, 'Babysolecito');
  assert.match(finalConsumerMsg, /Consumidor Final/);
  assert.doesNotMatch(finalConsumerMsg, /• Teléfono:/);
  assert.doesNotMatch(finalConsumerMsg, /• Email:/);
});

test('deductInventoryForOrder subtracts ordered size quantities cleanly', () => {
  const sample = {
    ...DEFAULT_PRODUCTS[0],
    stockBySize: { '0-3M': 4, '3-6M': 5 },
  };
  const updated = deductInventoryForOrder([sample], [
    {
      productId: sample.id,
      name: sample.name,
      size: '3-6M',
      colorName: 'Carmesí',
      quantity: 2,
      unitPrice: 10,
      lineTotal: 20,
      imageUrl: sample.imageUrl,
    },
  ]);
  assert.equal(getSizeStock(updated[0], '3-6M'), 3);
  assert.equal(getSizeStock(updated[0], '0-3M'), 4);
});

test('verifyAdminPin validates trimmed numeric PINs', () => {
  assert.equal(verifyAdminPin('2026', '2026'), true);
  assert.equal(verifyAdminPin(' 2026 ', '2026'), true);
  assert.equal(verifyAdminPin('1234', '2026'), false);
  assert.equal(verifyAdminPin('20', '20'), false);
});

test('validateProductInput and normalizeHexColor work accurately', () => {
  assert.equal(validateProductInput({ name: 'A', price: 10 }).valid, false);
  assert.equal(
    validateProductInput({
      name: 'Enterito Sol',
      price: 10,
      description: 'Suave algodón orgánico tejido a mano.',
      sizes: ['0-3M', '3-6M'],
    }).valid,
    true
  );
  assert.equal(normalizeHexColor('#a1b2c3'), '#A1B2C3');
  assert.equal(normalizeHexColor('invalid', '#EED8D4'), '#EED8D4');
});

test('parseBackupJson safely restores extended config and garment properties', () => {
  assert.equal(parseBackupJson('{bad json'), null);

  const raw = JSON.stringify({
    config: DEFAULT_STORE_CONFIG,
    products: DEFAULT_PRODUCTS,
    updatedAt: '2026-12-14T10:00:00Z',
  });
  const parsed = parseBackupJson(raw);
  assert.ok(parsed);
  assert.equal(parsed?.products.length, 40);
  assert.equal(parsed?.products[0].garmentType, 'vestido');
  assert.equal(parsed?.config.storeName, 'Babysolecito');
  assert.equal(parsed?.config.shippingCost, 3.5);
  assert.equal(parsed?.config.coupons.length, 1);

  assert.equal(normalizeSocialUrl('@babysolecito', 'instagram'), 'https://instagram.com/babysolecito');
  assert.equal(normalizeSocialUrl('@babysolecito', 'tiktok'), 'https://tiktok.com/@babysolecito');
  assert.equal(normalizeSocialUrl('https://facebook.com/babysolecito', 'facebook'), 'https://facebook.com/babysolecito');
});

test('local AI advisor and CEO optimizer answer sizes, shipping, catalog search, and margins', () => {
  assert.equal(recommendSizeFromMessage('Mi bebé tiene 4 meses'), '3-6M');
  assert.equal(recommendSizeFromMessage('Pesa 8.5 kg y tiene 8 meses'), '6-12M');
  assert.equal(recommendSizeFromMessage('Es para recién nacido en clínica'), '0-3M');

  const sizeReply = generateLocalAdvisorReply(
    'Mi bebé tiene 4 meses, ¿qué talla recomiendas?',
    DEFAULT_PRODUCTS,
    DEFAULT_STORE_CONFIG
  );
  assert.match(sizeReply, /3-6M/);

  const paymentReply = generateLocalAdvisorReply(
    '¿Qué métodos de pago y cupones aceptan?',
    DEFAULT_PRODUCTS,
    DEFAULT_STORE_CONFIG
  );
  assert.match(paymentReply, /MAMA10/);

  const searchReply = generateLocalAdvisorReply(
    'Busco vestido tul rojo',
    DEFAULT_PRODUCTS,
    DEFAULT_STORE_CONFIG
  );
  assert.match(searchReply, /Vestido Body Tul Lazo Dorado/);

  const copy = generateLocalProductDescription({
    name: 'Mameluco Amanecer',
    collectionId: 'rayito-de-sol',
  });
  assert.match(copy, /Mameluco Amanecer/);
  assert.match(copy, /algodón orgánico/i);

  const opt = generateLocalProductOptimization({
    name: 'Conjunto Sol de Mañana',
    collectionId: 'rayito-de-sol',
    garmentColor: '#F5EFE2',
  });
  assert.ok(opt.suggestedPrice > 0);
  assert.ok(opt.suggestedCompareAtPrice > opt.suggestedPrice);
  assert.ok(opt.marginPercent > 40);
  assert.equal(opt.colorName, 'Crema');
});
