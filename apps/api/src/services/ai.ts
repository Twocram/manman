import { db } from '../db/schema';

export interface ExtractedWord {
  hanzi: string;
  pinyin: string;
  translation: string;
  radicals: string;
  mnemonic: string;
  example_zh: string;
  example_pinyin: string;
  example_ru: string;
  alreadyExists?: boolean;
}

const DEFAULT_BASE_URL = 'https://api.groq.com/openai/v1';
const DEFAULT_VISION_MODEL = 'meta-llama/llama-4-scout-17b-16e-instruct';
const DEFAULT_DAILY_LIMIT = 20;

export function getAiConfig() {
  const apiKey = (process.env.AI_API_KEY || process.env.GROQ_API_KEY || '').trim();
  const baseUrl = (process.env.AI_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const visionModel = (process.env.AI_VISION_MODEL || DEFAULT_VISION_MODEL).trim();
  const dailyLimit = Math.max(1, Number(process.env.AI_DAILY_LIMIT || DEFAULT_DAILY_LIMIT));

  return {
    configured: apiKey.length > 0,
    apiKey,
    baseUrl,
    visionModel,
    dailyLimit,
  };
}

function getTodayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getAiQuota(feature = 'photo_scan') {
  const cfg = getAiConfig();
  const today = getTodayDateStr();
  const row = db
    .query<{ count: number }, [string, string]>(
      'SELECT count FROM ai_usage WHERE date = ? AND feature = ?'
    )
    .get(today, feature);

  const usedToday = row?.count ?? 0;
  return {
    configured: cfg.configured,
    model: cfg.visionModel,
    dailyLimit: cfg.dailyLimit,
    usedToday,
    remainingToday: Math.max(0, cfg.dailyLimit - usedToday),
  };
}

function incrementAiUsage(feature = 'photo_scan') {
  const today = getTodayDateStr();
  db.prepare(
    `
    INSERT INTO ai_usage (date, feature, count)
    VALUES (?, ?, 1)
    ON CONFLICT(date, feature) DO UPDATE SET count = count + 1
    `
  ).run(today, feature);
}

const SYSTEM_PROMPT = `You are a warm, accurate Chinese language tutor helping a Russian-speaking beginner learn Mandarin Chinese.
Analyze the user's photo (it may be a textbook page, vocabulary table, handwritten notes, menu, street sign, or app screenshot) and extract the distinct Chinese words or useful short phrases shown on it.

Rules:
1. Extract between 1 and 20 useful Chinese words/phrases (Simplified Chinese hanzi). Ignore pure English/Russian headings, page numbers, or decorative symbols.
2. If the photo shows a full sentence or sign, break it into useful learner words (1–4 characters each) rather than dumping one giant sentence as a single word.
3. For EVERY word, return:
   - "hanzi": Simplified Chinese characters (no pinyin or punctuation inside)
   - "pinyin": accurate pinyin WITH tone marks (e.g. "kāfēi", "nǐ hǎo")
   - "translation": natural Russian translation (concise, 1–4 words)
   - "radicals": brief key component breakdown in Russian (e.g. "口(рот) + 加 · 口(рот) + 非"), or "" if simple
   - "mnemonic": 1 short, cozy, memorable tip in Russian for a beginner
   - "example_zh": 1 very simple beginner sentence using this word in Simplified Chinese
   - "example_pinyin": pinyin with tone marks for example_zh
   - "example_ru": Russian translation of example_zh
4. Return ONLY valid JSON matching this exact structure:
{
  "words": [
    {
      "hanzi": "...",
      "pinyin": "...",
      "translation": "...",
      "radicals": "...",
      "mnemonic": "...",
      "example_zh": "...",
      "example_pinyin": "...",
      "example_ru": "..."
    }
  ]
}
If no Chinese characters are visible in the photo, return {"words": []}.`;

export async function extractWordsFromPhoto(imageDataUrl: string): Promise<{
  words: ExtractedWord[];
  quota: ReturnType<typeof getAiQuota>;
}> {
  const cfg = getAiConfig();
  if (!cfg.configured) {
    throw new AiError(
      'AI_NOT_CONFIGURED',
      'AI-ключ ещё не настроен на сервере (добавьте AI_API_KEY в .env)',
      503
    );
  }

  const quota = getAiQuota('photo_scan');
  if (quota.remainingToday <= 0) {
    throw new AiError(
      'AI_LIMIT_REACHED',
      `Дневной лимит распознавания фото исчерпан (${quota.dailyLimit} в день). Завтра лимит обновится!`,
      429
    );
  }

  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(imageDataUrl)) {
    throw new AiError('INVALID_IMAGE', 'Нужно изображение в формате JPG, PNG или WebP', 400);
  }

  // ~5 MB base64 cap (~3.7 MB binary, comfortably under Groq's 4 MB base64 image limit)
  if (imageDataUrl.length > 5_200_000) {
    throw new AiError('IMAGE_TOO_LARGE', 'Фото слишком большое — попробуйте другое изображение', 413);
  }

  const response = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: cfg.visionModel,
      temperature: 0.2,
      max_tokens: 3000,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Извлеки китайские слова с этого фото и верни JSON с пиньинем, переводом на русский, ключами, мнемоникой и простым примером для каждого слова.',
            },
            {
              type: 'image_url',
              image_url: { url: imageDataUrl },
            },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(35_000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error('[AI] Vision API error:', response.status, errText.slice(0, 400));
    if (response.status === 429) {
      throw new AiError('UPSTREAM_RATE_LIMIT', 'Groq временно ограничил запросы, попробуйте через минуту', 429);
    }
    throw new AiError('AI_REQUEST_FAILED', 'Не удалось распознать фото, попробуйте ещё раз', 502);
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const rawContent = data.choices?.[0]?.message?.content?.trim() || '';

  let parsed: { words?: unknown[] };
  try {
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawContent);
  } catch {
    console.error('[AI] Failed to parse JSON response:', rawContent.slice(0, 400));
    throw new AiError('AI_PARSE_ERROR', 'ИИ вернул неожиданный ответ, попробуйте ещё раз', 502);
  }

  const rawWords = Array.isArray(parsed.words) ? parsed.words : [];
  const seen = new Set<string>();
  const cleaned: ExtractedWord[] = [];

  for (const item of rawWords) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const hanzi = String(obj.hanzi ?? '').trim();
    const pinyin = String(obj.pinyin ?? '').trim();
    const translation = String(obj.translation ?? '').trim();

    // Must contain at least one Chinese character
    if (!hanzi || !/[\u3400-\u9FFF\uF900-\uFAFF]/.test(hanzi)) continue;
    if (!pinyin || !translation) continue;
    if (seen.has(hanzi)) continue;
    seen.add(hanzi);

    cleaned.push({
      hanzi: hanzi.slice(0, 20),
      pinyin: pinyin.slice(0, 80),
      translation: translation.slice(0, 120),
      radicals: String(obj.radicals ?? '').trim().slice(0, 160),
      mnemonic: String(obj.mnemonic ?? '').trim().slice(0, 260),
      example_zh: String(obj.example_zh ?? '').trim().slice(0, 160),
      example_pinyin: String(obj.example_pinyin ?? '').trim().slice(0, 220),
      example_ru: String(obj.example_ru ?? '').trim().slice(0, 220),
    });
  }

  // Flag words that already exist anywhere in the user's dictionary
  const existingRows = db.query<{ hanzi: string }, []>('SELECT hanzi FROM words').all();
  const existingSet = new Set(existingRows.map((r) => r.hanzi));

  const enriched = cleaned.map((w) => ({
    ...w,
    alreadyExists: existingSet.has(w.hanzi),
  }));

  incrementAiUsage('photo_scan');

  return {
    words: enriched,
    quota: getAiQuota('photo_scan'),
  };
}

export class AiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number
  ) {
    super(message);
  }
}
