import { db } from '../db/schema';

export type AiFeature =
  | 'photo_scan'
  | 'text_import'
  | 'enrich'
  | 'explain'
  | 'pronunciation'
  | 'chat';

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

export interface WordExplanation {
  summary: string;
  usageTip: string;
  commonMistake: string;
  extraExample: {
    zh: string;
    pinyin: string;
    ru: string;
  };
  cached?: boolean;
}

export interface PronunciationResult {
  transcript: string;
  matched: boolean;
  score: number;
  feedback: string;
}

export interface AiChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AiChatReply {
  reply_zh: string;
  reply_pinyin: string;
  reply_ru: string;
  feedback_ru: string | null;
  suggestions: { zh: string; pinyin: string; ru: string }[];
}

const DEFAULT_BASE_URL = 'https://api.groq.com/openai/v1';
const DEFAULT_VISION_MODEL = 'qwen/qwen3.8-27b';
const DEFAULT_CHAT_MODEL = 'qwen/qwen3.8-27b';
const DEFAULT_WHISPER_MODEL = 'whisper-large-v3-turbo';

export function getAiConfig() {
  const apiKey = (process.env.AI_API_KEY || process.env.GROQ_API_KEY || '').trim();
  const baseUrl = (process.env.AI_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const visionModel = (process.env.AI_VISION_MODEL || DEFAULT_VISION_MODEL).trim();
  const chatModel = (process.env.AI_CHAT_MODEL || visionModel || DEFAULT_CHAT_MODEL).trim();
  const whisperModel = (process.env.AI_WHISPER_MODEL || DEFAULT_WHISPER_MODEL).trim();

  return {
    configured: apiKey.length > 0,
    apiKey,
    baseUrl,
    visionModel,
    chatModel,
    whisperModel,
  };
}

function getTodayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getAiStatus() {
  const cfg = getAiConfig();
  return {
    configured: cfg.configured,
    model: cfg.chatModel,
    whisperModel: cfg.whisperModel,
  };
}

function assertAiReady() {
  const cfg = getAiConfig();
  if (!cfg.configured) {
    throw new AiError(
      'AI_NOT_CONFIGURED',
      'AI-ключ ещё не настроен на сервере (добавьте AI_API_KEY в .env)',
      503
    );
  }
  return cfg;
}

function incrementAiUsage(feature: AiFeature) {
  const today = getTodayDateStr();
  db.prepare(
    `
    INSERT INTO ai_usage (date, feature, count)
    VALUES (?, ?, 1)
    ON CONFLICT(date, feature) DO UPDATE SET count = count + 1
    `
  ).run(today, feature);
}

async function callJsonChatCompletion<T>(
  messages: unknown[],
  options: { model: string; maxTokens?: number; temperature?: number; timeoutMs?: number }
): Promise<T> {
  const cfg = getAiConfig();
  const response = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: options.model,
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens ?? 1800,
      response_format: { type: 'json_object' },
      messages,
    }),
    signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error('[AI] Chat API error:', response.status, errText.slice(0, 400));
    if (response.status === 429) {
      throw new AiError('UPSTREAM_RATE_LIMIT', 'Groq временно ограничил запросы, попробуйте через минуту', 429);
    }
    throw new AiError('AI_REQUEST_FAILED', 'Не удалось получить ответ от ИИ, попробуйте ещё раз', 502);
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const rawContent = data.choices?.[0]?.message?.content?.trim() || '';

  try {
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    return JSON.parse(jsonMatch ? jsonMatch[0] : rawContent) as T;
  } catch {
    console.error('[AI] Failed to parse JSON response:', rawContent.slice(0, 400));
    throw new AiError('AI_PARSE_ERROR', 'ИИ вернул неожиданный ответ, попробуйте ещё раз', 502);
  }
}

