import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  calculateCartTotals,
  normalizeHexColor,
  normalizeSocialUrl,
  parseBackupJson,
  validateProductInput,
  verifyAdminPin,
} from './commerce';
import {
  generateLocalAdvisorReply,
  generateLocalProductDescription,
  recommendSizeFromMessage,
} from './aiAdvisor';
import { DEFAULT_PRODUCTS, DEFAULT_STORE_CONFIG } from '../data/defaultStore';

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

test('calculateCartTotals computes subtotal with 0% default discount and supports admin promo discounts', () => {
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
});

test('buildWhatsAppOrderMessage and buildWhatsAppUrl include sizes, gift note, and formatted total', () => {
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

  const url = buildWhatsAppUrl('+593 99-123-4567', message);
  assert.ok(url.startsWith('https://wa.me/593991234567?text='));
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

test('parseBackupJson safely restores 3D garment properties and rejects malformed JSON', () => {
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
  assert.deepEqual(parsed?.config.socialLinks, []);

  assert.equal(normalizeSocialUrl('@babysolecito', 'instagram'), 'https://instagram.com/babysolecito');
  assert.equal(normalizeSocialUrl('@babysolecito', 'tiktok'), 'https://tiktok.com/@babysolecito');
  assert.equal(normalizeSocialUrl('https://facebook.com/babysolecito', 'facebook'), 'https://facebook.com/babysolecito');
});

test('local AI advisor recommends exact baby sizes from months and weight', () => {
  assert.equal(recommendSizeFromMessage('Mi bebé tiene 4 meses'), '3-6M');
  assert.equal(recommendSizeFromMessage('Pesa 8.5 kg y tiene 8 meses'), '6-12M');
  assert.equal(recommendSizeFromMessage('Es para recién nacido en clínica'), '0-3M');

  const reply = generateLocalAdvisorReply(
    'Mi bebé tiene 4 meses, ¿qué talla recomiendas?',
    DEFAULT_PRODUCTS,
    DEFAULT_STORE_CONFIG
  );
  assert.match(reply, /3-6M/);

  const copy = generateLocalProductDescription({
    name: 'Mameluco Amanecer',
    collectionId: 'rayito-de-sol',
  });
  assert.match(copy, /Mameluco Amanecer/);
  assert.match(copy, /algodón orgánico/i);
});
