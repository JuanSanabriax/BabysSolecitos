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
        catalogSummary = [],
      } = req.body ?? {};

      const catalogLines = Array.isArray(catalogSummary)
        ? catalogSummary
            .slice(0, 10)
            .map(
              (p: {
                name?: string;
                price?: number;
                sizes?: string[];
                fabric?: string;
              }) =>
                `- ${p.name}: $${p.price} (Tallas: ${(p.sizes ?? []).join(', ')}, Tela: ${p.fabric ?? '100% Algodón Suave'})`
            )
            .join('\n')
        : '';

      const conversationHistory = Array.isArray(history)
        ? history
            .map(
              (h: { role?: string; text?: string }) =>
                `${h.role === 'user' ? 'Mamá' : 'Asesora'}: ${h.text ?? ''}`
            )
            .join('\n')
        : '';

      const systemInstruction = `Eres la Asesora de ${storeName}, una boutique editorial de lujo minimalista de ropa suave y orgánica para recién nacidos y bebés (0-24M).
Responde siempre en español cálido, cercano, tierno y breve (máximo 3-4 frases).
Guía de tallas Babysolecito:
- 0-3M: recién nacido hasta ~5.5 kg
- 3-6M: 3 a 6 meses (~5.5 a 7.5 kg)
- 6-12M: 6 a 12 meses (~7.5 a 9.8 kg)
- 12-18M: 12 a 18 meses (~9.8 a 11.8 kg)
- 18-24M: 18 a 24 meses (~11.8+ kg)
Beneficio activo: ${Number(welcomeDiscountPercent) > 0 ? `${welcomeDiscountPercent}% de descuento automático en el carrito y ` : ''}pedido directo por WhatsApp con nota opcional.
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
        fabricDetail = '100% Algodón Suave',
      } = req.body ?? {};

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Redacta una descripción boutique tierna, emotiva y sofisticada en español (máximo 2 frases, sin emojis) para una prenda de bebé llamada "${name}" de la colección "${collectionId}" hecha en "${fabricDetail}". Enfócate en la calidez sobre la piel del recién nacido y los recuerdos de sus primeros meses.`,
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
