import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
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

function formatGeminiError(err: unknown): { status: number; message: string; requiresPaidKey: boolean } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 500;
  const requiresPaidKey =
    status === 429 ||
    status === 403 ||
    /RESOURCE_EXHAUSTED|PERMISSION_DENIED|billing|paid|quota/i.test(raw);

  let message = raw;
  if (/API_KEY_INVALID|API key not valid|GEMINI_API_KEY is not configured/i.test(raw)) {
    message = 'Gemini API key is missing or invalid. Check Settings > Secrets > GEMINI_API_KEY.';
  } else if (requiresPaidKey) {
    message =
      'This model requires a billing-enabled API key or has hit quota limits. Select a paid API key in Settings > Secrets.';
  }
  return { status: status >= 400 && status < 600 ? status : 500, message, requiresPaidKey };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // 1. Tactical Intelligence, Deep Reasoning, Fast Radio & Search Grounding
  app.post('/api/gemini/intel', async (req, res) => {
    try {
      const { prompt, mode = 'search', gameContext } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string') {
        res.status(400).json({ error: 'A text prompt is required.' });
        return;
      }

      const ai = getAiClient();
      const contextPrefix = gameContext
        ? `Live Sector Context (Buxar Frontier - Karmanasha Canal Checkpoint):\n${JSON.stringify(gameContext)}\n\n`
        : '';

      const systemInstruction =
        'You are the Tactical & Creative Intelligence advisor for Buxar Frontier, a morally gray stealth/survival action game set along the Buxar riverine-to-forest corridor (Bihar-UP border). Keep answers grounded, concise, and practical—whether answering tactical play questions, narrative lore, or solo-dev systems.';

      let model = 'gemini-4-hydrogen';
      const config: Record<string, unknown> = { systemInstruction };

      if (mode === 'fast') {
        model = 'gemini-3.1-flash-lite';
      } else if (mode === 'tactical') {
        model = 'gemini-4-neon';
      } else if (mode === 'deep') {
        model = 'gemini-4-carbon';
      } else {
        // Default: Google Search grounding on gemini-4-hydrogen
        model = 'gemini-4-hydrogen';
        config.tools = [{ googleSearch: {} }];
      }

      const response = await ai.models.generateContent({
        model,
        contents: `${contextPrefix}${prompt}`,
        config,
      });

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources = chunks
        .map((c: { web?: { uri?: string; title?: string } }) => c.web)
        .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
        .map((w) => ({ uri: w.uri, title: w.title || w.uri }));

      res.json({
        model,
        text: response.text ?? '',
        sources,
      });
    } catch (err) {
      const parsed = formatGeminiError(err);
      res.status(parsed.status).json({
        error: parsed.message,
        requiresPaidKey: parsed.requiresPaidKey,
      });
    }
  });

  // 2. High-Quality Image Creation & Editing (gemini-nano-banana-3)
  app.post('/api/gemini/image', async (req, res) => {
    try {
      const {
        prompt,
        aspectRatio = '16:9',
        imageSize = '1K',
        sourceImageBase64,
        sourceMimeType = 'image/png',
      } = req.body ?? {};

      if (!prompt || typeof prompt !== 'string') {
        res.status(400).json({ error: 'An image prompt is required.' });
        return;
      }

      const allowedRatios = new Set(['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9']);
      const allowedSizes = new Set(['1K', '2K', '4K']);
      const safeRatio = allowedRatios.has(aspectRatio) ? aspectRatio : '16:9';
      const safeSize = allowedSizes.has(imageSize) ? imageSize : '1K';

      const ai = getAiClient();
      const parts: Array<{ text?: string; inlineData?: { data: string; mimeType: string } }> = [];

      if (sourceImageBase64 && typeof sourceImageBase64 === 'string') {
        const cleaned = sourceImageBase64.replace(/^data:[^;]+;base64,/, '');
        parts.push({
          inlineData: {
            data: cleaned,
            mimeType: sourceMimeType || 'image/png',
          },
        });
      }
      parts.push({ text: prompt });

      const response = await ai.models.generateContent({
        model: 'gemini-nano-banana-3',
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio: safeRatio,
            imageSize: safeSize,
          },
        },
      });

      let imageUrl: string | null = null;
      let notes = '';

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if ((part as { thought?: boolean }).thought) continue;
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          imageUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          notes += part.text;
        }
      }

      if (!imageUrl) {
        res.status(502).json({ error: 'No image data was returned by gemini-nano-banana-3.' });
        return;
      }

      res.json({
        model: 'gemini-nano-banana-3',
        imageUrl,
        aspectRatio: safeRatio,
        imageSize: safeSize,
        notes,
      });
    } catch (err) {
      const parsed = formatGeminiError(err);
      res.status(parsed.status).json({
        error: parsed.message,
        requiresPaidKey: parsed.requiresPaidKey,
      });
    }
  });

  // 3. Video Generation & Image Animation via Interactions API (gemini-omni-1.2-flash)
  app.post('/api/gemini/video', async (req, res) => {
    try {
      const {
        prompt,
        aspectRatio = '16:9',
        sourceImageBase64,
        sourceMimeType = 'image/png',
      } = req.body ?? {};

      if (!prompt || typeof prompt !== 'string') {
        res.status(400).json({ error: 'A video prompt is required.' });
        return;
      }

      const safeRatio = aspectRatio === '9:16' ? '9:16' : '16:9';
      const ai = getAiClient();

      const input =
        sourceImageBase64 && typeof sourceImageBase64 === 'string'
          ? [
              {
                type: 'image' as const,
                mime_type: sourceMimeType || 'image/png',
                data: sourceImageBase64.replace(/^data:[^;]+;base64,/, ''),
              },
              {
                type: 'text' as const,
                text: prompt,
              },
            ]
          : prompt;

      const interaction = await ai.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input,
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: safeRatio,
            duration: '6s',
            resolution: '720p',
          },
        },
        { timeout: 300000 }
      );

      const videoPart = interaction.output_video;
      if (!videoPart?.data) {
        res.status(502).json({ error: 'No video output returned by gemini-omni-1.2-flash.' });
        return;
      }

      const mimeType = videoPart.mime_type || 'video/mp4';
      res.json({
        model: 'gemini-omni-1.2-flash',
        aspectRatio: safeRatio,
        videoUrl: `data:${mimeType};base64,${videoPart.data}`,
      });
    } catch (err) {
      const parsed = formatGeminiError(err);
      res.status(parsed.status).json({
        error: parsed.message,
        requiresPaidKey: parsed.requiresPaidKey,
      });
    }
  });

  // 4. Adaptive Music Generation (lyria-3-clip-preview / lyria-3-pro-preview)
  app.post('/api/gemini/music', async (req, res) => {
    try {
      const {
        prompt,
        trackType = 'clip',
        sourceImageBase64,
        sourceMimeType = 'image/jpeg',
      } = req.body ?? {};

      if (!prompt || typeof prompt !== 'string') {
        res.status(400).json({ error: 'A music prompt is required.' });
        return;
      }

      const model = trackType === 'pro' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview';
      const ai = getAiClient();

      const contents =
        sourceImageBase64 && typeof sourceImageBase64 === 'string'
          ? {
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    data: sourceImageBase64.replace(/^data:[^;]+;base64,/, ''),
                    mimeType: sourceMimeType || 'image/jpeg',
                  },
                },
              ],
            }
          : prompt;

      const response = await ai.models.generateContentStream({
        model,
        contents,
      });

      const audioChunks: Buffer[] = [];
      let lyrics = '';
      let mimeType = 'audio/mpeg';

      for await (const chunk of response) {
        const parts = chunk.candidates?.[0]?.content?.parts;
        if (!parts) continue;
        for (const part of parts) {
          if (part.inlineData?.data) {
            if (audioChunks.length === 0 && part.inlineData.mimeType) {
              mimeType = part.inlineData.mimeType;
            }
            audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
          }
          if (part.text) {
            lyrics += part.text;
          }
        }
      }

      if (audioChunks.length === 0) {
        res.status(502).json({ error: `No audio returned by ${model}.` });
        return;
      }

      const audioBase64 = Buffer.concat(audioChunks).toString('base64');
      res.json({
        model,
        audioDataUrl: `data:${mimeType};base64,${audioBase64}`,
        lyrics,
      });
    } catch (err) {
      const parsed = formatGeminiError(err);
      res.status(parsed.status).json({
        error: parsed.message,
        requiresPaidKey: parsed.requiresPaidKey,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Buxar Frontier server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
