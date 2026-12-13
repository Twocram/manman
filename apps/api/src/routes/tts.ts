import { Elysia, t } from 'elysia';
import { synthesizeChineseSpeech, type SpeechRate } from '../services/tts';

export const ttsRoutes = new Elysia({ prefix: '/api/tts' }).get(
  '/',
  async ({ query, set }) => {
    const text = query.text?.trim();
    if (!text) {
      set.status = 400;
      return { error: 'Missing text parameter' };
    }
    const rate: SpeechRate = query.rate === 'slow' ? 'slow' : 'normal';

    try {
      const { buffer, cached } = await synthesizeChineseSpeech(text, rate);
      return new Response(new Uint8Array(buffer).buffer, {
        status: 200,
        headers: {
          'Content-Type': 'audio/mpeg',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-TTS-Cache': cached ? 'HIT' : 'MISS',
        },
      });
    } catch (err) {
      console.warn('[TTS] Online TTS unavailable, client should fallback:', err);
      set.status = 503;
      return {
        error: 'TTS_UNAVAILABLE',
        message: 'Серверная озвучка временно недоступна, используется голос устройства',
      };
    }
  },
  {
    query: t.Object({
      text: t.String(),
      rate: t.Optional(t.String()),
    }),
  }
);
