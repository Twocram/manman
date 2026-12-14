import './env';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { cors } from '@elysiajs/cors';
import { Elysia } from 'elysia';
import { initSchema } from './db/schema';
import { seedDialoguesIfMissing } from './db/seed-dialogues';
import { seedHsk1IfEmpty } from './db/seed-hsk1';
import { seedHsk23IfMissing } from './db/seed-hsk23';
import { seedExpandedHskIfMissing } from './db/seed-hsk-expanded';
import { seedDailyPhrasesIfEmpty } from './db/seed-phrases';
import { seedStoriesIfEmpty } from './db/seed-stories';
import { aiRoutes } from './routes/ai';
import { authRoutes } from './routes/auth';
import { dialoguesRoutes } from './routes/dialogues';
import { hanziRoutes } from './routes/hanzi';
import { phrasesRoutes } from './routes/phrases';
import { settingsRoutes } from './routes/settings';
import { storiesRoutes } from './routes/stories';
import { studyRoutes } from './routes/study';
import { ttsRoutes } from './routes/tts';
import { wordsRoutes } from './routes/words';
import { isPinEnabled, SESSION_COOKIE, verifySessionToken } from './services/auth';

initSchema();
seedHsk1IfEmpty();
seedHsk23IfMissing();
seedExpandedHskIfMissing();
seedDialoguesIfMissing();
seedDailyPhrasesIfEmpty();
seedStoriesIfEmpty();

const WEB_DIST_DIR = resolve(import.meta.dir, '../../web/dist');
const IS_PROD = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '0.0.0.0';

const app = new Elysia()
  .use(
    cors({
      origin: true,
      credentials: true,
    })
  )
  .get('/api/health', () => ({ ok: true, app: 'manman', iteration: 1 }))
  .use(authRoutes)
  // Guard protected API routes when PIN lock is active
  .onBeforeHandle(({ path, cookie, set }) => {
    if (!path.startsWith('/api/')) return;
    if (path.startsWith('/api/auth/') || path === '/api/health') return;
    if (!isPinEnabled()) return;

    const token = cookie[SESSION_COOKIE]?.value as string | undefined;
    if (!verifySessionToken(token)) {
      set.status = 401;
      return { error: 'UNAUTHORIZED', message: 'Введите PIN-код' };
    }
  })
  .use(wordsRoutes)
  .use(studyRoutes)
  .use(dialoguesRoutes)
  .use(storiesRoutes)
  .use(phrasesRoutes)
  .use(aiRoutes)
  .use(ttsRoutes)
  .use(hanziRoutes)
  .use(settingsRoutes);

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function getMimeType(filePath: string): string {
  const dot = filePath.lastIndexOf('.');
  const ext = dot >= 0 ? filePath.slice(dot).toLowerCase() : '';
  return MIME_TYPES[ext] || 'application/octet-stream';
}

// In production (or whenever dist exists), serve the built Vue PWA with SPA fallback
if (IS_PROD || existsSync(join(WEB_DIST_DIR, 'index.html'))) {
  app.get('/*', async ({ path }) => {
    if (path.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const cleanPath = path === '/' ? 'index.html' : path.replace(/^\/+/, '');
    const candidate = resolve(WEB_DIST_DIR, cleanPath);

    // Ensure candidate stays inside WEB_DIST_DIR
    if (candidate.startsWith(WEB_DIST_DIR) && existsSync(candidate)) {
      const file = Bun.file(candidate);
      if (file.size > 0) {
        return new Response(file, {
          headers: { 'Content-Type': getMimeType(candidate) },
        });
      }
    }

    const indexFile = join(WEB_DIST_DIR, 'index.html');
    if (existsSync(indexFile)) {
      return new Response(Bun.file(indexFile), {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    return new Response('Frontend build not found. Run `bun run build`.', { status: 404 });
  });
}

app.listen({ port: PORT, hostname: HOST });

console.log(`🏮 慢慢 (Mànmàn) API running at http://${HOST}:${PORT}`);

export type App = typeof app;
