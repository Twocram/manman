# 慢慢 (Mànmàn) — Learn Chinese, Slowly

A cozy Progressive Web App (PWA) for learning Mandarin Chinese across iPhone and MacBook.

## Tech Stack

- **Frontend:** Vite+ (`vite-plus`), Vue 3, TypeScript, Tailwind CSS v4, `vite-plugin-pwa`, `hanzi-writer`
- **Backend:** Bun, ElysiaJS, TypeScript, `bun:sqlite`, `hanzi-writer-data`

## Features (Iteration 1)

- **HSK 1–3 Curriculum** — 170 words organized into bite-sized thematic lessons with tone-colored pinyin, radical breakdowns, mnemonics, and example sentences, plus custom vocabulary ("My Words").
- **Spaced Repetition Flashcards (SRS)** — synced via SQLite with interval previews, desktop keyboard shortcuts (`Space`, `1–4`, `R`, `S`), and mobile-friendly controls.
- **Character Writing Practice** — powered by `hanzi-writer` with stroke order served locally from `/api/hanzi/:char` (no external CDN required, cached offline by the PWA) in Animation, Trace, and Memory Quiz modes.
- **Pinyin & Tone Trainer** — interactive beginner syllable table with pronunciation tips plus an audio tone-recognition quiz.
- **Dialogues with Audio** — HSK 1–3 everyday dialogues with full sequential playback, per-line audio, `0.7×` slow mode, and toggleable pinyin/translation.
- **Audio Engine** — Youdao Chinese Dictionary TTS with Google TTS fallback, disk caching in `data/audio/`, and automatic client fallback to built-in Apple Web Speech API offline.
- **Optional PIN Protection** — configurable in Settings or via `APP_PIN` in `.env`.

## Local Development

```bash
bun install
cp .env.example .env
bun run dev
```

- Frontend (Vite+): `http://localhost:5173`
- Backend (Elysia): `http://localhost:3001`

## Production Build (Single Process)

```bash
bun run build
bun run start
```

In production, Elysia serves the built PWA from `apps/web/dist`, stores the SQLite database in `data/app.db`, and caches synthesized audio in `data/audio/`.

### Example Caddyfile (HTTPS for iOS PWA & Microphone)

```caddyfile
chinese.example.com {
    reverse_proxy localhost:3001
}
```

## Roadmap (Iteration 2 — AI / Groq)

- AI-assisted flashcard creation (pinyin, radical breakdown, mnemonics, and beginner examples) cached in SQLite.
- Pronunciation practice via microphone using Groq Whisper (`whisper-large-v3-turbo`).
- Interactive AI mini-dialogues with gentle feedback.
- Daily usage quotas (`ai_usage` table) and optional `AI_PROXY_URL` / `AI_BASE_URL` support.
