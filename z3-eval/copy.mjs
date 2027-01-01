// Copies the official Z3 WebAssembly build (z3-solver on npm, MIT) to public/z3/,
// where the Z3 worker loads it from (src/evaluation/z3/z3.worker.ts).
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'node_modules', 'z3-solver', 'build');
const to = join(root, 'public', 'z3');
mkdirSync(to, { recursive: true });
for (const f of ['z3-built.js', 'z3-built.wasm']) {
  const src = join(from, f);
  const dst = join(to, f);
  let same = false;
  try {
    same = statSync(dst).size === statSync(src).size && statSync(dst).mtimeMs >= statSync(src).mtimeMs;
  } catch {
    /* not copied yet */
  }
  if (!same) copyFileSync(src, dst);
}
