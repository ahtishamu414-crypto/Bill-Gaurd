import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { ASSISTANT_TOOL_DEFINITIONS, executeEngineTool } from './engineTools.js';
import authRoutes from './authRoutes.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);
const LLM_BASE_URL = (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
const LLM_API_KEY = process.env.LLM_API_KEY || '';
const LLM_MODEL = process.env.LLM_MODEL || 'gpt-4o-mini';
const LLM_VISION_MODEL = process.env.LLM_VISION_MODEL || LLM_MODEL;

app.use(cors());
app.set('trust proxy', 1); // Correct client IPs (and rate-limit keys) behind Vercel's proxy
app.use(express.json({ limit: '5mb' }));

// Handle >5MB payload errors cleanly
app.use((err, _req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Image payload exceeds 5MB limit.', fallback: true });
  }
  return next(err);
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please wait a moment.' },
});

app.use('/api', apiLimiter);
app.use('/api/auth', authRoutes);

const VisionBillSchema = z.object({
  disco: z.string().min(2),
  units: z.number().nonnegative(),
  previousReading: z.number().nonnegative(),
  currentReading: z.number().nonnegative(),
  billAmount: z.number().nonnegative(),
  arrears: z.number().nonnegative().default(0),
  dueDate: z.string().default(''),
  tariffCategory: z.string().default('A-1a(01)'),
  confidence: z.number().min(0).max(1),
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, llmConfigured: Boolean(LLM_API_KEY) });
});

app.post('/api/scan-bill', async (req, res) => {
  const { imageBase64, mimeType = 'image/jpeg', mode = 'bill' } = req.body || {};
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    return res.status(400).json({ error: 'Missing imageBase64 payload', fallback: true });
  }

  // Verify raw base64 size <= 5MB
  const approxBytes = Math.ceil((imageBase64.length * 3) / 4);
  if (approxBytes > 5 * 1024 * 1024) {
    return res.status(413).json({ error: 'Image exceeds 5MB limit', fallback: true });
  }

  if (!LLM_API_KEY) {
    return res.status(503).json({ error: 'LLM_API_KEY not configured on server', fallback: true });
  }

  try {
    const response = await fetch(`${LLM_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model: LLM_VISION_MODEL,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              mode === 'meter'
                ? 'You read Pakistani digital/analog electricity meter photos. Return STRICT JSON only with keys: disco ("LESCO"), units (0), previousReading (0), currentReading (number shown on meter kWh display), billAmount (0), arrears (0), dueDate (""), tariffCategory ("A-1a(01)"), confidence (0 to 1).'
                : 'You extract Pakistani electricity bill data. Return STRICT JSON only with keys: disco (one of LESCO, IESCO, K-Electric, MEPCO, FESCO, GEPCO), units (number), previousReading (number), currentReading (number), billAmount (number in PKR), arrears (number), dueDate (YYYY-MM-DD or string), tariffCategory (string), confidence (0 to 1).',
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Extract the electricity bill fields as strict JSON.' },
              {
                type: 'image_url',
                image_url: { url: `data:${mimeType};base64,${imageBase64}` },
              },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      return res.status(502).json({ error: `Vision API error ${response.status}`, fallback: true });
    }

    const payload = await response.json();
    const rawContent = payload?.choices?.[0]?.message?.content;
    if (!rawContent) {
      return res.status(502).json({ error: 'Empty vision response', fallback: true });
    }

    const parsed = JSON.parse(rawContent);
    const validated = VisionBillSchema.safeParse(parsed);
    if (!validated.success) {
      return res.status(422).json({ error: 'Vision JSON failed schema validation', fallback: true });
    }

    return res.json({ ok: true, data: validated.data });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Scan failed', fallback: true });
  }
});

app.post('/api/assistant', async (req, res) => {
  const { message, lang = 'en', context = {} } = req.body || {};
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Missing message' });
  }

  if (!LLM_API_KEY) {
    return res.status(503).json({ error: 'LLM_API_KEY not configured on server', fallback: true });
  }

  try {
    const systemPrompt = `You are GridWise AI, a Pakistani energy & solar advisor.
User context: city=${context.city || 'Lahore'}, provider=${context.provider || 'LESCO'}, monthlyUnits=${context.monthlyUnits || 250}, consumerMode=${context.consumerMode || 'residential'}, hasSolar=${Boolean(context.hasSolar)}.
CRITICAL RULE: Never invent electricity bill figures, unit totals, or solar payback numbers. Always call the provided engine tools to compute numbers.
Reply in ${lang === 'ur' ? 'Urdu (اردو)' : 'English'}, concisely and clearly.`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: message },
    ];

    const firstResp = await fetch(`${LLM_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model: LLM_MODEL,
        temperature: 0.2,
        tools: ASSISTANT_TOOL_DEFINITIONS,
        tool_choice: 'auto',
        messages,
      }),
    });

    if (!firstResp.ok) {
      return res.status(502).json({ error: `LLM API error ${firstResp.status}`, fallback: true });
    }

    const firstData = await firstResp.json();
    const assistantMsg = firstData?.choices?.[0]?.message;
    if (!assistantMsg) {
      return res.status(502).json({ error: 'Empty LLM response', fallback: true });
    }

    const executedTools = [];
    if (Array.isArray(assistantMsg.tool_calls) && assistantMsg.tool_calls.length > 0) {
      messages.push(assistantMsg);

      for (const tc of assistantMsg.tool_calls) {
        const fnName = tc.function?.name;
        let args = {};
        try {
          args = JSON.parse(tc.function?.arguments || '{}');
        } catch {
          args = {};
        }
        const result = executeEngineTool(fnName, args, context);
        executedTools.push({ name: fnName, args, result });
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(result),
        });
      }

      const secondResp = await fetch(`${LLM_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${LLM_API_KEY}`,
        },
        body: JSON.stringify({
          model: LLM_MODEL,
          temperature: 0.2,
          messages,
        }),
      });

      if (!secondResp.ok) {
        return res.status(502).json({ error: 'LLM synthesis failed', fallback: true });
      }
      const secondData = await secondResp.json();
      const finalReply = secondData?.choices?.[0]?.message?.content || '';
      return res.json({
        ok: true,
        reply: finalReply,
        toolCalls: executedTools,
        engineGrounded: true,
      });
    }

    return res.json({
      ok: true,
      reply: assistantMsg.content || '',
      toolCalls: [],
      engineGrounded: false,
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Assistant failed', fallback: true });
  }
});