// ================= 1. PHOTO TO WORDS =================
const PHOTO_SYSTEM_PROMPT = `You are a warm, accurate Chinese language tutor helping a Russian-speaking beginner learn Mandarin Chinese.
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
4. Return ONLY valid JSON: { "words": [ ... ] }.
If no Chinese characters are visible in the photo, return {"words": []}.`;

export async function extractWordsFromPhoto(imageDataUrl: string): Promise<{
  words: ExtractedWord[];
}> {
  const cfg = assertAiReady();

  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(imageDataUrl)) {
    throw new AiError('INVALID_IMAGE', 'Нужно изображение в формате JPG, PNG или WebP', 400);
  }
  if (imageDataUrl.length > 5_200_000) {
    throw new AiError('IMAGE_TOO_LARGE', 'Фото слишком большое — попробуйте другое изображение', 413);
  }

  const parsed = await callJsonChatCompletion<{ words?: unknown[] }>(
    [
      { role: 'system', content: PHOTO_SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'Извлеки китайские слова с этого фото и верни JSON с пиньинем, переводом на русский, ключами, мнемоникой и простым примером для каждого слова.',
          },
          { type: 'image_url', image_url: { url: imageDataUrl } },
        ],
      },
    ],
    { model: cfg.visionModel, maxTokens: 3000, temperature: 0.2, timeoutMs: 35_000 }
  );

  const rawWords = Array.isArray(parsed.words) ? parsed.words : [];
  const seen = new Set<string>();
  const cleaned: ExtractedWord[] = [];

  for (const item of rawWords) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const hanzi = String(obj.hanzi ?? '').trim();
    const pinyin = String(obj.pinyin ?? '').trim();
    const translation = String(obj.translation ?? '').trim();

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

  const existingRows = db.query<{ hanzi: string }, []>('SELECT hanzi FROM words').all();
  const existingSet = new Set(existingRows.map((r) => r.hanzi));

  const enriched = cleaned.map((w) => ({
    ...w,
    alreadyExists: existingSet.has(w.hanzi),
  }));

  incrementAiUsage('photo_scan');

  return {
    words: enriched,
  };
}

// ================= 2. SMART CARD AUTO-FILL (ENRICH) =================
export async function enrichWordInput(input: string): Promise<{
  word: ExtractedWord;
}> {
  const query = input.trim().slice(0, 80);
  if (!query) {
    throw new AiError('EMPTY_INPUT', 'Введите слово по-русски, иероглиф или пиньинь', 400);
  }
  const cfg = assertAiReady();

  const parsed = await callJsonChatCompletion<Record<string, unknown>>(
    [
      {
        role: 'system',
        content: `You are a friendly Mandarin Chinese tutor for a Russian-speaking beginner.
The user will give you a word or short phrase (in Russian, Simplified Chinese hanzi, or pinyin).
Return ONLY valid JSON for the single most natural everyday Simplified Chinese word/phrase matching it:
{
  "hanzi": "Simplified Chinese characters",
  "pinyin": "accurate pinyin WITH tone marks",
  "translation": "concise natural Russian translation",
  "radicals": "brief component breakdown in Russian (e.g. 女(женщина) + 子(ребёнок))",
  "mnemonic": "1 warm, memorable Russian mnemonic for a beginner",
  "example_zh": "1 simple HSK 1-2 example sentence in Simplified Chinese",
  "example_pinyin": "pinyin with tone marks for example_zh",
  "example_ru": "Russian translation of example_zh"
}`,
      },
      { role: 'user', content: `Слово для карточки: "${query}"` },
    ],
    { model: cfg.chatModel, maxTokens: 900, temperature: 0.25 }
  );

  const hanzi = String(parsed.hanzi ?? '').trim();
  const pinyin = String(parsed.pinyin ?? '').trim();
  const translation = String(parsed.translation ?? '').trim();
  if (!hanzi || !pinyin || !translation) {
    throw new AiError('AI_PARSE_ERROR', 'Не удалось подобрать слово, уточните запрос', 502);
  }

  incrementAiUsage('enrich');

  return {
    word: {
      hanzi: hanzi.slice(0, 20),
      pinyin: pinyin.slice(0, 80),
      translation: translation.slice(0, 120),
      radicals: String(parsed.radicals ?? '').trim().slice(0, 160),
      mnemonic: String(parsed.mnemonic ?? '').trim().slice(0, 260),
      example_zh: String(parsed.example_zh ?? '').trim().slice(0, 160),
      example_pinyin: String(parsed.example_pinyin ?? '').trim().slice(0, 220),
      example_ru: String(parsed.example_ru ?? '').trim().slice(0, 220),
    },
  };
}

