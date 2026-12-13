export type Rating = 'again' | 'hard' | 'good' | 'easy';

export interface SrsState {
  reps: number;
  interval_days: number;
  ease_factor: number;
  lapses: number;
}

export interface SrsResult extends SrsState {
  next_review_at: string;
}

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export function calculateNextSrs(current: SrsState, rating: Rating, now = new Date()): SrsResult {
  let { reps, interval_days, ease_factor, lapses } = current;

  if (rating === 'again') {
    reps = 0;
    lapses += 1;
    interval_days = 0;
    ease_factor = Math.max(1.3, ease_factor - 0.2);
    // Review again in 10 minutes
    const next = new Date(now.getTime() + 10 * MINUTE_MS);
    return {
      reps,
      interval_days,
      ease_factor: round2(ease_factor),
      lapses,
      next_review_at: next.toISOString(),
    };
  }

  if (rating === 'hard') {
    if (reps === 0) {
      interval_days = 0.5; // 12 hours
      reps = 1;
    } else if (reps === 1) {
      interval_days = 1;
      reps = 2;
    } else {
      interval_days = Math.max(1, interval_days * 1.2);
      reps += 1;
    }
    ease_factor = Math.max(1.3, ease_factor - 0.15);
  } else if (rating === 'good') {
    if (reps === 0) {
      interval_days = 1;
    } else if (reps === 1) {
      interval_days = 3;
    } else {
      interval_days = Math.max(1, interval_days * ease_factor);
    }
    reps += 1;
  } else if (rating === 'easy') {
    if (reps === 0) {
      interval_days = 3;
    } else if (reps === 1) {
      interval_days = 6;
    } else {
      interval_days = Math.max(2, interval_days * ease_factor * 1.3);
    }
    reps += 1;
    ease_factor = Math.min(3.0, ease_factor + 0.15);
  }

  const clampedDays = Math.min(180, round2(interval_days));
  const next = new Date(now.getTime() + Math.round(clampedDays * DAY_MS));

  return {
    reps,
    interval_days: clampedDays,
    ease_factor: round2(ease_factor),
    lapses,
    next_review_at: next.toISOString(),
  };
}

function pluralRu(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs >= 11 && abs <= 19) return `${n} ${many}`;
  if (last === 1) return `${n} ${one}`;
  if (last >= 2 && last <= 4) return `${n} ${few}`;
  return `${n} ${many}`;
}

export function previewIntervals(current: SrsState): Record<Rating, string> {
  const ratings: Rating[] = ['again', 'hard', 'good', 'easy'];
  const result = {} as Record<Rating, string>;
  const now = new Date();
  for (const r of ratings) {
    const next = calculateNextSrs(current, r, now);
    if (r === 'again') {
      result[r] = 'через 10 мин';
    } else if (next.interval_days < 1) {
      result[r] = `через ${pluralRu(Math.round(next.interval_days * 24), 'час', 'часа', 'часов')}`;
    } else if (next.interval_days < 30) {
      result[r] = `через ${pluralRu(Math.round(next.interval_days), 'день', 'дня', 'дней')}`;
    } else {
      result[r] = `через ${Math.round(next.interval_days / 30)} мес`;
    }
  }
  return result;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
