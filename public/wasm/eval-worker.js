/* global Go, goCheck, goRun */
// Web Worker hosting the Go evaluator (goeval.wasm). One request at a time:
//   { id, type: 'check', source, requirements } → { id, result }
//   { id, type: 'run', source, tests }          → { id, result }
// The page enforces the time limit by terminating this worker. If the Go
// runtime aborts (deadlock, panic in a goroutine) goRun returns undefined and
// the worker reports `exited`; the page then replaces it.
importScripts('wasm_exec.js');

const ready = (async () => {
  const go = new Go();
  const response = await fetch('goeval.wasm');
  if (!response.ok) throw new Error(`goeval.wasm: HTTP ${response.status}`);
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), go.importObject);
  go.run(instance);
})();

self.onmessage = async ({ data }) => {
  try {
    await ready;
  } catch (err) {
    self.postMessage({ id: data.id, error: String(err.message || err) });
    return;
  }
  const raw =
    data.type === 'check'
      ? goCheck(data.source, JSON.stringify(data.requirements || {}))
      : goRun(data.source, data.tests);
  self.postMessage(raw === undefined ? { id: data.id, exited: true } : { id: data.id, result: JSON.parse(raw) });
};
