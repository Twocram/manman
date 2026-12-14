import { Elysia, t } from 'elysia';
import { db } from '../db/schema';
import { isPinEnabled } from '../services/auth';

const ALLOWED_KEYS = new Set([
  'daily_goal',
  'tts_engine',
  'speech_rate',
  'theme',
  'show_tone_colors',
  'auto_play_audio',
]);

export const settingsRoutes = new Elysia({ prefix: '/api/settings' })
  .get('/', () => {
    const rows = db
      .query<{ key: string; value: string }, []>('SELECT key, value FROM settings')
      .all();
    const map: Record<string, string> = {};
    for (const r of rows) {
      if (ALLOWED_KEYS.has(r.key)) {
        map[r.key] = r.value;
      }
    }
    return {
      dailyGoal: Number(map.daily_goal ?? 15),
      ttsEngine: (map.tts_engine ?? 'server') as 'server' | 'browser',
      speechRate: (map.speech_rate ?? 'normal') as 'normal' | 'slow',
      theme: (map.theme ?? 'light') as 'light' | 'dark',
      showToneColors: (map.show_tone_colors ?? 'true') === 'true',
      autoPlayAudio: (map.auto_play_audio ?? 'false') === 'true',
      pinEnabled: isPinEnabled(),
    };
  })
  .patch(
    '/',
    ({ body }) => {
      const upsert = db.prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      );

      if (typeof body.dailyGoal === 'number') {
        const clamped = Math.max(5, Math.min(100, Math.round(body.dailyGoal)));
        upsert.run('daily_goal', String(clamped));
      }
      if (body.ttsEngine === 'server' || body.ttsEngine === 'browser') {
        upsert.run('tts_engine', body.ttsEngine);
      }
      if (body.speechRate === 'normal' || body.speechRate === 'slow') {
        upsert.run('speech_rate', body.speechRate);
      }
      if (body.theme === 'light' || body.theme === 'dark') {
        upsert.run('theme', body.theme);
      }
      if (typeof body.showToneColors === 'boolean') {
        upsert.run('show_tone_colors', String(body.showToneColors));
      }
      if (typeof body.autoPlayAudio === 'boolean') {
        upsert.run('auto_play_audio', String(body.autoPlayAudio));
      }

      return { ok: true };
    },
    {
      body: t.Object({
        dailyGoal: t.Optional(t.Number()),
        ttsEngine: t.Optional(t.Union([t.Literal('server'), t.Literal('browser')])),
        speechRate: t.Optional(t.Union([t.Literal('normal'), t.Literal('slow')])),
        theme: t.Optional(t.Union([t.Literal('light'), t.Literal('dark')])),
        showToneColors: t.Optional(t.Boolean()),
        autoPlayAudio: t.Optional(t.Boolean()),
      }),
    }
  );
