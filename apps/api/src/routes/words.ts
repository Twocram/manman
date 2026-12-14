import { createHash } from 'node:crypto';
import { Elysia, t } from 'elysia';
import { db } from '../db/schema';

function resolveCustomDeck(deckName?: string): { slug: string; title: string } {
  const clean = (deckName ?? '').trim().slice(0, 60);
  if (!clean || clean.toLowerCase() === 'мои слова') {
    return { slug: 'custom', title: 'Мои слова' };
  }
  const hash = createHash('sha1').update(clean.toLowerCase()).digest('hex').slice(0, 8);
  return { slug: `custom-${hash}`, title: clean };
}

export interface WordWithProgress {
  id: number;
  hanzi: string;
  pinyin: string;
  translation: string;
  lesson_slug: string;
  lesson_title: string;
  lesson_order: number;
  hsk_level: number | null;
  radicals: string;
  mnemonic: string;
  example_zh: string;
  example_pinyin: string;
  example_ru: string;
  is_custom: number;
  reps: number;
  interval_days: number;
  ease_factor: number;
  lapses: number;
  next_review_at: string | null;
  writing_reps: number;
  writing_mastery: number;
}

export const wordsRoutes = new Elysia({ prefix: '/api' })
  .get(
    '/lessons',
    ({ query }) => {
      const now = new Date().toISOString();
      const hsk = query.hsk?.trim();

      let where = '';
      const params: (string | number)[] = [now];
      if (hsk === 'custom') {
        where = 'WHERE w.is_custom = 1';
      } else if (hsk && ['1', '2', '3'].includes(hsk)) {
        where = 'WHERE w.hsk_level = ?';
        params.push(Number(hsk));
      }

      const lessons = db
        .query<
          {
            slug: string;
            title: string;
            hsk_level: number | null;
            lesson_order: number;
            total: number;
            learned: number;
            due: number;
            writing_mastered: number;
          },
          (string | number)[]
        >(
          `
          SELECT
            w.lesson_slug AS slug,
            w.lesson_title AS title,
            w.hsk_level AS hsk_level,
            MIN(w.lesson_order) AS lesson_order,
            COUNT(*) AS total,
            SUM(CASE WHEN COALESCE(rs.reps, 0) > 0 THEN 1 ELSE 0 END) AS learned,
            SUM(CASE WHEN rs.next_review_at IS NOT NULL AND rs.next_review_at <= ? THEN 1 ELSE 0 END) AS due,
            SUM(CASE WHEN COALESCE(rs.writing_mastery, 0) >= 80 THEN 1 ELSE 0 END) AS writing_mastered
          FROM words w
          LEFT JOIN review_state rs ON rs.word_id = w.id
          ${where}
          GROUP BY w.lesson_slug, w.lesson_title, w.hsk_level
          ORDER BY COALESCE(w.hsk_level, 0) ASC, lesson_order ASC
          `
        )
        .all(...params);

      return { lessons };
    },
    {
      query: t.Object({
        hsk: t.Optional(t.String()),
      }),
    }
  )
  .get(
    '/words',
    ({ query }) => {
      const lesson = query.lesson?.trim();
      const hsk = query.hsk?.trim();
      const search = query.q?.trim().toLowerCase();

      let sql = `
        SELECT
          w.id, w.hanzi, w.pinyin, w.translation,
          w.lesson_slug, w.lesson_title, w.lesson_order,
          w.hsk_level, w.radicals, w.mnemonic,
          w.example_zh, w.example_pinyin, w.example_ru, w.is_custom,
          COALESCE(rs.reps, 0) AS reps,
          COALESCE(rs.interval_days, 0) AS interval_days,
          COALESCE(rs.ease_factor, 2.5) AS ease_factor,
          COALESCE(rs.lapses, 0) AS lapses,
          rs.next_review_at,
          COALESCE(rs.writing_reps, 0) AS writing_reps,
          COALESCE(rs.writing_mastery, 0) AS writing_mastery
        FROM words w
        LEFT JOIN review_state rs ON rs.word_id = w.id
      `;
      const conditions: string[] = [];
      const params: (string | number)[] = [];

      if (hsk === 'custom') {
        conditions.push('w.is_custom = 1');
      } else if (hsk === 'hard') {
        conditions.push(
          '(COALESCE(rs.lapses, 0) > 0 OR (COALESCE(rs.reps, 0) > 0 AND COALESCE(rs.ease_factor, 2.5) < 2.2) OR (COALESCE(rs.writing_reps, 0) > 0 AND COALESCE(rs.writing_mastery, 0) < 80))'
        );
      } else if (hsk && ['1', '2', '3'].includes(hsk)) {
        conditions.push('w.hsk_level = ?');
        params.push(Number(hsk));
      }

      if (lesson && lesson !== 'all') {
        conditions.push('w.lesson_slug = ?');
        params.push(lesson);
      }

      if (conditions.length > 0) {
        sql += ' WHERE ' + conditions.join(' AND ');
      }
      sql +=
        hsk === 'hard'
          ? ' ORDER BY COALESCE(rs.lapses, 0) DESC, COALESCE(rs.ease_factor, 2.5) ASC, COALESCE(rs.writing_mastery, 100) ASC, w.id ASC'
          : ' ORDER BY COALESCE(w.hsk_level, 0) ASC, w.lesson_order ASC, w.id ASC';

      let rows = db.query<WordWithProgress, (string | number)[]>(sql).all(...params);

      if (search) {
        const stripAccents = (s: string) =>
          s
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase();
        const normSearch = stripAccents(search);
        rows = rows.filter(
          (w) =>
            w.hanzi.includes(search) ||
            stripAccents(w.pinyin).includes(normSearch) ||
            w.translation.toLowerCase().includes(search)
        );
      }

      return { words: rows };
    },
    {
      query: t.Object({
        lesson: t.Optional(t.String()),
        hsk: t.Optional(t.String()),
        q: t.Optional(t.String()),
      }),
    }
  )
  .post(
    '/words',
    ({ body, set }) => {
      const hanzi = body.hanzi.trim();
      const pinyin = body.pinyin.trim();
      const translation = body.translation.trim();

      if (!hanzi || !pinyin || !translation) {
        set.status = 400;
        return { error: 'Заполните иероглиф, пиньинь и перевод' };
      }

      try {
        const deck = resolveCustomDeck(body.deckName);
        const res = db
          .prepare(
            `
            INSERT INTO words (
              hanzi, pinyin, translation,
              lesson_slug, lesson_title, lesson_order,
              hsk_level, radicals, mnemonic,
              example_zh, example_pinyin, example_ru, is_custom
            ) VALUES (
              $hanzi, $pinyin, $translation,
              $lesson_slug, $lesson_title, 0,
              NULL, $radicals, $mnemonic,
              $example_zh, $example_pinyin, $example_ru, 1
            )
            `
          )
          .run({
            $hanzi: hanzi,
            $pinyin: pinyin,
            $translation: translation,
            $lesson_slug: deck.slug,
            $lesson_title: deck.title,
            $radicals: body.radicals?.trim() ?? '',
            $mnemonic: body.mnemonic?.trim() ?? '',
            $example_zh: body.example_zh?.trim() ?? '',
            $example_pinyin: body.example_pinyin?.trim() ?? '',
            $example_ru: body.example_ru?.trim() ?? '',
          });

        const id = Number(res.lastInsertRowid);
        db.prepare('INSERT OR IGNORE INTO review_state (word_id) VALUES (?)').run(id);

        const created = db
          .query<WordWithProgress, [number]>(
            `
            SELECT
              w.*, COALESCE(rs.reps, 0) AS reps, COALESCE(rs.interval_days, 0) AS interval_days,
              COALESCE(rs.ease_factor, 2.5) AS ease_factor, COALESCE(rs.lapses, 0) AS lapses,
              rs.next_review_at, COALESCE(rs.writing_reps, 0) AS writing_reps,
              COALESCE(rs.writing_mastery, 0) AS writing_mastery
            FROM words w
            LEFT JOIN review_state rs ON rs.word_id = w.id
            WHERE w.id = ?
            `
          )
          .get(id);

        set.status = 201;
        return { word: created };
      } catch (err) {
        set.status = 409;
        return { error: 'Такое слово уже есть в «Моих словах»' };
      }
    },
    {
      body: t.Object({
        hanzi: t.String(),
        pinyin: t.String(),
        translation: t.String(),
        deckName: t.Optional(t.String()),
        radicals: t.Optional(t.String()),
        mnemonic: t.Optional(t.String()),
        example_zh: t.Optional(t.String()),
        example_pinyin: t.Optional(t.String()),
        example_ru: t.Optional(t.String()),
      }),
    }
  )
  .post(
    '/words/batch',
    ({ body }) => {
      const deck = resolveCustomDeck(body.deckName);
      const insertWord = db.prepare(`
        INSERT OR IGNORE INTO words (
          hanzi, pinyin, translation,
          lesson_slug, lesson_title, lesson_order,
          hsk_level, radicals, mnemonic,
          example_zh, example_pinyin, example_ru, is_custom
        ) VALUES (
          $hanzi, $pinyin, $translation,
          $lesson_slug, $lesson_title, 0,
          NULL, $radicals, $mnemonic,
          $example_zh, $example_pinyin, $example_ru, 1
        )
      `);
      const insertReview = db.prepare('INSERT OR IGNORE INTO review_state (word_id) VALUES (?)');

      let addedCount = 0;
      let skippedCount = 0;

      const tx = db.transaction(() => {
        for (const w of body.words) {
          const hanzi = w.hanzi.trim();
          const pinyin = w.pinyin.trim();
          const translation = w.translation.trim();
          if (!hanzi || !pinyin || !translation) {
            skippedCount += 1;
            continue;
          }
          const res = insertWord.run({
            $hanzi: hanzi,
            $pinyin: pinyin,
            $translation: translation,
            $lesson_slug: deck.slug,
            $lesson_title: deck.title,
            $radicals: w.radicals?.trim() ?? '',
            $mnemonic: w.mnemonic?.trim() ?? '',
            $example_zh: w.example_zh?.trim() ?? '',
            $example_pinyin: w.example_pinyin?.trim() ?? '',
            $example_ru: w.example_ru?.trim() ?? '',
          });
          if (res.changes > 0 && res.lastInsertRowid) {
            insertReview.run(Number(res.lastInsertRowid));
            addedCount += 1;
          } else {
            skippedCount += 1;
          }
        }
      });

      tx();
      return { ok: true, addedCount, skippedCount, deckSlug: deck.slug, deckTitle: deck.title };
    },
    {
      body: t.Object({
        deckName: t.Optional(t.String()),
        words: t.Array(
          t.Object({
            hanzi: t.String(),
            pinyin: t.String(),
            translation: t.String(),
            radicals: t.Optional(t.String()),
            mnemonic: t.Optional(t.String()),
            example_zh: t.Optional(t.String()),
            example_pinyin: t.Optional(t.String()),
            example_ru: t.Optional(t.String()),
          })
        ),
      }),
    }
  )
  .patch(
    '/words/:id',
    ({ params, body, set }) => {
      const id = Number(params.id);
      if (!Number.isInteger(id)) {
        set.status = 400;
        return { error: 'Некорректный ID' };
      }

      const existing = db.query<{ id: number }, [number]>('SELECT id FROM words WHERE id = ?').get(id);
      if (!existing) {
        set.status = 404;
        return { error: 'Слово не найдено' };
      }

      const fields: string[] = [];
      const values: (string | number)[] = [];

      const editable = [
        'hanzi',
        'pinyin',
        'translation',
        'radicals',
        'mnemonic',
        'example_zh',
        'example_pinyin',
        'example_ru',
      ] as const;

      for (const key of editable) {
        const val = body[key];
        if (typeof val === 'string') {
          fields.push(`${key} = ?`);
          values.push(val.trim());
        }
      }

      if (fields.length > 0) {
        values.push(id);
        db.prepare(`UPDATE words SET ${fields.join(', ')} WHERE id = ?`).run(...values);
      }

      const updated = db
        .query<WordWithProgress, [number]>(
          `
          SELECT
            w.*, COALESCE(rs.reps, 0) AS reps, COALESCE(rs.interval_days, 0) AS interval_days,
            COALESCE(rs.ease_factor, 2.5) AS ease_factor, COALESCE(rs.lapses, 0) AS lapses,
            rs.next_review_at, COALESCE(rs.writing_reps, 0) AS writing_reps,
            COALESCE(rs.writing_mastery, 0) AS writing_mastery
          FROM words w
          LEFT JOIN review_state rs ON rs.word_id = w.id
          WHERE w.id = ?
          `
        )
        .get(id);

      return { word: updated };
    },
    {
      body: t.Object({
        hanzi: t.Optional(t.String()),
        pinyin: t.Optional(t.String()),
        translation: t.Optional(t.String()),
        radicals: t.Optional(t.String()),
        mnemonic: t.Optional(t.String()),
        example_zh: t.Optional(t.String()),
        example_pinyin: t.Optional(t.String()),
        example_ru: t.Optional(t.String()),
      }),
    }
  )
  .delete('/words/:id', ({ params, set }) => {
    const id = Number(params.id);
    if (!Number.isInteger(id)) {
      set.status = 400;
      return { error: 'Некорректный ID' };
    }
    db.prepare('DELETE FROM words WHERE id = ?').run(id);
    return { ok: true };
  });
