import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSessionToken,
  getRedirectUri,
  getSession,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionToken,
} from './server/oauthHelpers.ts';

const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_FIT_SCOPES = [
  'https://www.googleapis.com/auth/fitness.activity.read',
  'https://www.googleapis.com/auth/fitness.activity.write',
  'https://www.googleapis.com/auth/fitness.body.read',
  'https://www.googleapis.com/auth/fitness.body.write',
  'https://www.googleapis.com/auth/fitness.nutrition.write',
].join(' ');

const ai = new GoogleGenAI({
  apiKey: process.env['GEMINI_API_KEY'],
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function sanitizeMimeType(mime: unknown): string {
  const allowed = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
  if (typeof mime === 'string' && allowed.has(mime.toLowerCase())) {
    return mime.toLowerCase() === 'image/jpg' ? 'image/jpeg' : mime.toLowerCase();
  }
  return 'image/jpeg';
}

function getFitActivityType(category: string): number {
  switch (category) {
    case 'cardio':
      return 8; // Running
    case 'strength':
      return 97; // Weightlifting
    case 'flexibility':
      return 100; // Yoga
    case 'sports':
      return 9; // Aerobics / sports
    case 'walking':
    default:
      return 7; // Walking
  }
}

// ---------- Gemini AI: Analyze Food Photo ----------
app.post('/api/analyze-food', async (req, res) => {
  if (!process.env['GEMINI_API_KEY']) {
    res.status(500).json({
      error: 'Kunci API Gemini belum dikonfigurasi pada Settings > Secrets.',
    });
    return;
  }

  const { imageBase64, mimeType, note } = req.body ?? {};
  if (typeof imageBase64 !== 'string' || imageBase64.length < 32) {
    res.status(400).json({ error: 'Imej makanan tidak sah atau kosong.' });
    return;
  }

  const cleanBase64 = imageBase64.includes(',')
    ? imageBase64.split(',')[1]
    : imageBase64;
  const safeMime = sanitizeMimeType(mimeType);
  const userNote = typeof note === 'string' ? note.slice(0, 200).trim() : '';

  try {
    const prompt = [
      'Analisis foto makanan ini untuk tujuan penjejakan diet harian.',
      'Anggarkan nama hidangan (dalam Bahasa Melayu/Indonesia yang semula jadi), saiz hidangan, jumlah kalori (kcal), protein (g), karbohidrat (g), lemak (g), dan serat (g).',
      'Berikan juga penilaian keseimbangan gizi ringkas serta 2-3 cadangan penambahbaikan praktikal supaya lebih sihat dan seimbang.',
      userNote ? `Nota tambahan pengguna tentang saiz/bahan: "${userNote}".` : '',
      'Pastikan semua angka realistik dan positif.',
    ]
      .filter(Boolean)
      .join(' ');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Anda ialah pakar pemakanan bertauliah untuk pengguna Malaysia dan Indonesia. Berikan anggaran kalori dan makronutrien yang tepat, jujur, serta nasihat gizi seimbang dalam Bahasa Melayu yang ringkas dan jelas.',
      input: [
        {
          type: 'image',
          mime_type: safeMime,
          data: cleanBase64,
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            foodName: { type: 'string' },
            portion: { type: 'string' },
            calories: { type: 'integer' },
            protein: { type: 'number' },
            carbs: { type: 'number' },
            fat: { type: 'number' },
            fiber: { type: 'number' },
            confidence: { type: 'string', enum: ['tinggi', 'sederhana', 'rendah'] },
            balanceRating: {
              type: 'string',
              enum: ['seimbang', 'sederhana', 'perlu_diperbaiki'],
            },
            assessment: { type: 'string' },
            tips: {
              type: 'array',
              items: { type: 'string' },
            },
            detectedItems: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  item: { type: 'string' },
                  estimatedCalories: { type: 'integer' },
                },
                required: ['item', 'estimatedCalories'],
              },
            },
          },
          required: [
            'foodName',
            'portion',
            'calories',
            'protein',
            'carbs',
            'fat',
            'fiber',
            'confidence',
            'balanceRating',
            'assessment',
            'tips',
            'detectedItems',
          ],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(500).json({ error: 'Tiada keputusan analisis diterima daripada pelayan.' });
      return;
    }

    const parsed = JSON.parse(raw);
    res.json(parsed);
  } catch (err) {
    console.error('Analyze food error:', err);
    const msg = err instanceof Error ? err.message : 'Gagal menganalisis imej makanan.';
    res.status(500).json({ error: msg });
  }
});

