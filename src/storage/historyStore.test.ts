import { describe, expect, it } from 'vitest';
import { HistoryStore, isQuotaError, MAX_SESSIONS, migrate, PreferencesStore, SCHEMA_VERSION, STORAGE_KEY } from './historyStore';
import { MemoryStorage, sessionFrom, typeScript } from '../test/factories';
import type { SessionRecord } from '../domain/types';

const session = (id: string, extra: Partial<SessionRecord> = {}) => sessionFrom(typeScript(['abc', '<']), { id, ...extra });

describe('HistoryStore', () => {
  it('starts empty', () => {
    expect(new HistoryStore(new MemoryStorage()).load()).toEqual({ sessions: [], status: 'empty', dropped: 0 });
  });

  it('round-trips sessions in a versioned envelope', () => {
    const storage = new MemoryStorage();
    const store = new HistoryStore(storage);
    store.add(session('a'));
    store.add(session('b'));
    const raw = JSON.parse(storage.getItem(STORAGE_KEY)!);
    expect(raw.version).toBe(SCHEMA_VERSION);
    const res = store.load();
    expect(res.status).toBe('ok');
    expect(res.sessions.map((s) => s.id)).toEqual(['a', 'b']);
  });

  it('quarantines unparseable data and starts over', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, '{not json');
    const res = new HistoryStore(storage, () => 42).load();
    expect(res.status).toBe('corrupt');
    expect(res.backupKey).toBe(`${STORAGE_KEY}:corrupt:42`);
    expect(storage.getItem(res.backupKey!)).toBe('{not json');
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('quarantines JSON with the wrong shape', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ hello: 'world' }));
    expect(new HistoryStore(storage).load().status).toBe('corrupt');
  });

  it('drops invalid sessions but keeps the valid ones', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: SCHEMA_VERSION, sessions: [session('ok'), { id: 'bad' }, null] }));
    const res = new HistoryStore(storage).load();
    expect(res.status).toBe('partial');
    expect(res.dropped).toBe(2);
    expect(res.sessions.map((s) => s.id)).toEqual(['ok']);
    // the cleaned list was written back
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).sessions).toHaveLength(1);
  });

  it('validates the optional code and evaluation fields', () => {
    const storage = new MemoryStorage();
    const good = session('good', { code: 'package main', evaluation: { verdict: 'passed', messages: [] } });
    const badVerdict = { ...session('v'), evaluation: { verdict: 'unavailable', messages: [] } };
    const badCode = { ...session('c'), code: 42 };
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: SCHEMA_VERSION, sessions: [good, badVerdict, badCode] }));
    const res = new HistoryStore(storage).load();
    expect(res.sessions).toEqual([good]);
  });

  it('migrates v1 data (no language) to the current schema', () => {
    const storage = new MemoryStorage();
    const { languageId: _l, layoutId: _k, ...legacy } = session('old');
    storage.setItem(STORAGE_KEY, JSON.stringify([legacy]));
    const res = new HistoryStore(storage).load();
    expect(res.status).toBe('ok');
    expect(res.sessions[0]).toMatchObject({ id: 'old', languageId: 'go', layoutId: 'us-ansi' });
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).version).toBe(SCHEMA_VERSION);
    expect(migrate({ version: 2, sessions: [] })).toEqual({ version: 2, sessions: [] });
  });

  it('never overwrites data from a newer version', () => {
    const storage = new MemoryStorage();
    const raw = JSON.stringify({ version: SCHEMA_VERSION + 1, sessions: [] });
    storage.setItem(STORAGE_KEY, raw);
    const store = new HistoryStore(storage);
    expect(store.load().status).toBe('unsupported');
    expect(() => store.add(session('x'))).toThrow();
    expect(storage.getItem(STORAGE_KEY)).toBe(raw);
  });

  it('trims the oldest sessions when the quota is exceeded', () => {
    const one = JSON.stringify({ version: SCHEMA_VERSION, sessions: [session('x')] }).length;
    const storage = new MemoryStorage(one * 5);
    const store = new HistoryStore(storage);
    for (let i = 0; i < 12; i++) store.add(session(`s${i}`));
    const ids = store.load().sessions.map((s) => s.id);
    expect(ids.at(-1)).toBe('s11');
    expect(ids.length).toBeLessThan(12);
  });

  it('caps the number of stored sessions', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: SCHEMA_VERSION, sessions: Array.from({ length: MAX_SESSIONS }, (_, i) => session(`s${i}`)) }),
    );
    const list = new HistoryStore(storage).add(session('new'));
    expect(list).toHaveLength(MAX_SESSIONS);
    expect(list[0]?.id).toBe('s1');
  });

  it('updates, exports and clears', () => {
    const store = new HistoryStore(new MemoryStorage(), () => 7);
    store.add(session('a'));
    expect(store.update('a', { inputSource: 'virtual' })[0]?.inputSource).toBe('virtual');
    const exported = JSON.parse(store.exportJson());
    expect(exported).toMatchObject({ version: SCHEMA_VERSION, exportedAt: 7 });
    expect(exported.sessions).toHaveLength(1);
    store.clear();
    expect(store.load().status).toBe('empty');
  });

  it('works without storage', () => {
    const store = new HistoryStore(null);
    expect(store.load().status).toBe('unavailable');
    expect(store.add(session('a'))).toHaveLength(1); // kept in memory only
  });

  it('recognises quota errors', () => {
    expect(isQuotaError(new DOMException('x', 'QuotaExceededError'))).toBe(true);
    expect(isQuotaError(new Error('x'))).toBe(false);
  });
});

describe('PreferencesStore', () => {
  it('merges stored values with defaults and survives garbage', () => {
    const storage = new MemoryStorage();
    const prefs = new PreferencesStore(storage);
    expect(prefs.get({ a: 1, b: 2 })).toEqual({ a: 1, b: 2 });
    prefs.set({ a: 5 });
    expect(prefs.get({ a: 1, b: 2 })).toEqual({ a: 5, b: 2 });
    storage.setItem(PreferencesStore.KEY, '{oops');
    expect(prefs.get({ a: 1 })).toEqual({ a: 1 });
  });
});
