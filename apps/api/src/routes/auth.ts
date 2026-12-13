import { Elysia, t } from 'elysia';
import {
  createSessionToken,
  isPinEnabled,
  SESSION_COOKIE,
  setPin,
  verifyPin,
  verifySessionToken,
} from '../services/auth';

const NINETY_DAYS = 60 * 60 * 24 * 90;

function isHttpsRequest(request: Request, headers: Record<string, string | undefined>): boolean {
  return (
    headers['x-forwarded-proto'] === 'https' ||
    request.url.startsWith('https://')
  );
}

export const authRoutes = new Elysia({ prefix: '/api/auth' })
  .get('/status', ({ cookie }) => {
    const token = cookie[SESSION_COOKIE]?.value as string | undefined;
    const pinEnabled = isPinEnabled();
    const authenticated = !pinEnabled || verifySessionToken(token);
    return { pinEnabled, authenticated };
  })
  .post(
    '/login',
    ({ body, cookie, set, request, headers }) => {
      if (!verifyPin(body.pin)) {
        set.status = 401;
        return { ok: false, error: 'Неверный PIN-код' };
      }
      const token = createSessionToken();
      cookie[SESSION_COOKIE].set({
        value: token,
        httpOnly: true,
        sameSite: 'lax',
        secure: isHttpsRequest(request, headers),
        path: '/',
        maxAge: NINETY_DAYS,
      });
      return { ok: true };
    },
    {
      body: t.Object({
        pin: t.String(),
      }),
    }
  )
  .post('/logout', ({ cookie }) => {
    cookie[SESSION_COOKIE].set({
      value: '',
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
    return { ok: true };
  })
  .post(
    '/pin',
    ({ body, cookie, set, request, headers }) => {
      const token = cookie[SESSION_COOKIE]?.value as string | undefined;
      if (isPinEnabled() && !verifySessionToken(token)) {
        set.status = 401;
        return { ok: false, error: 'Требуется авторизация' };
      }

      const trimmed = body.newPin.trim();
      if (trimmed !== '' && !/^\d{4,8}$/.test(trimmed)) {
        set.status = 400;
        return { ok: false, error: 'PIN должен содержать от 4 до 8 цифр' };
      }

      setPin(trimmed === '' ? null : trimmed);

      if (trimmed !== '') {
        cookie[SESSION_COOKIE].set({
          value: createSessionToken(),
          httpOnly: true,
          sameSite: 'lax',
          secure: isHttpsRequest(request, headers),
          path: '/',
          maxAge: NINETY_DAYS,
        });
      }

      return { ok: true, pinEnabled: isPinEnabled() };
    },
    {
      body: t.Object({
        newPin: t.String(),
      }),
    }
  );
