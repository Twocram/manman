import { Elysia, t } from 'elysia';
import { db } from '../db/schema';
import type { DialogueLine, DialogueVocab } from '../db/seed-dialogues';

interface DialogueRow {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  hsk_level: number;
  sort_order: number;
  lines_json: string;
  vocab_json: string;
  is_custom: number;
}

function hydrateDialogue(row: DialogueRow) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    hskLevel: row.hsk_level,
    isCustom: row.is_custom === 1,
    lines: JSON.parse(row.lines_json) as DialogueLine[],
    vocab: JSON.parse(row.vocab_json) as DialogueVocab[],
  };
}

export const dialoguesRoutes = new Elysia({ prefix: '/api/dialogues' })
  .get(
    '/',
    ({ query }) => {
      const hsk = query.hsk ? Number(query.hsk) : null;
      const rows =
        hsk && [1, 2, 3].includes(hsk)
          ? db
              .query<DialogueRow, [number]>(
                'SELECT * FROM dialogues WHERE hsk_level = ? ORDER BY sort_order ASC, id ASC'
              )
              .all(hsk)
          : db
              .query<DialogueRow, []>(
                'SELECT * FROM dialogues ORDER BY hsk_level ASC, sort_order ASC, id ASC'
              )
              .all();

      return { dialogues: rows.map(hydrateDialogue) };
    },
    {
      query: t.Object({
        hsk: t.Optional(t.String()),
      }),
    }
  )
  .get('/:slug', ({ params, set }) => {
    const row = db
      .query<DialogueRow, [string]>('SELECT * FROM dialogues WHERE slug = ?')
      .get(params.slug);
    if (!row) {
      set.status = 404;
      return { error: 'Диалог не найден' };
    }
    return { dialogue: hydrateDialogue(row) };
  });