// ---------- Gemini AI: Balanced Meal Recommendations ----------
app.post('/api/recommend-meals', async (req, res) => {
  if (!process.env['GEMINI_API_KEY']) {
    res.status(500).json({
      error: 'Kunci API Gemini belum dikonfigurasi pada Settings > Secrets.',
    });
    return;
  }

  const {
    remainingCalories,
    dailyTarget,
    goal,
    mealFocus,
    preferences,
    recentMeals,
  } = req.body ?? {};

  const targetCal =
    typeof dailyTarget === 'number' && Number.isFinite(dailyTarget)
      ? Math.max(1000, Math.min(5000, Math.round(dailyTarget)))
      : 1800;
  const remCal =
    typeof remainingCalories === 'number' && Number.isFinite(remainingCalories)
      ? Math.max(150, Math.min(3500, Math.round(remainingCalories)))
      : 600;
  const goalLabel =
    goal === 'lose'
      ? 'menurunkan berat badan'
      : goal === 'gain'
        ? 'menambah berat/otot'
        : 'mengekalkan berat badan ideal';
  const focusLabel =
    mealFocus === 'breakfast'
      ? 'sarapan'
      : mealFocus === 'lunch'
        ? 'makan tengah hari'
        : mealFocus === 'dinner'
          ? 'makan malam'
          : mealFocus === 'snack'
            ? 'snek sihat'
            : 'pelbagai waktu makan hari ini';
  const prefStr = typeof preferences === 'string' ? preferences.slice(0, 200).trim() : '';
  const recentStr = Array.isArray(recentMeals)
    ? recentMeals.slice(0, 10).map(String).join(', ')
    : '';

  try {
    const prompt = [
      `Cadangkan 4 menu makanan harian berkhasiat & gizi seimbang (konsep Suku-Suku Separuh / isi piringku) sesuai citarasa tempatan Malaysia dan Indonesia.`,
      `Sasaran kalori harian pengguna: ${targetCal} kcal. Baki kalori hari ini: ${remCal} kcal.`,
      `Matlamat pengguna: ${goalLabel}. Fokus cadangan: ${focusLabel}.`,
      prefStr ? `Keutamaan/pantang makan: ${prefStr}.` : '',
      recentStr ? `Makanan yang telah diambil hari ini: ${recentStr}.` : '',
      'Berikan gabungan protein berkualiti, karbohidrat kompleks, lemak sihat, dan serat sayur/buah.',
    ]
      .filter(Boolean)
      .join(' ');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Anda ialah pakar diet tempatan Malaysia dan Indonesia. Cadangkan menu makanan sebenar yang mudah didapati atau dimasak di rumah dengan anggaran kalori dan makronutrien yang seimbang.',
      input: prompt,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            suggestions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  mealType: {
                    type: 'string',
                    enum: ['breakfast', 'lunch', 'dinner', 'snack'],
                  },
                  portion: { type: 'string' },
                  calories: { type: 'integer' },
                  protein: { type: 'number' },
                  carbs: { type: 'number' },
                  fat: { type: 'number' },
                  fiber: { type: 'number' },
                  whyBalanced: { type: 'string' },
                  keyIngredients: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                },
                required: [
                  'name',
                  'mealType',
                  'portion',
                  'calories',
                  'protein',
                  'carbs',
                  'fat',
                  'fiber',
                  'whyBalanced',
                  'keyIngredients',
                ],
              },
            },
          },
          required: ['summary', 'suggestions'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(500).json({ error: 'Tiada cadangan makanan diterima.' });
      return;
    }

    res.json(JSON.parse(raw));
  } catch (err) {
    console.error('Recommend meals error:', err);
    const msg = err instanceof Error ? err.message : 'Gagal menjana cadangan makanan.';
    res.status(500).json({ error: msg });
  }
});