// ================= 3. EXPLAIN WORD SIMPLY (CACHED IN SQLITE) =================
export async function explainWord(wordId: number): Promise<{
  explanation: WordExplanation;
}> {
  const word = db
    .query<{ id: number; hanzi: string; pinyin: string; translation: string; example_zh: string }, [number]>(
      'SELECT id, hanzi, pinyin, translation, example_zh FROM words WHERE id = ?'
    )
    .get(wordId);

  if (!word) {
    throw new AiError('NOT_FOUND', 'Слово не найдено', 404);
  }

  const cacheKey = `explain:v1:${word.id}:${word.hanzi}`;
  const cachedRow = db
    .query<{ value_json: string }, [string]>('SELECT value_json FROM ai_cache WHERE cache_key = ?')
    .get(cacheKey);

  if (cachedRow) {
    return {
      explanation: { ...(JSON.parse(cachedRow.value_json) as WordExplanation), cached: true },
    };
  }

  const cfg = assertAiReady();

  const parsed = await callJsonChatCompletion<WordExplanation>(
    [
      {
        role: 'system',
        content: `You are a warm, supportive Mandarin Chinese tutor explaining a word simply to a Russian-speaking beginner.
Return ONLY valid JSON in Russian:
{
  "summary": "1-2 простыми предложениями, что это за слово и когда его говорят в живой речи",
  "usageTip": "1 короткий практический совет по грамматике или оттенку значения",
  "commonMistake": "частая путаница новичков (например, с похожим словом или тоном) или мягкий лайфхак",
  "extraExample": {
    "zh": "1 живая короткая фраза уровня HSK 1-2",
    "pinyin": "пиньинь с тонами",
    "ru": "перевод на русский"
  }
}`,
      },
      {
        role: 'user',
        content: `Объясни просто слово: ${word.hanzi} (${word.pinyin}) — ${word.translation}.`,
      },
    ],
    { model: cfg.chatModel, maxTokens: 900, temperature: 0.35 }
  );

  const explanation: WordExplanation = {
    summary: String(parsed.summary ?? '').trim(),
    usageTip: String(parsed.usageTip ?? '').trim(),
    commonMistake: String(parsed.commonMistake ?? '').trim(),
    extraExample: {
      zh: String(parsed.extraExample?.zh ?? '').trim(),
      pinyin: String(parsed.extraExample?.pinyin ?? '').trim(),
      ru: String(parsed.extraExample?.ru ?? '').trim(),
    },
  };

  db.prepare(
    'INSERT OR REPLACE INTO ai_cache (cache_key, value_json) VALUES (?, ?)'
  ).run(cacheKey, JSON.stringify(explanation));

  incrementAiUsage('explain');

  return {
    explanation: { ...explanation, cached: false },
  };
}

// ================= 4. PRONUNCIATION CHECK (GROQ WHISPER) =================
function extractCjkOnly(s: string): string {
  return [...s].filter((ch) => /[\u3400-\u9FFF\uF900-\uFAFF]/.test(ch)).join('');
}

function charSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 100;
  const aChars = [...a];
  const bChars = [...b];
  let matched = 0;
  const pool = [...bChars];
  for (const ch of aChars) {
    const idx = pool.indexOf(ch);
    if (idx !== -1) {
      matched += 1;
      pool.splice(idx, 1);
    }
  }
  const denom = Math.max(aChars.length, bChars.length);
  return Math.round((matched / denom) * 100);
}

