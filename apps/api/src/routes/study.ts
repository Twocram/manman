import { Elysia, t } from 'elysia';
import { db } from '../db/schema';
import { calculateNextSrs, previewIntervals, type Rating } from '../services/srs';
import type { WordWithProgress } from './words';

function getTodayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function getLast14Days(): string[] {
  const days: string[] = [];
  const now = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

function calculateStreak(activeDates: Set<string>): number {
  let streak = 0;
  const cursor = new Date();
  const today = cursor.toISOString().slice(0, 10);

  // If user hasn't studied today yet, start checking from yesterday so streak isn't prematurely zeroed
  if (!activeDates.has(today)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (activeDates.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export const studyRoutes = new Elysia({ prefix: '/api/study' })
  .get('/today', () => {
    const nowIso = new Date().toISOString();
    const today = getTodayDateStr();

    const totals = db
      .query<
        {
          total_words: number;
          due_count: number;
          new_count: number;
          learned_count: number;
          writing_mastered: number;
          hard_count: number;
        },
        [string]
      >(
        `
        SELECT
          COUNT(*) AS total_words,
          SUM(CASE WHEN rs.next_review_at IS NOT NULL AND rs.next_review_at <= ? THEN 1 ELSE 0 END) AS due_count,
          SUM(CASE WHEN rs.next_review_at IS NULL THEN 1 ELSE 0 END) AS new_count,
          SUM(CASE WHEN COALESCE(rs.reps, 0) > 0 THEN 1 ELSE 0 END) AS learned_count,
          SUM(CASE WHEN COALESCE(rs.writing_mastery, 0) >= 80 THEN 1 ELSE 0 END) AS writing_mastered,
          SUM(
            CASE
              WHEN COALESCE(rs.lapses, 0) > 0
                OR (COALESCE(rs.reps, 0) > 0 AND COALESCE(rs.ease_factor, 2.5) < 2.2)
                OR (COALESCE(rs.writing_reps, 0) > 0 AND COALESCE(rs.writing_mastery, 0) < 80)
              THEN 1 ELSE 0
            END
          ) AS hard_count
        FROM words w
        LEFT JOIN review_state rs ON rs.word_id = w.id
        `
      )
      .get(nowIso);

    const todayRow = db
      .query<{ count: number }, [string]>(
        `SELECT COUNT(*) AS count FROM review_logs WHERE substr(created_at, 1, 10) = ?`
      )
      .get(today);

    const goalRow = db
      .query<{ value: string }, [string]>('SELECT value FROM settings WHERE key = ?')
      .get('daily_goal');

    const logDays = db
      .query<{ day: string; count: number }, []>(
        `
        SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS count
        FROM review_logs
        WHERE created_at >= date('now', '-60 days')
        GROUP BY day
        ORDER BY day ASC
        `
      )
      .all();

    const dayMap = new Map(logDays.map((r) => [r.day, r.count]));
    const activeDates = new Set(logDays.map((r) => r.day));

    const activity14d = getLast14Days().map((date) => ({
      date,
      count: dayMap.get(date) ?? 0,
    }));

    const toneStats = db
      .query<{ total: number; correct: number }, []>(
        `
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN rating = 'correct' THEN 1 ELSE 0 END) AS correct
        FROM review_logs
        WHERE mode = 'tone'
        `
      )
      .get();

    const byLevel = db
      .query<{ level: number; total: number; learned: number }, []>(
        `
        SELECT
          w.hsk_level AS level,
          COUNT(*) AS total,
          SUM(CASE WHEN COALESCE(rs.reps, 0) > 0 THEN 1 ELSE 0 END) AS learned
        FROM words w
        LEFT JOIN review_state rs ON rs.word_id = w.id
        WHERE w.hsk_level IS NOT NULL
        GROUP BY w.hsk_level
        ORDER BY w.hsk_level ASC
        `
      )
      .all();

    return {
      totalWords: totals?.total_words ?? 0,
      dueCount: totals?.due_count ?? 0,
      newCount: totals?.new_count ?? 0,
      learnedCount: totals?.learned_count ?? 0,
      writingMastered: totals?.writing_mastered ?? 0,
      hardCount: totals?.hard_count ?? 0,
      todayReviews: todayRow?.count ?? 0,
      dailyGoal: Number(goalRow?.value ?? 15),
      streakDays: calculateStreak(activeDates),
      activity14d,
      toneAccuracy:
        toneStats && toneStats.total > 0
          ? Math.round((toneStats.correct / toneStats.total) * 100)
          : null,
      toneTotal: toneStats?.total ?? 0,
      byLevel,
    };
  })
  .get(
    '/queue',
    ({ query }) => {
      const mode = query.mode || 'mixed';
      const lesson = query.lesson?.trim();
      const hsk = query.hsk?.trim();
      const limit = Math.min(50, Math.max(1, Number(query.limit || 15)));
      const nowIso = new Date().toISOString();

      const hskClause =
        hsk === 'custom'
          ? ' AND w.is_custom = 1'
          : hsk && ['1', '2', '3'].includes(hsk)
            ? ` AND w.hsk_level = ${Number(hsk)}`
            : '';

      const baseSelect = `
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

      let cards: WordWithProgress[] = [];

      if (mode === 'review') {
        cards = db
          .query<WordWithProgress, [string, number]>(
            `${baseSelect}
             WHERE rs.next_review_at IS NOT NULL AND rs.next_review_at <= ? ${hskClause}
             ORDER BY rs.next_review_at ASC
             LIMIT ?`
          )
          .all(nowIso, limit);
      } else if (mode === 'hard') {
        cards = db
          .query<WordWithProgress, [number]>(
            `${baseSelect}
             WHERE (
               COALESCE(rs.lapses, 0) > 0
               OR (COALESCE(rs.reps, 0) > 0 AND COALESCE(rs.ease_factor, 2.5) < 2.2)
               OR (COALESCE(rs.writing_reps, 0) > 0 AND COALESCE(rs.writing_mastery, 0) < 80)
             ) ${hskClause}
             ORDER BY COALESCE(rs.lapses, 0) DESC, COALESCE(rs.ease_factor, 2.5) ASC, COALESCE(rs.writing_mastery, 100) ASC
             LIMIT ?`
          )
          .all(limit);
      } else if (mode === 'new') {
        cards = db
          .query<WordWithProgress, [number]>(
            `${baseSelect}
             WHERE rs.next_review_at IS NULL ${hskClause}
             ORDER BY COALESCE(w.hsk_level, 0) ASC, w.lesson_order ASC, w.id ASC
             LIMIT ?`
          )
          .all(limit);
      } else if (mode === 'lesson' && lesson) {
        cards = db
          .query<WordWithProgress, [string, number]>(
            `${baseSelect}
             WHERE w.lesson_slug = ?
             ORDER BY CASE WHEN rs.next_review_at IS NULL THEN 0 ELSE 1 END, rs.next_review_at ASC, w.id ASC
             LIMIT ?`
          )
          .all(lesson, limit);
      } else {
        // mixed: due first, then fill with new words
        const due = db
          .query<WordWithProgress, [string, number]>(
            `${baseSelect}
             WHERE rs.next_review_at IS NOT NULL AND rs.next_review_at <= ? ${hskClause}
             ORDER BY rs.next_review_at ASC
             LIMIT ?`
          )
          .all(nowIso, limit);
        const remaining = limit - due.length;
        if (remaining > 0) {
          const fresh = db
            .query<WordWithProgress, [number]>(
              `${baseSelect}
               WHERE rs.next_review_at IS NULL ${hskClause}
               ORDER BY COALESCE(w.hsk_level, 0) ASC, w.lesson_order ASC, w.id ASC
               LIMIT ?`
            )
            .all(remaining);
          cards = [...due, ...fresh];
        } else {
          cards = due;
        }
      }

      const enriched = cards.map((card) => ({
        ...card,
        intervalPreview: previewIntervals({
          reps: card.reps,
          interval_days: card.interval_days,
          ease_factor: card.ease_factor,
          lapses: card.lapses,
        }),
      }));

      return { cards: enriched };
    },
    {
      query: t.Object({
        mode: t.Optional(t.String()),
        lesson: t.Optional(t.String()),
        hsk: t.Optional(t.String()),
        limit: t.Optional(t.String()),
      }),
    }
  )
  .post(
    '/review',
    ({ body, set }) => {
      const rating = body.rating as Rating;
      const word = db
        .query<{ id: number }, [number]>('SELECT id FROM words WHERE id = ?')
        .get(body.wordId);
      if (!word) {
        set.status = 404;
        return { error: 'Слово не найдено' };
      }

      const existing = db
        .query<
          { reps: number; interval_days: number; ease_factor: number; lapses: number },
          [number]
        >(
          'SELECT reps, interval_days, ease_factor, lapses FROM review_state WHERE word_id = ?'
        )
        .get(body.wordId) ?? {
        reps: 0,
        interval_days: 0,
        ease_factor: 2.5,
        lapses: 0,
      };

      const now = new Date();
      const next = calculateNextSrs(existing, rating, now);

      db.prepare(
        `
        INSERT INTO review_state (word_id, reps, interval_days, ease_factor, lapses, next_review_at, last_reviewed_at)
        VALUES ($wordId, $reps, $interval_days, $ease_factor, $lapses, $next_review_at, $last_reviewed_at)
        ON CONFLICT(word_id) DO UPDATE SET
          reps = excluded.reps,
          interval_days = excluded.interval_days,
          ease_factor = excluded.ease_factor,
          lapses = excluded.lapses,
          next_review_at = excluded.next_review_at,
          last_reviewed_at = excluded.last_reviewed_at
        `
      ).run({
        $wordId: body.wordId,
        $reps: next.reps,
        $interval_days: next.interval_days,
        $ease_factor: next.ease_factor,
        $lapses: next.lapses,
        $next_review_at: next.next_review_at,
        $last_reviewed_at: now.toISOString(),
      });

      db.prepare(
        'INSERT INTO review_logs (word_id, mode, rating, created_at) VALUES (?, ?, ?, ?)'
      ).run(body.wordId, 'flashcard', rating, now.toISOString());

      return { ok: true, next };
    },
    {
      body: t.Object({
        wordId: t.Number(),
        rating: t.Union([
          t.Literal('again'),
          t.Literal('hard'),
          t.Literal('good'),
          t.Literal('easy'),
        ]),
      }),
    }
  )
  .post(
    '/writing',
    ({ body }) => {
      const now = new Date().toISOString();
      const total = Math.max(1, body.totalStrokes);
      const accuracy = Math.max(0, Math.min(100, Math.round(((total - body.mistakes * 0.5) / total) * 100)));

      const existing = db
        .query<{ writing_reps: number; writing_mastery: number }, [number]>(
          'SELECT writing_reps, writing_mastery FROM review_state WHERE word_id = ?'
        )
        .get(body.wordId);

      const prevMastery = existing?.writing_mastery ?? 0;
      const nextMastery = Math.min(
        100,
        prevMastery === 0 ? accuracy : Math.round(prevMastery * 0.4 + accuracy * 0.6)
      );
      const nextReps = (existing?.writing_reps ?? 0) + 1;

      db.prepare(
        `
        INSERT INTO review_state (word_id, writing_reps, writing_mastery, last_written_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(word_id) DO UPDATE SET
          writing_reps = excluded.writing_reps,
          writing_mastery = excluded.writing_mastery,
          last_written_at = excluded.last_written_at
        `
      ).run(body.wordId, nextReps, nextMastery, now);

      db.prepare(
        'INSERT INTO review_logs (word_id, mode, rating, created_at) VALUES (?, ?, ?, ?)'
      ).run(body.wordId, 'writing', accuracy >= 80 ? 'good' : 'hard', now);

      return { ok: true, accuracy, writingMastery: nextMastery, writingReps: nextReps };
    },
    {
      body: t.Object({
        wordId: t.Number(),
        mistakes: t.Number(),
        totalStrokes: t.Number(),
      }),
    }
  )
  .post(
    '/tone',
    ({ body }) => {
      const now = new Date().toISOString();
      db.prepare(
        'INSERT INTO review_logs (word_id, mode, rating, created_at) VALUES (NULL, ?, ?, ?)'
      ).run('tone', body.correct ? 'correct' : 'wrong', now);
      return { ok: true };
    },
    {
      body: t.Object({
        correct: t.Boolean(),
      }),
    }
  );
