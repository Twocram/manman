import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Loads the workspace root `.env` when running via `bun --filter @manman/api dev`,
 * since Bun only auto-loads `.env` from the package cwd (`apps/api`).
 * Existing process.env values always take precedence.
 */
const ROOT_ENV_PATH = resolve(import.meta.dir, '../../../.env');

if (existsSync(ROOT_ENV_PATH)) {
  const content = readFileSync(ROOT_ENV_PATH, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key && (process.env[key] === undefined || process.env[key] === '')) {
      process.env[key] = val;
    }
  }
}
