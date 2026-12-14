import { Elysia, t } from 'elysia';
import { db } from '../db/schema';
import type { StorySentence } from '../db/seed-stories';
import { AiError, generateGradedStory } from '../services/ai';

interface StoryRow {
  id: number;
  slug: string;
  title_zh: string;
  title_pinyin: string;
  title_ru: string;
  hsk_level: number;
  sentences_json: string;
  is_custom: number;
  created_at: string;
}

function hydrateStory(row: StoryRow) {
  return {
    id: row.id,
    slug: row.slug,
    title_zh: row.title_zh,
    title_pinyin: row.title_pinyin,
    title_ru: row.title_ru,
    hskLevel: row.hsk_level,
    isCustom: row.is_custom === 1,
    sentences: JSON.parse(row.sentences_json) as StorySentence[],
    createdAt: row.created_at,
  };
}

export const storiesRoutes = new Elysia({ prefix: '/api/stories' })
  .get(
    '/',
    ({ query }) => {
      const hsk = query.hsk ? Number(query.hsk) : null;
      const rows =
        hsk && [1, 2, 3].includes(hsk)
          ? db
              .query<StoryRow, [number]>(
                'SELECT * FROM stories WHERE hsk_level = ? ORDER BY is_custom DESC, id DESC'
              )
              .all(hsk)
          : db
              .query<StoryRow, []>(
                'SELECT * FROM stories ORDER BY is_custom DESC, hsk_level ASC, id DESC'
              )
              .all();

      return { stories: rows.map(hydrateStory) };
    },
    {
      query: t.Object({
        hsk: t.Optional(t.String()),
      }),
    }
  )
  .post(
    '/generate',
    async ({ body, set }) => {
      try {
        const level = ([1, 2, 3].includes(body.hskLevel) ? body.hskLevel : 1) as 1 | 2 | 3;
        const generated = await generateGradedStory({
          hskLevel: level,
          topic: body.topic?.trim() || '',
        });

        const slug = `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const res = db
          .prepare(
            `INSERT INTO stories (slug, title_zh, title_pinyin, title_ru, hsk_level, sentences_json, is_custom)
             VALUES ($slug, $title_zh, $title_pinyin, $title_ru, $hsk_level, $sentences_json, 1)`
          )
          .run({
            $slug: slug,
            $title_zh: generated.title_zh,
            $title_pinyin: generated.title_pinyin,
            $title_ru: generated.title_ru,
            $hsk_level: level,
            $sentences_json: JSON.stringify(generated.sentences),
          });

        const row = db
          .query<StoryRow, [number]>('SELECT * FROM stories WHERE id = ?')
          .get(Number(res.lastInsertRowid));

        set.status = 201;
        return { story: row ? hydrateStory(row) : null };
      } catch (err) {
        if (err instanceof AiError) {
          set.status = err.status;
          return { code: err.code, error: err.message };
        }
        console.error('[Stories] Generation error:', err);
        set.status = 500;
        return { error: 'Не удалось придумать историю, попробуйте ещё раз' };
      }
    },
    {
      body: t.Object({
        hskLevel: t.Number(),
        topic: t.Optional(t.String()),
      }),
    }
  )
  .delete('/:id', ({ params, set }) => {
    const id = Number(params.id);
    if (!Number.isInteger(id)) {
      set.status = 400;
      return { error: 'Некорректный ID' };
    }
    db.prepare('DELETE FROM stories WHERE id = ? AND is_custom = 1').run(id);
    return { ok: true };
  });
