import { SPECIALTIES_SEED } from '../data/specialtiesData.js';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findWholePhrase(textLower, phrase) {
  const clean = phrase.trim().toLowerCase();
  if (!clean) return false;
  const re = new RegExp(`(^|[^a-z0-9])${escapeRegex(clean)}([^a-z0-9]|$)`, 'i');
  return re.test(textLower);
}

/**
 * Rule-based deterministic specialty detector (no paid API keys required).
 * Priority order:
 *  (a) Printed specialty, department, or doctor qualification line (High confidence)
 *  (b) Diagnosis or complaint keyword list per specialty (Medium confidence)
 *  (c) Curated medicine-name to specialty lookup (Low-Medium confidence)
 *
 * Strictly maps text to candidate specialties; never explains doses or gives medical advice.
 *
 * @param {string} rawText
 * @param {Array<{name: string, synonyms?: string[], keywords?: string[], medicines?: string[]}>} [catalog]
 * @returns {{ candidates: Array<{ specialty: string, confidence: string, reason: string, tier: number }>, defaultSpecialty: string }}
 */
export function detectSpecialtiesFromText(rawText, catalog = SPECIALTIES_SEED) {
  const text = String(rawText || '').trim();
  if (!text) {
    return { candidates: [], defaultSpecialty: 'General Medicine' };
  }

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const headerText = lines.slice(0, 6).join(' \n ');
  const fullLower = text.toLowerCase();
  const headerLower = headerText.toLowerCase();

  const scores = new Map();

  const recordMatch = (specialty, tier, points, reason, confidence) => {
    const prev = scores.get(specialty);
    if (!prev) {
      scores.set(specialty, {
        specialty,
        tier,
        score: points,
        confidence,
        reason,
      });
    } else {
      prev.score += points;
      if (tier < prev.tier) {
        prev.tier = tier;
        prev.confidence = confidence;
        prev.reason = reason;
      }
    }
  };

  for (const spec of catalog) {
    const synonyms = [spec.name, ...(spec.synonyms || [])];

    // (a) Priority 1: Specialty / department / qualification printed in letterhead or body
    for (const term of synonyms) {
      if (findWholePhrase(headerLower, term)) {
        recordMatch(
          spec.name,
          1,
          100,
          `Found '${term}' in prescription header or doctor qualification`,
          'High'
        );
        break;
      }
      if (findWholePhrase(fullLower, term)) {
        recordMatch(
          spec.name,
          1,
          85,
          `Found '${term}' in prescription text`,
          'High'
        );
        break;
      }
    }

    // (b) Priority 2: Diagnosis or complaint keywords
    for (const kw of spec.keywords || []) {
      if (findWholePhrase(fullLower, kw)) {
        recordMatch(
          spec.name,
          2,
          45,
          `Matched complaint or diagnosis keyword '${kw}'`,
          'Medium'
        );
        break;
      }
    }

    // (c) Priority 3: Curated medicine-name lookup
    for (const med of spec.medicines || []) {
      if (findWholePhrase(fullLower, med)) {
        recordMatch(
          spec.name,
          3,
          20,
          `Matched medicine '${med}' commonly associated with ${spec.name}`,
          'Low-Medium'
        );
        break;
      }
    }
  }

  const ranked = Array.from(scores.values())
    .sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier;
      return b.score - a.score;
    })
    .slice(0, 3)
    .map(({ specialty, confidence, reason }) => ({
      specialty,
      confidence,
      reason,
    }));

  return {
    candidates: ranked,
    defaultSpecialty: 'General Medicine',
  };
}
