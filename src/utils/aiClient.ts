import type { CollectionId, Product, StoreConfig } from '../types';
import {
  generateLocalAdvisorReply,
  generateLocalProductDescription,
} from './aiAdvisor';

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
        catalogSummary: params.products.map((p) => ({
          name: p.name,
          price: p.price,
          sizes: p.sizes,
          fabric: p.fabricDetail,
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
