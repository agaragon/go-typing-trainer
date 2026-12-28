import { describe, expect, it, vi } from 'vitest';
import { fromRemote, mergeSessions, toRemote } from './merge';
import { generateSyncKey, isValidSyncKey, parseSyncInput, SYNC_KEY_LENGTH, syncLink } from './syncKey';
import { SYNC_STATE_KEY, SyncService, type SyncStatus } from './syncService';
import { HistoryStore } from '../storage/historyStore';
import { MemoryStorage, sessionFrom, typeScript } from '../test/factories';
import { FakeRemote } from '../test/fakeRemote';

const KEY_A = 'a'.repeat(26);
const KEY_B = 'b'.repeat(26);
const session = (id: string, extra = {}) => sessionFrom(typeScript(['go']), { id, endedAt: 100, ...extra });

describe('syncKey', () => {
  it('generates valid, distinct keys', () => {
    const k = generateSyncKey();
    expect(k).toHaveLength(SYNC_KEY_LENGTH);
    expect(isValidSyncKey(k)).toBe(true);
    expect(generateSyncKey()).not.toBe(k);
  });

  it('rejects biased bytes (rejection sampling)', () => {
    let call = 0;
    const bytes = (n: number) => new Uint8Array(n).fill(call++ === 0 ? 255 : 1);
    expect(generateSyncKey(bytes)).toBe('1'.repeat(SYNC_KEY_LENGTH));
  });

  it('parses codes and links', () => {
    expect(parseSyncInput(` ${KEY_A.toUpperCase()} `)).toBe(KEY_A);
    expect(parseSyncInput(`https://x.dev/app/#sync=${KEY_A}`)).toBe(KEY_A);
    expect(parseSyncInput('#sync=short')).toBeNull();
    expect(parseSyncInput('')).toBeNull();
    expect(syncLink('https://x.dev/app/#old', KEY_A)).toBe(`https://x.dev/app/#sync=${KEY_A}`);
  });
});

describe('merge', () => {
  it('unions by id and lets the newest edit win', () => {
    const local = [session('1'), session('2', { inputSource: 'physical', updatedAt: 500 })];
    const remote = [session('2', { inputSource: 'virtual', updatedAt: 400 }), session('3', { endedAt: 50 })];
    const merged = mergeSessions(local, remote);
    expect(merged.map((s) => s.id)).toEqual(['3', '1', '2']);
    expect(merged.find((s) => s.id === '2')?.inputSource).toBe('physical');
    const newer = mergeSessions(local, [session('2', { inputSource: 'virtual', updatedAt: 900 })]);
    expect(newer.find((s) => s.id === '2')?.inputSource).toBe('virtual');
  });

  it('round-trips through the remote shape', () => {
    const s = session('x');
    const r = toRemote(s);
    expect(typeof r.charStats).toBe('string');
    expect(r.updatedAt).toBe(100);
    expect(fromRemote(r)).toEqual({ ...s, updatedAt: 100 });
    expect(fromRemote({ ...r, charStats: '{bad' })).toBeNull();
    // Optional fields are omitted, never sent as undefined.
    expect('code' in r || 'evaluation' in r).toBe(false);
    const evaluated = session('y', { code: 'package main', evaluation: { verdict: 'failed', messages: ['Sum() = 1'] } });
    expect(fromRemote(toRemote(evaluated))).toEqual({ ...evaluated, updatedAt: 100 });
  });
});

function device(remote: FakeRemote, key?: string) {
  const storage = new MemoryStorage();
  const store = new HistoryStore(storage);
  if (key) storage.setItem(SYNC_STATE_KEY, JSON.stringify({ key, outbox: [] }));
  const sync = new SyncService(store, remote, storage, () => 1234);
  return { storage, store, sync };
}

