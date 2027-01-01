import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

/** Files never precached: the service worker itself and the evaluators (17 MB Go, 1 MB TLA+, 40 MB Z3; cached on first use). */
const SKIP = new Set(['sw.js', 'wasm/goeval.wasm']);
const SKIP_DIRS = ['tla/', 'z3/'];

function listFiles(dir: string, root = dir): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    return e.isDirectory() ? listFiles(full, root) : [relative(root, full).split(sep).join('/')];
  });
}

/** Lists the files to precache and a version that changes whenever any of them changes. */
export function precacheManifest(outDir: string): { version: string; files: string[] } {
  const files = listFiles(outDir)
    .filter((f) => !SKIP.has(f) && !SKIP_DIRS.some((d) => f.startsWith(d)) && !f.endsWith('.map'))
    .sort();
  const hash = createHash('sha256');
  // The worker's own code counts too: changing the caching rules starts a fresh cache.
  for (const f of ['sw.js', ...files].filter((f) => f !== 'sw.js' || existsSync(join(outDir, f)))) {
    hash.update(f).update(readFileSync(join(outDir, f)));
  }
  return { version: hash.digest('hex').slice(0, 12), files };
}

/**
 * Injects the precache list into dist/sw.js after the build, so a new deploy
 * gets a new cache (and old caches are deleted on activate).
 */
export function pwaPrecache(): Plugin {
  let outDir = 'dist';
  return {
    name: 'pwa-precache',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    closeBundle() {
      const sw = join(outDir, 'sw.js');
      const manifest = precacheManifest(outDir);
      const code = readFileSync(sw, 'utf8');
      writeFileSync(sw, `self.__PRECACHE__ = ${JSON.stringify(manifest)};\n${code}`);
    },
  };
}
