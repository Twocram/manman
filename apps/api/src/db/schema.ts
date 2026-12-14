import { Database } from 'bun:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';

const WORKSPACE_ROOT = resolve(import.meta.dir, '../../../..');

export function resolveDataPath(envValue: string | undefined, fallbackRelative: string): string {
  if (!envValue || envValue.trim() === '') {
    return resolve(WORKSPACE_ROOT, fallbackRelative);
  }
  return isAbsolute(envValue) ? envValue : resolve(WORKSPACE_ROOT, envValue);
}

const dbPath = resolveDataPath(process.env.DB_PATH, 'data/app.db');
mkdirSync(dirname(dbPath), { recursive: true });

export const db = new Database(dbPath, { create: true });

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS words (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hanzi TEXT NOT NULL,
      pinyin TEXT NOT NULL,
      translation TEXT NOT NULL,
      lesson_slug TEXT NOT NULL DEFAULT 'custom',
      lesson_title TEXT NOT NULL DEFAULT 'Мои слова',
      lesson_order INTEGER NOT NULL DEFAULT 99,
      hsk_level INTEGER,
      radicals TEXT NOT NULL DEFAULT '',
      mnemonic TEXT NOT NULL DEFAULT '',
      example_zh TEXT NOT NULL DEFAULT '',
      example_pinyin TEXT NOT NULL DEFAULT '',
      example_ru TEXT NOT NULL DEFAULT '',
      is_custom INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_words_lesson ON words(lesson_slug, lesson_order);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_words_hanzi_lesson ON words(hanzi, lesson_slug);

    CREATE TABLE IF NOT EXISTS review_state (
      word_id INTEGER PRIMARY KEY REFERENCES words(id) ON DELETE CASCADE,
      reps INTEGER NOT NULL DEFAULT 0,
      interval_days REAL NOT NULL DEFAULT 0,
      ease_factor REAL NOT NULL DEFAULT 2.5,
      lapses INTEGER NOT NULL DEFAULT 0,
      next_review_at TEXT,
      last_reviewed_at TEXT,
      writing_reps INTEGER NOT NULL DEFAULT 0,
      writing_mastery INTEGER NOT NULL DEFAULT 0,
      last_written_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_review_state_due ON review_state(next_review_at);

    CREATE TABLE IF NOT EXISTS review_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      word_id INTEGER REFERENCES words(id) ON DELETE SET NULL,
      mode TEXT NOT NULL,
      rating TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_review_logs_date ON review_logs(created_at, mode);

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_usage (
      date TEXT NOT NULL,
      feature TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (date, feature)
    );

    CREATE TABLE IF NOT EXISTS ai_cache (
      cache_key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS daily_phrases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      zh TEXT NOT NULL,
      pinyin TEXT NOT NULL,
      ru TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      author TEXT NOT NULL DEFAULT '',
      target_date TEXT,
      is_custom INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_daily_phrases_date ON daily_phrases(target_date, is_custom);

    CREATE TABLE IF NOT EXISTS stories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title_zh TEXT NOT NULL,
      title_pinyin TEXT NOT NULL,
      title_ru TEXT NOT NULL,
      hsk_level INTEGER NOT NULL DEFAULT 1,
      sentences_json TEXT NOT NULL,
      is_custom INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_stories_hsk ON stories(hsk_level, id);

    CREATE TABLE IF NOT EXISTS dialogues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      hsk_level INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      lines_json TEXT NOT NULL,
      vocab_json TEXT NOT NULL DEFAULT '[]',
      is_custom INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_dialogues_hsk ON dialogues(hsk_level, sort_order);
  `);

  const defaults: Record<string, string> = {
    daily_goal: '15',
    tts_engine: 'server',
    speech_rate: 'normal',
    theme: 'light',
    show_tone_colors: 'true',
    auto_play_audio: 'false',
  };

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );
  for (const [key, value] of Object.entries(defaults)) {
    insertSetting.run(key, value);
  }
}

export interface WordRow {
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
  created_at: string;
}
