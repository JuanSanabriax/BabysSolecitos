import type {
  CollectionId,
  GarmentType3D,
  OrderInvoice,
  Product,
  StoreConfig,
} from '../types';
import {
  generateLocalAdvisorReply,
  generateLocalCeoCopilotReply,
  generateLocalProductDescription,
  generateLocalProductOptimization,
  type CeoCopilotResponse,
  type ProductOptimizationSuggestion,
} from './aiAdvisor';
import { buildDraftProductFromPrompt } from './dashboardMetrics';

// Safe runtime API key lookup compatible with Vite client builds without direct process.env access
export function getSafeGeminiApiKey(): string {
  try {
    return (import.meta as any).env?.VITE_GEMINI_API_KEY || '';
  } catch {
    return '';
  }
}

export async function requestAdvisorReply(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  products: Product[];
  config: StoreConfig;
}): Promise<string> {
  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 7000);

    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        message: params.message,
        history: params.history.slice(-6),
        storeName: params.config.storeName,
        welcomeDiscountPercent: params.config.welcomeDiscountPercent,
        shippingCost: params.config.shippingCost,
        shippingPolicy: params.config.shippingPolicy,
        coupons: params.config.coupons?.filter((c) => c.active),
        catalogSummary: params.products.map((p) => ({
          name: p.name,
          price: p.price,
          compareAtPrice: p.compareAtPrice,
          sizes: p.sizes,
          fabric: p.fabricDetail,
          gender: p.gender,
        })),
      }),
    });

    window.clearTimeout(timeoutId);

    if (res.ok) {
      const data = (await res.json()) as { text?: string; fallback?: boolean };
      if (data.text && !data.fallback) {
        return data.text;
      }
    }
  } catch {
    // Graceful silent fallback when offline or static Vercel deploy without serverless API
  }

  return generateLocalAdvisorReply(
    params.message,
    params.products,
    params.config
  );
}

export async function requestProductDescription(params: {
  name: string;
  collectionId: CollectionId;
  fabricDetail?: string;
}): Promise<string> {
  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 7000);

    const res = await fetch('/api/ai/describe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(params),
    });

    window.clearTimeout(timeoutId);

    if (res.ok) {
      const data = (await res.json()) as { text?: string; fallback?: boolean };
      if (data.text && !data.fallback) {
        return data.text;
      }
    }
  } catch {
    // Graceful silent fallback when API key is missing or static deploy
  }

  return generateLocalProductDescription(params);
}

export async function requestProductOptimization(params: {
  name: string;
  collectionId: CollectionId;
  garmentType?: GarmentType3D;
  garmentColor?: string;
  currentPrice?: number;
  fabricDetail?: string;
}): Promise<ProductOptimizationSuggestion> {
  const localBaseline = generateLocalProductOptimization(params);
  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 7000);

    const res = await fetch('/api/ai/optimize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(params),
    });

    window.clearTimeout(timeoutId);

    if (res.ok) {
      const data = (await res.json()) as {
        fallback?: boolean;
        description?: string;
        fabricDetail?: string;
        suggestedPrice?: number;
      };
      if (!data.fallback && data.description) {
        return {
          ...localBaseline,
          description: data.description.trim(),
          fabricDetail: data.fabricDetail?.trim() || localBaseline.fabricDetail,
          suggestedPrice:
            typeof data.suggestedPrice === 'number' && data.suggestedPrice > 0
              ? data.suggestedPrice
              : localBaseline.suggestedPrice,
        };
      }
    }
  } catch {
    // Static fallback works seamlessly without server
  }

  return localBaseline;
}

export async function requestCeoCopilotReply(params: {
  prompt: string;
  products: Product[];
  orders: OrderInvoice[];
  config: StoreConfig;
}): Promise<CeoCopilotResponse> {
  const fallbackImage =
    params.products[0]?.imageUrl ||
    '/assets/aistudio/WhatsApp_Image_2026-12-14_at_10.41.20_PM__2__2da0cf48.jpeg';
  const localResult = generateLocalCeoCopilotReply({
    prompt: params.prompt,
    products: params.products,
    orders: params.orders,
    config: params.config,
    draftProductBuilder: (p) => buildDraftProductFromPrompt(p, fallbackImage),
  });

  // Always preserve structured draft creation when CEO explicitly asks to create a product
  if (localResult.draftProduct) {
    return localResult;
  }

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 7000);
    const res = await fetch('/api/ai/ceo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        prompt: params.prompt,
        storeName: params.config.storeName,
        productsCount: params.products.length,
        ordersCount: params.orders.length,
      }),
    });
    window.clearTimeout(timeoutId);

    if (res.ok) {
      const data = (await res.json()) as { text?: string; fallback?: boolean };
      if (data.text && !data.fallback) {
        return { text: data.text.trim() };
      }
    }
  } catch {
    // Local fallback handles seamlessly
  }

  return localResult;
}
