import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/ai/chat', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.json({ fallback: true });
      return;
    }

    try {
      const {
        message = '',
        history = [],
        storeName = 'Babysolecito',
        welcomeDiscountPercent = 0,
        shippingCost = 3.5,
        shippingPolicy = '',
        coupons = [],
        catalogSummary = [],
      } = req.body ?? {};

      const catalogLines = Array.isArray(catalogSummary)
        ? catalogSummary
            .slice(0, 20)
            .map(
              (p: {
                name?: string;
                price?: number;
                compareAtPrice?: number;
                sizes?: string[];
                fabric?: string;
                gender?: string;
              }) =>
                `- ${p.name} (${p.gender ?? 'unisex'}): $${p.price}${p.compareAtPrice ? ` (antes $${p.compareAtPrice})` : ''} | Tallas: ${(p.sizes ?? []).join(', ')} | Tela: ${p.fabric ?? 'Algodón orgánico'}`
            )
            .join('\n')
        : '';

      const activeCoupons = Array.isArray(coupons)
        ? coupons
            .map((c: { code?: string; discountPercent?: number }) => `${c.code} (${c.discountPercent}% OFF)`)
            .join(', ')
        : '';

      const conversationHistory = Array.isArray(history)
        ? history
            .map(
              (h: { role?: string; text?: string }) =>
                `${h.role === 'user' ? 'Mamá' : 'Asesora'}: ${h.text ?? ''}`
            )
            .join('\n')
        : '';

      const systemInstruction = `Eres la Asesora de ${storeName}, una boutique editorial minimalista de ropa orgánica para bebés (0-24M).
Responde siempre en español cálido, claro y breve (máximo 3-4 frases).
Guía oficial de tallas:
- 0-3M: hasta ~5.5 kg (56-62 cm)
- 3-6M: 5.5 a 7.5 kg (62-68 cm)
- 6-9M: 7.5 a 9 kg (68-74 cm)
- 9-12M: 9 a 10.5 kg (74-80 cm)
- 12-18M: 10.5 a 12 kg (80-86 cm)
- 18-24M: 12 a 14 kg (86-92 cm)
Envíos y pagos: Envío asegurado $${shippingCost}. ${shippingPolicy}. Pagos por transferencia, tarjeta o contraentrega con factura imprimible en PDF y WhatsApp.
${Number(welcomeDiscountPercent) > 0 ? `Descuento de bienvenida: ${welcomeDiscountPercent}%. ` : ''}${activeCoupons ? `Cupones activos: ${activeCoupons}.` : ''}
Catálogo actual:
${catalogLines}`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `${conversationHistory ? conversationHistory + '\n' : ''}Mamá: ${message}`,
        config: {
          systemInstruction,
        },
      });

      const text = response.text?.trim();
      if (!text) {
        res.json({ fallback: true });
        return;
      }

      res.json({ text, fallback: false });
    } catch {
      res.json({ fallback: true });
    }
  });

  app.post('/api/ai/describe', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.json({ fallback: true });
      return;
    }

    try {
      const {
        name = 'Prenda de bebé',
        collectionId = 'rayito-de-sol',
        fabricDetail = '100% Algodón Orgánico',
      } = req.body ?? {};

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Redacta una descripción boutique tierna y editorial en español (máximo 2 frases, sin emojis) para una prenda de bebé llamada "${name}" de la colección "${collectionId}" hecha en "${fabricDetail}". Enfócate en la suavidad sobre la piel del recién nacido.`,
      });

      const text = response.text?.trim();
      if (!text) {
        res.json({ fallback: true });
        return;
      }

      res.json({ text, fallback: false });
    } catch {
      res.json({ fallback: true });
    }
  });

  app.post('/api/ai/optimize', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.json({ fallback: true });
      return;
    }

    try {
      const {
        name = 'Prenda de bebé',
        collectionId = 'rayito-de-sol',
        fabricDetail = '100% Algodón Orgánico',
        currentPrice = 10,
      } = req.body ?? {};

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Como asesora comercial de una tienda de ropa orgánica para bebés, escribe SOLO una descripción boutique de máximo 2 frases en español (sin emojis, sin markdown) para "${name}" (${collectionId}, tela "${fabricDetail}", precio $${currentPrice}).`,
      });

      const text = response.text?.trim();
      if (!text) {
        res.json({ fallback: true });
        return;
      }

      res.json({
        fallback: false,
        description: text,
        fabricDetail,
      });
    } catch {
      res.json({ fallback: true });
    }
  });

  app.post('/api/ai/ceo', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.json({ fallback: true });
      return;
    }

    try {
      const {
        prompt = '',
        storeName = 'Babysolecito',
        productsCount = 0,
        ordersCount = 0,
      } = req.body ?? {};

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Eres el copiloto ejecutivo de ${storeName} (boutique de ropa orgánica para bebés, ${productsCount} prendas activas, ${ordersCount} pedidos registrados). Responde de forma concisa y accionable en español (máximo 3 frases) a la consulta del dueño: "${prompt}"`,
      });

      const text = response.text?.trim();
      if (!text) {
        res.json({ fallback: true });
        return;
      }

      res.json({ text, fallback: false });
    } catch {
      res.json({ fallback: true });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Babysolecito server running on port ${PORT}`);
  });
}

startServer();
