/** Loads the TLA+ engine from public/tla in Node (tests and the reference checks). */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { loadEngine, type TlaEngine, type TreeSitterModule } from './engine';

const dir = fileURLToPath(new URL('../../../public/tla/', import.meta.url));

let engine: Promise<TlaEngine> | null = null;

/** tree-sitter.js is a CommonJS/browser script, but package.json says "type": "module": load it as CommonJS by hand. */
function requireTreeSitter(): TreeSitterModule {
  const module = { exports: {} as unknown };
  const run = new Function('module', 'exports', 'require', '__filename', '__dirname', readFileSync(`${dir}tree-sitter.js`, 'utf8'));
  run(module, module.exports, createRequire(import.meta.url), `${dir}tree-sitter.js`, dir);
  return module.exports as TreeSitterModule;
}

export function nodeEngine(): Promise<TlaEngine> {
  engine ??= loadEngine({
    TreeSitter: requireTreeSitter(),
    initOptions: { locateFile: (name) => `${dir}${name}` },
    language: new Uint8Array(readFileSync(`${dir}tree-sitter-tlaplus.wasm`)),
    spectacleSource: readFileSync(`${dir}spectacle.js`, 'utf8'),
  });
  return engine;
}
