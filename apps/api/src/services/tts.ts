import { createHash } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { resolveDataPath } from '../db/schema';

const AUDIO_DIR = resolveDataPath(process.env.AUDIO_CACHE_DIR, 'data/audio');
mkdirSync(AUDIO_DIR, { recursive: true });

export type SpeechRate = 'normal' | 'slow';

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function fetchMp3(url: string, timeoutMs = 5000): Promise<Uint8Array> {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const contentType = res.headers.get('content-type') || '';
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength < 512 || (contentType && !contentType.includes('audio'))) {
    throw new Error(`Invalid audio response (${contentType}, ${bytes.byteLength} bytes)`);
  }
  return bytes;
}

async function fetchFromProviders(text: string): Promise<{ buffer: Uint8Array; provider: string }> {
  const encoded = encodeURIComponent(text);

  // 1. NetEase Youdao Chinese Dictionary TTS (native Mandarin pronunciation, works from RU VPS)
  // 2. Google Translate TTS fallback
  const providers = [
    {
      name: 'youdao',
      url: `https://dict.youdao.com/dictvoice?le=zh&audio=${encoded}`,
    },
    {
      name: 'google',
      url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=zh-CN&client=gtx&q=${encoded}`,
    },
  ];

  const errors: string[] = [];
  for (const p of providers) {
    try {
      const buffer = await fetchMp3(p.url);
      return { buffer, provider: p.name };
    } catch (err) {
      errors.push(`${p.name}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  throw new Error(`All TTS providers failed (${errors.join('; ')})`);
}

export async function synthesizeChineseSpeech(
  text: string,
  _rate: SpeechRate = 'normal'
): Promise<{ buffer: Uint8Array; cached: boolean }> {
  const normalized = text.trim().slice(0, 180);
  if (!normalized) {
    throw new Error('Empty text');
  }

  const hash = createHash('sha256').update(`zh-v2|${normalized}`).digest('hex');
  const filePath = join(AUDIO_DIR, `${hash}.mp3`);

  if (existsSync(filePath)) {
    const file = Bun.file(filePath);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.byteLength > 512) {
      return { buffer: bytes, cached: true };
    }
  }

  const { buffer } = await fetchFromProviders(normalized);
  await Bun.write(filePath, buffer);
  return { buffer, cached: false };
}
