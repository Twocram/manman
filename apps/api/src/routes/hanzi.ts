import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { Elysia } from 'elysia';

const require = createRequire(import.meta.url);
const HANZI_DATA_DIR = dirname(require.resolve('hanzi-writer-data/package.json'));

export const hanziRoutes = new Elysia({ prefix: '/api/hanzi' }).get(
  '/:char',
  async ({ params, set }) => {
    const decoded = decodeURIComponent(params.char).trim();
    const chars = [...decoded];
    if (chars.length !== 1) {
      set.status = 400;
      return { error: 'Expected a single Chinese character' };
    }

    const ch = chars[0]!;
    // Allow only CJK Unified Ideographs and extensions (prevent path traversal)
    if (!/^[\u3400-\u9FFF\uF900-\uFAFF]$/.test(ch)) {
      set.status = 400;
      return { error: 'Not a supported Chinese character' };
    }

    const filePath = join(HANZI_DATA_DIR, `${ch}.json`);
    if (!existsSync(filePath)) {
      set.status = 404;
      return { error: 'Character stroke data not found' };
    }

    const text = await Bun.file(filePath).text();
    return new Response(text, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  }
);
