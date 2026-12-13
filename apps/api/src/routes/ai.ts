import { Elysia, t } from 'elysia';
import { AiError, extractWordsFromPhoto, getAiQuota } from '../services/ai';

export const aiRoutes = new Elysia({ prefix: '/api/ai' })
  .get('/status', () => getAiQuota('photo_scan'))
  .post(
    '/extract-photo',
    async ({ body, set }) => {
      try {
        return await extractWordsFromPhoto(body.imageDataUrl);
      } catch (err) {
        if (err instanceof AiError) {
          set.status = err.status;
          return { code: err.code, error: err.message };
        }
        console.error('[AI] Unexpected error:', err);
        set.status = 500;
        return { error: 'Произошла ошибка при обработке фото' };
      }
    },
    {
      body: t.Object({
        imageDataUrl: t.String(),
      }),
    }
  );
