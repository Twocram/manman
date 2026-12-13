import { createHmac, timingSafeEqual } from 'node:crypto';
import { db } from '../db/schema';

const SESSION_COOKIE = 'manman_session';
const SECRET = process.env.SESSION_SECRET || 'manman-local-cozy-secret-key';

function getStoredPinHash(): string | null {
  const row = db
    .query<{ value: string }, [string]>('SELECT value FROM settings WHERE key = ?')
    .get('pin_hash');
  if (row && row.value.trim() !== '') {
    return row.value;
  }
  const envPin = process.env.APP_PIN?.trim();
  if (envPin) {
    return hashPin(envPin);
  }
  return null;
}

export function hashPin(pin: string): string {
  return createHmac('sha256', SECRET).update(`pin:${pin.trim()}`).digest('hex');
}

export function isPinEnabled(): boolean {
  return getStoredPinHash() !== null;
}

export function verifyPin(pin: string): boolean {
  const expected = getStoredPinHash();
  if (!expected) return true;
  const actual = hashPin(pin);
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function setPin(newPin: string | null): void {
  if (!newPin || newPin.trim() === '') {
    db.prepare('DELETE FROM settings WHERE key = ?').run('pin_hash');
    return;
  }
  const hash = hashPin(newPin);
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run('pin_hash', hash);
}

export function createSessionToken(): string {
  const payload = `ok.${Date.now()}`;
  const sig = createHmac('sha256', SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!isPinEnabled()) return true;
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [prefix, ts, sig] = parts;
  if (prefix !== 'ok' || !ts || !sig) return false;
  const expectedSig = createHmac('sha256', SECRET)
    .update(`${prefix}.${ts}`)
    .digest('hex');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export { SESSION_COOKIE };
