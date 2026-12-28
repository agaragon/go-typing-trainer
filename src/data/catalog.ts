import type { Challenge, Difficulty, Language } from '../domain/types';
import languagesJson from './languages.json';
import goChallenges from './challenges/go.json';

/**
 * Challenge catalogue. Challenges are plain JSON: one file per language.
 * To add a language, add an entry to languages.json and register its file here.
 */
const CHALLENGE_FILES: Record<string, unknown[]> = {
  go: goChallenges,
};

const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: 'Fácil',
  medium: 'Médio',
  hard: 'Difícil',
};

export function parseChallenge(raw: unknown, languageId: string): Challenge {
  const r = raw as Record<string, unknown>;
  const ok =
    r !== null &&
    typeof r === 'object' &&
    typeof r.id === 'string' &&
    typeof r.title === 'string' &&
    typeof r.prompt === 'string' &&
    DIFFICULTIES.includes(r.difficulty as Difficulty) &&
    Array.isArray(r.symbols) &&
    r.symbols.every((s) => typeof s === 'string');
  if (!ok) throw new Error(`Invalid challenge in "${languageId}": ${JSON.stringify(raw)?.slice(0, 80)}`);
  return {
    id: r.id as string,
    languageId,
    title: r.title as string,
    prompt: r.prompt as string,
    difficulty: r.difficulty as Difficulty,
    symbols: r.symbols as string[],
  };
}

export function loadCatalog(
  languages: readonly Language[],
  files: Record<string, unknown[]>,
): { languages: Language[]; challenges: Challenge[] } {
  const challenges = languages.flatMap((lang) => (files[lang.id] ?? []).map((raw) => parseChallenge(raw, lang.id)));
  const ids = new Set<string>();
  for (const c of challenges) {
    if (ids.has(c.id)) throw new Error(`Duplicate challenge id "${c.id}"`);
    ids.add(c.id);
  }
  return { languages: [...languages], challenges };
}

export const CATALOG = loadCatalog(languagesJson as Language[], CHALLENGE_FILES);

export function randomChallenge(list: readonly Challenge[], random = Math.random, excludeId?: string): Challenge | undefined {
  const pool = list.length > 1 && excludeId ? list.filter((c) => c.id !== excludeId) : list;
  return pool[Math.floor(random() * pool.length)];
}