// ---------- Google Fit OAuth 2.0 Flow ----------
app.get('/api/google-fit/auth/url', (_req, res) => {
  const clientId = process.env['GOOGLE_FIT_CLIENT_ID'];
  const clientSecret = process.env['GOOGLE_FIT_CLIENT_SECRET'];
  if (!clientId || !clientSecret) {
    res.status(400).json({
      configured: false,
      error:
        'GOOGLE_FIT_CLIENT_ID dan GOOGLE_FIT_CLIENT_SECRET belum ditetapkan dalam Settings > Secrets.',
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: GOOGLE_FIT_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    state,
  });

  res.json({ url: `${GOOGLE_AUTHORIZE_URL}?${params.toString()}` });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, error || 'Pengesahan OAuth tidak sah'));
    return;
  }

  try {
    const tokenResp = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: process.env['GOOGLE_FIT_CLIENT_ID'] || '',
        client_secret: process.env['GOOGLE_FIT_CLIENT_SECRET'] || '',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSessionToken(sessionId, tokenData.access_token, tokenData.refresh_token);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('Google Fit OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Gagal menukar token Google Fit'));
  }
});

app.get('/api/google-fit/status', (req, res) => {
  const configured = Boolean(
    process.env['GOOGLE_FIT_CLIENT_ID'] && process.env['GOOGLE_FIT_CLIENT_SECRET'],
  );
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  res.json({
    configured,
    connected: Boolean(session?.accessToken),
  });
});

app.post('/api/google-fit/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Asal permintaan tidak dibenarkan.' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSessionToken(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

app.post('/api/google-fit/sync', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Asal permintaan tidak dibenarkan.' });
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  if (!session?.accessToken) {
    res.status(401).json({ error: 'Sila sambungkan akaun Google Fit terlebih dahulu.' });
    return;
  }

  const now = Date.now();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

  try {
    const aggResp = await fetch(
      'https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          aggregateBy: [
            { dataTypeName: 'com.google.step_count.delta' },
            { dataTypeName: 'com.google.calories.expended' },
            { dataTypeName: 'com.google.active_minutes' },
          ],
          bucketByTime: { durationMillis: Math.max(60000, now - startOfDay.getTime()) },
          startTimeMillis: startOfDay.getTime(),
          endTimeMillis: now,
        }),
      },
    );

    if (aggResp.status === 401) {
      deleteSessionToken(sid);
      res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
      res.status(401).json({ error: 'Sesi Google Fit telah tamat tempoh. Sila sambung semula.' });
      return;
    }

    if (!aggResp.ok) {
      const errText = await aggResp.text();
      console.error('Google Fit aggregate error:', aggResp.status, errText);
      res.status(aggResp.status).json({
        error: 'Gagal membaca data daripada Google Fit.',
      });
      return;
    }

    const aggData = (await aggResp.json()) as {
      bucket?: Array<{
        dataset?: Array<{
          point?: Array<{ value?: Array<{ intVal?: number; fpVal?: number }> }>;
        }>;
      }>;
    };

    let steps = 0;
    let caloriesExpended = 0;
    let activeMinutes = 0;

    for (const bucket of aggData.bucket ?? []) {
      const datasets = bucket.dataset ?? [];
      for (const pt of datasets[0]?.point ?? []) {
        steps += pt.value?.[0]?.intVal ?? 0;
      }
      for (const pt of datasets[1]?.point ?? []) {
        caloriesExpended += pt.value?.[0]?.fpVal ?? 0;
      }
      for (const pt of datasets[2]?.point ?? []) {
        activeMinutes += pt.value?.[0]?.intVal ?? 0;
      }
    }

    // Fetch latest weight over past 7 days
    let latestWeightKg: number | null = null;
    const weightResp = await fetch(
      'https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          aggregateBy: [{ dataTypeName: 'com.google.weight' }],
          bucketByTime: { durationMillis: 7 * 24 * 60 * 60 * 1000 },
          startTimeMillis: sevenDaysAgo,
          endTimeMillis: now,
        }),
      },
    );

    if (weightResp.ok) {
      const weightData = (await weightResp.json()) as {
        bucket?: Array<{
          dataset?: Array<{
            point?: Array<{ value?: Array<{ fpVal?: number }> }>;
          }>;
        }>;
      };
      const pts = weightData.bucket?.[0]?.dataset?.[0]?.point ?? [];
      if (pts.length > 0) {
        const last = pts[pts.length - 1];
        const val = last.value?.[0]?.fpVal;
        if (typeof val === 'number' && val > 0) {
          latestWeightKg = Math.round(val * 10) / 10;
        }
      }
    }

    res.json({
      steps: Math.round(steps),
      caloriesExpended: Math.round(caloriesExpended),
      activeMinutes: Math.round(activeMinutes),
      latestWeightKg,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Google Fit sync error:', err);
    res.status(500).json({ error: 'Ralat rangkaian semasa menyegerakkan Google Fit.' });
  }
});

