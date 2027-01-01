// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { precacheManifest, pwaPrecache } from './precache';

function fakeDist() {
  const dir = mkdtempSync(join(tmpdir(), 'dist-'));
  mkdirSync(join(dir, 'assets'));
  mkdirSync(join(dir, 'wasm'));
  writeFileSync(join(dir, 'index.html'), '<html>');
  writeFileSync(join(dir, 'sw.js'), '// sw');
  writeFileSync(join(dir, 'assets', 'index-abc.js'), 'js');
  writeFileSync(join(dir, 'assets', 'index-abc.js.map'), '{}');
  writeFileSync(join(dir, 'wasm', 'goeval.wasm'), 'big');
  writeFileSync(join(dir, 'wasm', 'eval-worker.js'), 'w');
  mkdirSync(join(dir, 'tla'));
  writeFileSync(join(dir, 'tla', 'tree-sitter-tlaplus.wasm'), 'big');
  mkdirSync(join(dir, 'z3'));
  writeFileSync(join(dir, 'z3', 'z3-built.wasm'), 'big');
  return dir;
}

describe('precache', () => {
  it('lists the app shell but not the service worker, maps or the evaluators', () => {
    const dir = fakeDist();
    const m = precacheManifest(dir);
    expect(m.files).toEqual(['assets/index-abc.js', 'index.html', 'wasm/eval-worker.js']);
    expect(m.version).toMatch(/^[0-9a-f]{12}$/);
    writeFileSync(join(dir, 'assets', 'index-abc.js'), 'changed');
    expect(precacheManifest(dir).version).not.toBe(m.version);
  });

  it('injects the list into sw.js after the build', () => {
    const dir = fakeDist();
    const plugin = pwaPrecache() as unknown as {
      configResolved: (c: { root: string; build: { outDir: string } }) => void;
      closeBundle: () => void;
    };
    plugin.configResolved({ root: dir, build: { outDir: '.' } });
    plugin.closeBundle();
    const sw = readFileSync(join(dir, 'sw.js'), 'utf8');
    expect(sw).toMatch(/^self\.__PRECACHE__ = \{"version":"[0-9a-f]{12}","files":\["assets\/index-abc\.js"/);
    expect(sw).toContain('// sw');
  });
});
