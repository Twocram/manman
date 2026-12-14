import { Elysia, t } from 'elysia';
import { db } from '../db/schema';

export interface DailyPhraseRow {
  id: number;
  zh: string;
  pinyin: string;
  ru: string;
  note: string;
  author: string;
  target_date: string | null;
  is_custom: number;
  created_at: string;
}

function getTodayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function dayIndexFromDate(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Math.floor(Date.UTC(y || 2026, (m || 1) - 1, d || 1) / 86_400_000);
}

export const phrasesRoutes = new Elysia({ prefix: '/api/phrases' })
  .get('/today', () => {
    const today = getTodayDateStr();

    // 1. Custom phrase explicitly scheduled for today
    const scheduled = db
      .query<DailyPhraseRow, [string]>(
        `SELECT * FROM daily_phrases
         WHERE is_custom = 1 AND target_date = ?
         ORDER BY id DESC LIMIT 1`
      )
      .get(today);
    if (scheduled) {
      return { phrase: scheduled };
    }

    // 2. Otherwise rotate deterministically across built-in + unscheduled custom phrases
    const pool = db
      .query<DailyPhraseRow, []>(
        `SELECT * FROM daily_phrases
         WHERE target_date IS NULL OR target_date = ''
         ORDER BY is_custom DESC, id ASC`
      )
      .all();

    if (pool.length === 0) {
      return { phrase: null };
    }

    const idx = Math.abs(dayIndexFromDate(today)) % pool.length;
    return { phrase: pool[idx] };
  })
  .get('/', () => {
    const phrases = db
      .query<DailyPhraseRow, []>(
        'SELECT * FROM daily_phrases ORDER BY is_custom DESC, target_date DESC, id DESC'
      )
      .all();
    return { phrases };
  })
  .post(
    '/',
    ({ body, set }) => {
      const zh = body.zh.trim();
      const pinyin = body.pinyin.trim();
      const ru = body.ru.trim();

      if (!zh || !ru) {
        set.status = 400;
        return { error: 'Укажите фразу на китайском и перевод' };
      }

      const targetDate = body.targetDate?.trim() || null;

      const res = db
        .prepare(
          `INSERT INTO daily_phrases (zh, pinyin, ru, note, author, target_date, is_custom)
           VALUES ($zh, $pinyin, $ru, $note, $author, $target_date, 1)`
        )
        .run({
          $zh: zh.slice(0, 140),
          $pinyin: pinyin.slice(0, 200),
          $ru: ru.slice(0, 220),
          $note: (body.note ?? '').trim().slice(0, 260),
          $author: (body.author ?? '').trim().slice(0, 60),
          $target_date: targetDate,
        });

      const created = db
        .query<DailyPhraseRow, [number]>('SELECT * FROM daily_phrases WHERE id = ?')
        .get(Number(res.lastInsertRowid));

      set.status = 201;
      return { phrase: created };
    },
    {
      body: t.Object({
        zh: t.String(),
        pinyin: t.String(),
        ru: t.String(),
        note: t.Optional(t.String()),
        author: t.Optional(t.String()),
        targetDate: t.Optional(t.String()),
      }),
    }
  )
  .delete('/:id', ({ params, set }) => {
    const id = Number(params.id);
    if (!Number.isInteger(id)) {
      set.status = 400;
      return { error: 'Некорректный ID' };
    }
    db.prepare('DELETE FROM daily_phrases WHERE id = ? AND is_custom = 1').run(id);
    return { ok: true };
  });
