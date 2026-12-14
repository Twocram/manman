import { Elysia, t } from 'elysia';
import {
  AiError,
  enrichWordInput,
  explainWord,
  extractWordsFromPhoto,
  extractWordsFromText,
  getAiStatus,
  runAiDialogueTurn,
  transcribeChineseAudio,
} from '../services/ai';

function handleAiError(err: unknown, set: { status?: number | string }) {
  if (err instanceof AiError) {
    set.status = err.status;
    return { code: err.code, error: err.message };
  }
  console.error('[AI] Unexpected error:', err);
  set.status = 500;
  return { error: 'Произошла ошибка при обращении к ИИ' };
}

export const aiRoutes = new Elysia({ prefix: '/api/ai' })
  .get('/status', () => getAiStatus())
  .post(
    '/extract-photo',
    async ({ body, set }) => {
      try {
        return await extractWordsFromPhoto(body.imageDataUrl);
      } catch (err) {
        return handleAiError(err, set);
      }
    },
    {
      body: t.Object({
        imageDataUrl: t.String(),
      }),
    }
  )
  .post(
    '/extract-text',
    async ({ body, set }) => {
      try {
        return await extractWordsFromText(body.text);
      } catch (err) {
        return handleAiError(err, set);
      }
    },
    {
      body: t.Object({
        text: t.String(),
      }),
    }
  )
  .post(
    '/enrich-word',
    async ({ body, set }) => {
      try {
        return await enrichWordInput(body.input);
      } catch (err) {
        return handleAiError(err, set);
      }
    },
    {
      body: t.Object({
        input: t.String(),
      }),
    }
  )
  .post(
    '/explain',
    async ({ body, set }) => {
      try {
        return await explainWord(body.wordId);
      } catch (err) {
        return handleAiError(err, set);
      }
    },
    {
      body: t.Object({
        wordId: t.Number(),
      }),
    }
  )
  .post(
    '/pronunciation',
    async ({ body, set }) => {
      try {
        return await transcribeChineseAudio(body.audio, body.targetHanzi);
      } catch (err) {
        return handleAiError(err, set);
      }
    },
    {
      body: t.Object({
        audio: t.File(),
        targetHanzi: t.Optional(t.String()),
      }),
    }
  )
  .post(
    '/chat',
    async ({ body, set }) => {
      try {
        const level = ([1, 2, 3].includes(body.hskLevel) ? body.hskLevel : 1) as 1 | 2 | 3;
        return await runAiDialogueTurn({
          scenario: body.scenario,
          hskLevel: level,
          history: body.history,
          userMessage: body.userMessage,
        });
      } catch (err) {
        return handleAiError(err, set);
      }
    },
    {
      body: t.Object({
        scenario: t.String(),
        hskLevel: t.Number(),
        history: t.Array(
          t.Object({
            role: t.Union([t.Literal('user'), t.Literal('assistant')]),
            text: t.String(),
          })
        ),
        userMessage: t.Optional(t.String()),
      }),
    }
  );
