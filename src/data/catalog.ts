import type { Challenge, Difficulty, DocLink, Language, Requirements } from '../domain/types';
import languagesJson from './languages.json';
import goChallenges from './challenges/go.json';
import rustChallenges from './challenges/rust.json';
import tlaChallenges from './challenges/tla.json';
import z3Challenges from './challenges/z3.json';

/**
 * Challenge catalogue. Challenges are plain data: one JSON file per language,
 * plus one tests file per challenge (`challenges/<lang>-tests/<id>.<ext>`).
 * To add a language, add an entry to languages.json and register its files here.
 */
export interface LanguageFiles {
  challenges: unknown[];
  /** Challenge id → tests source. */
  tests: Record<string, string>;
}

/** Vite turns this into a map of path → file content at build time. */
const goTestFiles = import.meta.glob<string>('./challenges/go-tests/*.go', { query: '?raw', import: 'default', eager: true });
const rustTestFiles = import.meta.glob<string>('./challenges/rust-tests/*.rs', { query: '?raw', import: 'default', eager: true });
const tlaTestFiles = import.meta.glob<string>('./challenges/tla-tests/*.cfg', { query: '?raw', import: 'default', eager: true });
const z3TestFiles = import.meta.glob<string>('./challenges/z3-tests/*.cfg', { query: '?raw', import: 'default', eager: true });

const CHALLENGE_FILES: Record<string, LanguageFiles> = {
  go: { challenges: goChallenges, tests: byBasename(goTestFiles) },
  rust: { challenges: rustChallenges, tests: byBasename(rustTestFiles) },
  tla: { challenges: tlaChallenges, tests: byBasename(tlaTestFiles) },
  z3: { challenges: z3Challenges, tests: byBasename(z3TestFiles) },
};

export function byBasename(files: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(files).map(([path, src]) => [path.split('/').pop()!.replace(/\.[^.]+$/, ''), src]));
}

const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: 'Fácil',
  medium: 'Médio',
  hard: 'Difícil',
};

function isRequirements(x: unknown): x is Requirements {
  if (x === undefined) return true;
  if (!x || typeof x !== 'object') return false;
  const r = x as Requirements;
  const funcsOk = r.funcs === undefined || (typeof r.funcs === 'object' && Object.values(r.funcs).every((v) => typeof v === 'string'));
  const strings = (v: unknown) => v === undefined || (Array.isArray(v) && v.every((u) => typeof u === 'string'));
  return funcsOk && strings(r.uses) && strings(r.defs) && strings(r.vars);
}

function isDocs(x: unknown): x is DocLink[] | undefined {
  if (x === undefined) return true;
  return (
    Array.isArray(x) &&
    x.every((d) => d && typeof d === 'object' && typeof d.title === 'string' && d.title !== '' && typeof d.url === 'string' && /^https:\/\/\S+$/.test(d.url))
  );
}

export function parseChallenge(raw: unknown, languageId: string, tests?: string): Challenge {
  const r = raw as Record<string, unknown>;
  const ok =
    r !== null &&
    typeof r === 'object' &&
    typeof r.id === 'string' &&
    typeof r.title === 'string' &&
    typeof r.prompt === 'string' &&
    DIFFICULTIES.includes(r.difficulty as Difficulty) &&
    Array.isArray(r.symbols) &&
    r.symbols.every((s) => typeof s === 'string') &&
    isRequirements(r.requirements) &&
    isDocs(r.docs);
  if (!ok) throw new Error(`Invalid challenge in "${languageId}": ${JSON.stringify(raw)?.slice(0, 80)}`);
  return {
    id: r.id as string,
    languageId,
    title: r.title as string,
    prompt: r.prompt as string,
    difficulty: r.difficulty as Difficulty,
    symbols: r.symbols as string[],
    docs: (r.docs as DocLink[] | undefined) ?? [],
    ...(tests !== undefined && { evaluation: { requirements: (r.requirements as Requirements) ?? {}, tests } }),
  };
}

export function loadCatalog(
  languages: readonly Language[],
  files: Record<string, LanguageFiles>,
): { languages: Language[]; challenges: Challenge[] } {
  const challenges = languages.flatMap((lang) => {
    const f = files[lang.id];
    if (!f) return [];
    return f.challenges.map((raw) => parseChallenge(raw, lang.id, f.tests[(raw as { id?: string })?.id ?? '']));
  });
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