app.post('/api/google-fit/push-workout', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Asal permintaan tidak dibenarkan.' });
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  if (!session?.accessToken) {
    res.status(401).json({ error: 'Sila sambungkan akaun Google Fit terlebih dahulu.' });
    return;
  }

  const { id, title, category, durationMin, date, scheduledTime } = req.body ?? {};
  if (typeof title !== 'string' || typeof durationMin !== 'number' || typeof date !== 'string') {
    res.status(400).json({ error: 'Maklumat senaman tidak lengkap.' });
    return;
  }

  const timePart = typeof scheduledTime === 'string' && /^\d{2}:\d{2}$/.test(scheduledTime)
    ? scheduledTime
    : '08:00';
  const startMs = new Date(`${date}T${timePart}:00`).getTime();
  const endMs = startMs + Math.max(1, durationMin) * 60 * 1000;
  const sessionId = `wanieydietss-${String(id || crypto.randomUUID()).replace(/[^a-zA-Z0-9_-]/g, '')}`;

  try {
    const putResp = await fetch(
      `https://www.googleapis.com/fitness/v1/users/me/sessions/${sessionId}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: sessionId,
          name: title.slice(0, 100),
          description: `Direkod melalui WanieyDietss (${durationMin} min)`,
          startTimeMillis: String(startMs),
          endTimeMillis: String(endMs),
          activityType: getFitActivityType(String(category || 'walking')),
        }),
      },
    );

    if (putResp.status === 401) {
      deleteSessionToken(sid);
      res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
      res.status(401).json({ error: 'Sesi Google Fit tamat tempoh. Sila sambung semula.' });
      return;
    }

    if (!putResp.ok) {
      const errText = await putResp.text();
      console.error('Google Fit push workout error:', putResp.status, errText);
      res.status(putResp.status).json({ error: 'Gagal menghantar sesi senaman ke Google Fit.' });
      return;
    }

    res.json({ ok: true, sessionId });
  } catch (err) {
    console.error('Google Fit push error:', err);
    res.status(500).json({ error: 'Ralat rangkaian semasa menghantar data ke Google Fit.' });
  }
});

// ---------- PWA Manifest & Service Worker (explicit headers for PWABuilder & browsers) ----------
app.get(['/manifest.webmanifest', '/manifest.json'], (_req, res) => {
  const candidates = [
    path.resolve('dist/manifest.webmanifest'),
    path.resolve('public/manifest.webmanifest'),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    res.status(404).json({ error: 'Manifest not found' });
    return;
  }
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(filePath);
});

app.get('/sw.js', (_req, res) => {
  const candidates = [
    path.resolve('dist/sw.js'),
    path.resolve('public/sw.js'),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    res.status(404).send('// Service worker not found');
    return;
  }
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Service-Worker-Allowed', '/');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(filePath);
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`WanieyDietss server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