export async function transcribeChineseAudio(
  audioFile: File,
  targetHanzi?: string
): Promise<{
  result: PronunciationResult;
}> {
  const cfg = assertAiReady();

  if (audioFile.size === 0 || audioFile.size > 8 * 1024 * 1024) {
    throw new AiError('INVALID_AUDIO', 'Аудиозапись пустая или слишком длинная (макс. 8 МБ)', 400);
  }

  const form = new FormData();
  form.append('file', audioFile, audioFile.name || 'speech.webm');
  form.append('model', cfg.whisperModel);
  form.append('language', 'zh');
  form.append('prompt', '简体中文普通话。');
  form.append('temperature', '0');

  const response = await fetch(`${cfg.baseUrl}/audio/transcriptions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: form,
    signal: AbortSignal.timeout(25_000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error('[AI] Whisper error:', response.status, errText.slice(0, 400));
    if (response.status === 429) {
      throw new AiError('UPSTREAM_RATE_LIMIT', 'Groq временно ограничил запросы, попробуйте через минуту', 429);
    }
    throw new AiError('WHISPER_FAILED', 'Не удалось распознать речь, попробуйте сказать чётче', 502);
  }

  const data = (await response.json()) as { text?: string };
  const transcript = (data.text || '').trim();
  incrementAiUsage('pronunciation');

  if (!targetHanzi || !targetHanzi.trim()) {
    return {
      result: {
        transcript,
        matched: transcript.length > 0,
        score: transcript.length > 0 ? 100 : 0,
        feedback: transcript ? 'Речь распознана!' : 'Не удалось расслышать, попробуйте ещё раз.',
      },
    };
  }

  const targetClean = extractCjkOnly(targetHanzi);
  const heardClean = extractCjkOnly(transcript);
  const score = charSimilarity(targetClean, heardClean);
  const matched = score >= 80 || (targetClean.length > 0 && heardClean.includes(targetClean));

  let feedback: string;
  if (!heardClean) {
    feedback = 'Почти не слышно — поднеси микрофон поближе и скажи чуть громче.';
  } else if (score === 100 || heardClean === targetClean) {
    feedback = 'Идеально! Произношение и тоны считались точно!';
  } else if (matched) {
    feedback = 'Отлично, почти идеально! Слово хорошо узнаётся на слух.';
  } else if (score >= 45) {
    feedback = 'Близко! Послушай озвучку ещё раз на 0.7× и обрати внимание на тон.';
  } else {
    feedback = 'Пока услышалось другое слово — послушай эталон на 0.7× и попробуй снова, не спеша.';
  }

  return {
    result: {
      transcript,
      matched,
      score: matched ? Math.max(score, 90) : score,
      feedback,
    },
  };
}

// ================= 5. INTERACTIVE AI MINI-DIALOGUES =================
const SCENARIO_PROMPTS: Record<string, string> = {
  cafe: 'Уютная кофейня / чайная в Китае: вы дружелюбный бариста, девушка — гостья, заказывает чай, кофе или десерт.',
  greeting: 'Первое знакомство с дружелюбным китайским другом: имя, откуда родом, хобби, изучение китайского.',
  shop: 'Небольшой фруктовый или сувенирный магазин: вы продавец, девушка спрашивает цены, выбирает и покупает.',
  directions: 'На улице в Китае: вы отзывчивый прохожий, девушка спрашивает, как пройти до метро, парка или кафе.',
  free: 'Тёплая свободная беседа с дружелюбным китайским собеседником на повседневные темы (погода, еда, планы, котики).',
};

export async function runAiDialogueTurn(params: {
  scenario: string;
  hskLevel: 1 | 2 | 3;
  history: AiChatTurn[];
  userMessage?: string;
}): Promise<{
  reply: AiChatReply;
}> {
  const cfg = assertAiReady();
  const scenarioDesc = SCENARIO_PROMPTS[params.scenario] || SCENARIO_PROMPTS.free;
  const trimmedHistory = params.history.slice(-10);

  const systemPrompt = `You are a warm, patient Mandarin Chinese conversation partner practicing with a Russian-speaking beginner (target level: HSK ${params.hskLevel}).
Scenario: ${scenarioDesc}

Rules:
1. Keep your Chinese reply VERY short and natural (1–2 simple sentences matching HSK ${params.hskLevel} vocabulary).
2. If the user sent a message (in Chinese, pinyin, or Russian), give gentle, encouraging 1-sentence feedback in Russian in "feedback_ru" (praise if good, or kindly show how to say it naturally in Chinese). If this is the opening message (no user message yet), set "feedback_ru": null.
3. Provide 2–3 short helpful reply suggestions ("suggestions") the beginner can use next.
4. Return ONLY valid JSON:
{
  "reply_zh": "твоя реплика на упрощённом китайском",
  "reply_pinyin": "пиньинь с правильными знаками тонов",
  "reply_ru": "перевод твоей реплики на русский",
  "feedback_ru": "мягкий комментарий на русском по ответу ученицы или null",
  "suggestions": [
    { "zh": "короткий вариант ответа", "pinyin": "пиньинь с тонами", "ru": "перевод" }
  ]
}`;

  const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
    { role: 'system', content: systemPrompt },
  ];

  for (const turn of trimmedHistory) {
    messages.push({ role: turn.role, content: turn.text });
  }

  if (params.userMessage && params.userMessage.trim()) {
    messages.push({ role: 'user', content: params.userMessage.trim().slice(0, 300) });
  } else {
    messages.push({
      role: 'user',
      content: 'Начни сценку с короткого приветствия на китайском (1–2 простых предложения).',
    });
  }

  const parsed = await callJsonChatCompletion<AiChatReply>(messages, {
    model: cfg.chatModel,
    maxTokens: 1000,
    temperature: 0.55,
  });

  const reply: AiChatReply = {
    reply_zh: String(parsed.reply_zh ?? '').trim(),
    reply_pinyin: String(parsed.reply_pinyin ?? '').trim(),
    reply_ru: String(parsed.reply_ru ?? '').trim(),
    feedback_ru: parsed.feedback_ru ? String(parsed.feedback_ru).trim() : null,
    suggestions: Array.isArray(parsed.suggestions)
      ? parsed.suggestions
          .slice(0, 3)
          .map((s) => ({
            zh: String(s?.zh ?? '').trim(),
            pinyin: String(s?.pinyin ?? '').trim(),
            ru: String(s?.ru ?? '').trim(),
          }))
          .filter((s) => s.zh && s.ru)
      : [],
  };

  if (!reply.reply_zh) {
    throw new AiError('AI_PARSE_ERROR', 'Не удалось получить реплику, попробуйте ещё раз', 502);
  }

  incrementAiUsage('chat');

  return {
    reply,
  };
}

// ================= 6. GRADED READER MINI-STORIES =================
export interface GeneratedStory {
  title_zh: string;
  title_pinyin: string;
  title_ru: string;
  sentences: {
    zh: string;
    pinyin: string;
    ru: string;
    tokens: { text: string; pinyin: string; ru: string; isPunctuation?: boolean }[];
  }[];
}

export async function generateGradedStory(params: {
  hskLevel: 1 | 2 | 3;
  topic?: string;
}): Promise<GeneratedStory> {
  const cfg = assertAiReady();

  // Pull up to 10 words she has recently studied or added herself to weave into the story!
  const personalWords = db
    .query<{ hanzi: string; translation: string }, [number]>(
      `SELECT w.hanzi, w.translation
       FROM words w
       LEFT JOIN review_state rs ON rs.word_id = w.id
       WHERE w.is_custom = 1 OR COALESCE(rs.reps, 0) > 0 OR w.hsk_level = ?
       ORDER BY w.is_custom DESC, COALESCE(rs.last_reviewed_at, '') DESC, RANDOM()
       LIMIT 10`
    )
    .all(params.hskLevel);

  const vocabHint = personalWords.map((w) => `${w.hanzi} (${w.translation})`).join(', ');
  const topicText = params.topic ? `Тема: ${params.topic}.` : 'Тема: уютная повседневная мини-история.';

  const parsed = await callJsonChatCompletion<GeneratedStory>(
    [
      {
        role: 'system',
        content: `You are a warm Mandarin Chinese writer creating a cozy graded mini-story for a Russian-speaking beginner at HSK ${params.hskLevel} level.
Rules:
1. Write 4 to 6 short, natural, cozy sentences in Simplified Chinese.
2. Naturally weave in several of the learner's vocabulary words when appropriate.
3. For EVERY sentence, split "zh" completely into sequential "tokens" so joining all token.text equals "zh" exactly!
   - For Chinese word tokens: { "text": "咖啡", "pinyin": "kāfēi", "ru": "кофе" }
   - For punctuation tokens (，。！？): { "text": "。", "pinyin": "", "ru": "", "isPunctuation": true }
4. Return ONLY valid JSON:
{
  "title_zh": "...",
  "title_pinyin": "...",
  "title_ru": "...",
  "sentences": [
    {
      "zh": "...",
      "pinyin": "...",
      "ru": "...",
      "tokens": [ { "text": "...", "pinyin": "...", "ru": "...", "isPunctuation": false } ]
    }
  ]
}`,
      },
      {
        role: 'user',
        content: `${topicText}\nЖелательно использовать часть этих слов ученицы: ${vocabHint || 'базовые слова HSK ' + params.hskLevel}.`,
      },
    ],
    { model: cfg.chatModel, maxTokens: 2800, temperature: 0.65, timeoutMs: 35_000 }
  );

  const sentences = Array.isArray(parsed.sentences)
    ? parsed.sentences
        .map((s) => ({
          zh: String(s?.zh ?? '').trim(),
          pinyin: String(s?.pinyin ?? '').trim(),
          ru: String(s?.ru ?? '').trim(),
          tokens: Array.isArray(s?.tokens)
            ? s.tokens
                .map((t) => ({
                  text: String(t?.text ?? ''),
                  pinyin: String(t?.pinyin ?? '').trim(),
                  ru: String(t?.ru ?? '').trim(),
                  isPunctuation: Boolean(t?.isPunctuation) || /^[，。！？、；：""''（）\s.,!?]+$/.test(String(t?.text ?? '')),
                }))
                .filter((t) => t.text.length > 0)
            : [],
        }))
        .filter((s) => s.zh && s.ru)
    : [];

  if (!parsed.title_zh || sentences.length === 0) {
    throw new AiError('AI_PARSE_ERROR', 'Не удалось составить историю, попробуйте ещё раз', 502);
  }

  incrementAiUsage('chat');

  return {
    title_zh: String(parsed.title_zh).trim(),
    title_pinyin: String(parsed.title_pinyin ?? '').trim(),
    title_ru: String(parsed.title_ru ?? '').trim(),
    sentences,
  };
}

// ================= 7. BULK TEXT LIST IMPORT =================
function parseSimpleTextLines(rawText: string): ExtractedWord[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^#/.test(l))
    .slice(0, 30);

  const out: ExtractedWord[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    const clean = line.replace(/^\d+[.)]\s*/, '').replace(/^[-•*]\s*/, '');
    const parts = clean
      .split(/\t|\s+[—–-]\s+|\s*\|\s*|\s*;\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length < 2) continue;

    const hanziPart = parts.find((p) => /[\u3400-\u9FFF\uF900-\uFAFF]/.test(p));
    if (!hanziPart) continue;
    const hanzi = hanziPart.replace(/[^\u3400-\u9FFF\uF900-\uFAFF]/g, '').slice(0, 20);
    if (!hanzi || seen.has(hanzi)) continue;

    const others = parts.filter((p) => p !== hanziPart);
    const ruPart = others.find((p) => /[а-яА-ЯёЁ]/.test(p)) ?? others[others.length - 1] ?? '';
    const pinyinPart = others.find((p) => p !== ruPart) ?? hanzi;
    if (!ruPart) continue;

    seen.add(hanzi);
    out.push({
      hanzi,
      pinyin: pinyinPart.slice(0, 80),
      translation: ruPart.slice(0, 120),
      radicals: '',
      mnemonic: '',
      example_zh: '',
      example_pinyin: '',
      example_ru: '',
    });
  }

  return out;
}

export async function extractWordsFromText(rawText: string): Promise<{
  words: ExtractedWord[];
  source: 'ai' | 'local';
}> {
  const text = rawText.trim().slice(0, 4000);
  if (!text) {
    throw new AiError('EMPTY_INPUT', 'Вставьте список слов для импорта', 400);
  }

  const existingRows = db.query<{ hanzi: string }, []>('SELECT hanzi FROM words').all();
  const existingSet = new Set(existingRows.map((r) => r.hanzi));

  const status = getAiStatus();
  if (!status.configured) {
    const localWords = parseSimpleTextLines(text).map((w) => ({
      ...w,
      alreadyExists: existingSet.has(w.hanzi),
    }));
    if (localWords.length === 0) {
      throw new AiError(
        'AI_NOT_CONFIGURED',
        'AI не настроен, а строки не похожи на формат «иероглиф - пиньинь - перевод». Разделите колонки тире или табуляцией.',
        400
      );
    }
    return { words: localWords, source: 'local' };
  }

  const cfg = assertAiReady();
  const parsed = await callJsonChatCompletion<{ words?: unknown[] }>(
    [
      {
        role: 'system',
        content: `You are a friendly Mandarin Chinese tutor for a Russian-speaking beginner.
The user pasted a raw vocabulary list from a tutor, textbook, or notes (could be Chinese words, Russian words, pinyin, or mixed lines).
Extract up to 25 unique vocabulary entries (deduplicated) and enrich every word with accurate Simplified Chinese hanzi, tone-marked pinyin, concise natural Russian translation, brief radicals breakdown, a warm 1-sentence beginner mnemonic in Russian, and 1 simple example sentence.
Return ONLY valid JSON:
{
  "words": [
    {
      "hanzi": "草莓",
      "pinyin": "cǎoméi",
      "translation": "клубника",
      "radicals": "艹(трава) + 早 · 艹 + 每",
      "mnemonic": "Оба иероглифа с ключом травы (艹) — ягода, которая растёт на грядке.",
      "example_zh": "我最喜欢吃草莓。",
      "example_pinyin": "Wǒ zuì xǐhuan chī cǎoméi.",
      "example_ru": "Больше всего я люблю есть клубнику."
    }
  ]
}`,
      },
      {
        role: 'user',
        content: `Разбери этот список слов и верни JSON:\n\n${text}`,
      },
    ],
    { model: cfg.chatModel, maxTokens: 3200, temperature: 0.2, timeoutMs: 35_000 }
  );

  const rawWords = Array.isArray(parsed.words) ? parsed.words : [];
  const seen = new Set<string>();
  const cleaned: ExtractedWord[] = [];

  for (const item of rawWords) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const hanzi = String(obj.hanzi ?? '').trim();
    const pinyin = String(obj.pinyin ?? '').trim();
    const translation = String(obj.translation ?? '').trim();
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
      alreadyExists: existingSet.has(hanzi),
    });
  }

  incrementAiUsage('text_import');
  return { words: cleaned, source: 'ai' };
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