app.post('/api/alerts/whatsapp', async (req, res) => {
  const { phone, message } = req.body || {};
  if (!phone || !message) {
    return res.status(400).json({ error: 'Missing phone or message', fallback: true });
  }

  const waToken = process.env.WHATSAPP_TOKEN || '';
  const waPhoneId = process.env.WHATSAPP_PHONE_ID || '';

  if (!waToken || !waPhoneId) {
    return res.status(503).json({
      error: 'WHATSAPP_TOKEN / WHATSAPP_PHONE_ID not configured on server',
      fallback: true,
    });
  }

  try {
    const cleanPhone = String(phone).replace(/[^\d]/g, '');
    const resp = await fetch(`https://graph.facebook.com/v20.0/${waPhoneId}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${waToken}`,
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'text',
        text: { body: String(message).slice(0, 1000) },
      }),
    });

    if (!resp.ok) {
      return res.status(502).json({ error: `WhatsApp API error ${resp.status}`, fallback: true });
    }

    const data = await resp.json();
    return res.json({ ok: true, id: data?.messages?.[0]?.id || 'sent' });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'WhatsApp dispatch failed', fallback: true });
  }
});

// Error handler: the file-based user store is not writable on serverless
// (read-only filesystem), so account writes fail cleanly with 503 instead
// of a cryptic 500. Demo login is client-side and unaffected; Supabase
// auth is the persistent path.
app.use((err, _req, res, _next) => {
  if (err && err.code === 'STORE_UNAVAILABLE') {
    return res.status(503).json({
      error: 'Accounts are not stored on this deployment (serverless filesystem). Use the demo account or connect Supabase.',
      fallback: true,
    });
  }
  return res.status(500).json({ error: err?.message || 'Server error', fallback: true });
});

export default app;

// Local dev only: on Vercel the app is exported as a serverless function
// (see api/index.js) and must not call listen().
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`GridWise AI proxy listening on http://localhost:${PORT}`);
  });
}