describe('SyncService', () => {
  it('uploads existing local history on first run under a fresh key', async () => {
    const remote = new FakeRemote();
    const storage = new MemoryStorage();
    const store = new HistoryStore(storage);
    store.add(session('old'));
    const sync = new SyncService(store, remote, storage, () => 1, () => KEY_A);
    expect(sync.key).toBe(KEY_A);
    expect(sync.status.pending).toBe(1);
    await sync.sync();
    expect([...remote.data.get(KEY_A)!.keys()]).toEqual(['old']);
    expect(sync.status).toEqual({ state: 'synced', pending: 0, lastSyncedAt: 1 });
  });

  it('keeps the key across reloads and survives a corrupted sync state', () => {
    const { storage, store } = device(new FakeRemote(), KEY_A);
    expect(new SyncService(store, new FakeRemote(), storage).key).toBe(KEY_A);
    storage.setItem(SYNC_STATE_KEY, '{oops');
    expect(new SyncService(store, new FakeRemote(), storage).key).not.toBe(KEY_A);
  });

  it('shares sessions between two devices with the same key', async () => {
    const remote = new FakeRemote();
    const phone = device(remote, KEY_A);
    const laptop = device(remote, KEY_A);
    phone.store.add(session('p1'));
    phone.sync.enqueue('p1');
    laptop.store.add(session('l1', { endedAt: 200 }));
    laptop.sync.enqueue('l1');
    await phone.sync.sync();
    const merged = await laptop.sync.sync();
    expect(merged.map((s) => s.id)).toEqual(['p1', 'l1']);
    expect((await phone.sync.sync()).map((s) => s.id)).toEqual(['p1', 'l1']);
  });

  it('keeps the outbox while offline and flushes it later', async () => {
    const remote = new FakeRemote();
    const d = device(remote, KEY_A);
    d.store.add(session('s1'));
    d.sync.enqueue('s1');
    d.sync.enqueue('s1'); // deduplicated
    remote.failing = true;
    const statuses: SyncStatus[] = [];
    d.sync.subscribe((s) => statuses.push(s));
    const result = await d.sync.sync();
    expect(result.map((s) => s.id)).toEqual(['s1']); // local data is still returned
    expect(d.sync.status).toMatchObject({ state: 'error', pending: 1, message: 'network down' });
    expect(statuses[0]?.state).toBe('syncing');
    // the outbox survives a reload
    const reloaded = new SyncService(d.store, remote, d.storage);
    remote.failing = false;
    await reloaded.sync();
    expect(remote.data.get(KEY_A)?.has('s1')).toBe(true);
    expect(reloaded.status.pending).toBe(0);
  });

  it('serialises concurrent syncs', async () => {
    const remote = new FakeRemote();
    const d = device(remote, KEY_A);
    d.store.add(session('s1'));
    d.sync.enqueue('s1');
    await Promise.all([d.sync.sync(), d.sync.sync()]);
    expect(remote.calls).toEqual(['upsert:s1', 'list', 'list']);
  });

  it('joining another key uploads the local history there', async () => {
    const remote = new FakeRemote();
    const d = device(remote, KEY_A);
    d.store.add(session('mine'));
    d.sync.setKey('invalid');
    expect(d.sync.key).toBe(KEY_A);
    d.sync.setKey(KEY_B);
    expect(d.sync.key).toBe(KEY_B);
    await d.sync.sync();
    expect(remote.data.get(KEY_B)?.has('mine')).toBe(true);
  });

  it('skips outbox ids that no longer exist locally and clears the remote copy', async () => {
    const remote = new FakeRemote();
    const d = device(remote, KEY_A);
    d.sync.enqueue('ghost');
    await d.sync.sync();
    expect(remote.calls).toEqual(['list']);
    await remote.upsert(KEY_A, toRemote(session('x')));
    await d.sync.clearRemote();
    expect(remote.data.has(KEY_A)).toBe(false);
  });

  it('reports "sem conexão" when the browser is offline', async () => {
    const remote = new FakeRemote();
    remote.failing = true;
    const d = device(remote, KEY_A);
    const spy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await d.sync.sync();
    expect(d.sync.status).toMatchObject({ state: 'error', message: 'sem conexão' });
    spy.mockRestore();
  });
});
