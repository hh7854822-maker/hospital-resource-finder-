import express from 'express';
import { body } from 'express-validator';
import { handleValidation } from '../middleware/validate.js';
import { ApiError } from '../middleware/errorHandler.js';
import { detectSpecialtiesFromText } from '../utils/specialtyDetector.js';
import { SPECIALTIES_SEED } from '../data/specialtiesData.js';

function getAiConfig() {
  if (process.env.GEMINI_API_KEY) {
    return { provider: 'gemini', apiKey: process.env.GEMINI_API_KEY };
  }
  if (process.env.ANTHROPIC_API_KEY) {
    return { provider: 'anthropic', apiKey: process.env.ANTHROPIC_API_KEY };
  }
  return null;
}

/**
 * Routes for medical specialty directory and privacy-safe text-only specialty detection.
 * Never accepts file uploads and never stores prescription text.
 * @param {import('better-sqlite3').Database} db
 */
export function createSpecialtiesRouter(db) {
  const router = express.Router();

  // GET /api/specialties
  router.get('/specialties', (req, res) => {
    const rows = db
      .prepare('SELECT id, name, synonyms_json, keywords_json FROM specialties ORDER BY name ASC')
      .all();

    const specialties = rows.map((r) => ({
      id: r.id,
      name: r.name,
      synonyms: JSON.parse(r.synonyms_json || '[]'),
      keywords: JSON.parse(r.keywords_json || '[]'),
    }));

    res.json({
      count: specialties.length,
      specialties,
    });
  });

  // GET /api/specialties/features (exposes whether optional AI enhancement key is configured)
  router.get('/specialties/features', (req, res) => {
    const ai = getAiConfig();
    res.json({
      aiEnhanceEnabled: Boolean(ai),
      aiProvider: ai ? ai.provider : null,
    });
  });

  // POST /api/specialties/detect (accepts text ONLY, never files, never persists text)
  router.post(
    '/specialties/detect',
    [
      body('text')
        .isString()
        .withMessage('text field must be a string')
        .isLength({ min: 1, max: 12000 })
        .withMessage('text must be between 1 and 12000 characters'),
    ],
    handleValidation,
    (req, res) => {
      const dbSpecs = db.prepare('SELECT name, synonyms_json, keywords_json FROM specialties').all();
      const catalog = dbSpecs.length
        ? dbSpecs.map((row) => {
            const seedMatch = SPECIALTIES_SEED.find(
              (s) => s.name.toLowerCase() === row.name.toLowerCase()
            );
            return {
              name: row.name,
              synonyms: JSON.parse(row.synonyms_json || '[]'),
              keywords: JSON.parse(row.keywords_json || '[]'),
              medicines: seedMatch?.medicines || [],
            };
          })
        : SPECIALTIES_SEED;

      const result = detectSpecialtiesFromText(req.body.text, catalog);
      res.json({
        ...result,
        disclaimer:
          'Maps text to candidate medical specialties only. Does not explain drugs, doses, or diagnoses.',
      });
    }
  );

  // POST /api/specialties/detect-ai (optional, hidden unless GEMINI_API_KEY or ANTHROPIC_API_KEY is set)
  router.post(
    '/specialties/detect-ai',
    [
      body('text').isString().isLength({ min: 1, max: 12000 }),
      body('consent').equals('true').withMessage('Explicit user consent is required'),
    ],
    handleValidation,
    async (req, res, next) => {
      const ai = getAiConfig();
      if (!ai) {
        return next(
          new ApiError(501, 'AI_NOT_CONFIGURED', 'Optional AI enhancement is not enabled on this server')
        );
      }

      const specNames = SPECIALTIES_SEED.map((s) => s.name).join(', ');
      const prompt = `You are a routing helper. Given the following user-confirmed prescription text, return ONLY a JSON array of up to 3 candidate medical specialties from this exact list: [${specNames}]. Each item must have keys: specialty, confidence ("High"|"Medium"), reason (plain short phrase). Do NOT explain drugs, doses, or diagnoses.\n\nText:\n${req.body.text.slice(0, 4000)}`;

      try {
        let rawReply = '';
        if (ai.provider === 'gemini') {
          const resp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${encodeURIComponent(ai.apiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
              }),
            }
          );
          const json = await resp.json();
          rawReply = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        } else {
          const resp = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': ai.apiKey,
              'anthropic-version': '2023-06-01',
            },
            body: JSON.stringify({
              model: 'claude-3-5-haiku-latest',
              max_tokens: 300,
              messages: [{ role: 'user', content: prompt }],
            }),
          });
          const json = await resp.json();
          rawReply = json?.content?.[0]?.text || '';
        }

        const match = rawReply.match(/\[[\s\S]*\]/);
        const parsed = match ? JSON.parse(match[0]) : [];
        const valid = Array.isArray(parsed)
          ? parsed
              .filter((c) => c && typeof c.specialty === 'string')
              .slice(0, 3)
          : [];

        return res.json({
          candidates: valid,
          defaultSpecialty: 'General Medicine',
          source: `ai-${ai.provider}`,
        });
      } catch {
        // Gracefully fall back to deterministic detector on external error
        const fallback = detectSpecialtiesFromText(req.body.text);
        return res.json({ ...fallback, source: 'deterministic-fallback' });
      }
    }
  );

  return router;
}
