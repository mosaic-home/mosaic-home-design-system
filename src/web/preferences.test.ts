import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPreferenceStore, type PreferenceStorage, type PreferenceStore } from './preferences.ts';

const KEY = 'test.preferences';

/** A storage whose replies the test decides. */
function fakeStorage(remote: { values: Record<string, unknown>; updatedAt: number } | null = null) {
  const saves: { values: Record<string, unknown>; updatedAt: number }[] = [];
  let failSaves = false;
  let loadReply: () => Promise<{ values: Record<string, unknown>; updatedAt: number } | null> = async () => remote;
  const storage: PreferenceStorage = {
    load: () => loadReply(),
    async save(values, updatedAt) {
      if (failSaves) throw new Error('offline');
      saves.push({ values, updatedAt });
    },
  };
  return {
    storage,
    saves,
    failSaves: (fail: boolean) => (failSaves = fail),
    onLoad: (reply: typeof loadReply) => (loadReply = reply),
  };
}

const local = (): unknown => JSON.parse(localStorage.getItem(KEY) ?? 'null');
const stores: PreferenceStore[] = [];
const make = (...args: Parameters<typeof createPreferenceStore>): PreferenceStore => {
  const store = createPreferenceStore(...args);
  stores.push(store);
  return store;
};
/** Lets pending promise callbacks run. */
const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01T12:00:00Z'));
});
afterEach(() => {
  for (const s of stores.splice(0)) s.destroy();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('createPreferenceStore', () => {
  it('keeps values on the device without storage, and reads them back at once', async () => {
    const a = make({ key: KEY });
    await a.ready;
    expect(a.get()).toEqual({});
    a.set({ appearance: { look: 'forest' } });
    expect(local()).toEqual({ values: { appearance: { look: 'forest' } }, updatedAt: Date.now() });
    const b = make({ key: KEY });
    expect(b.get()).toEqual({ appearance: { look: 'forest' } });
  });

  it('merges a patch shallowly and keeps the same object until something changes', () => {
    const store = make({ key: KEY });
    store.set({ a: 1 });
    const first = store.get();
    expect(store.get()).toBe(first);
    store.set({ b: 2 });
    expect(store.get()).toEqual({ a: 1, b: 2 });
    expect(store.get()).not.toBe(first);
  });

  it('tells subscribers about changes until they unsubscribe', () => {
    const store = make({ key: KEY });
    const seen: unknown[] = [];
    const off = store.subscribe(() => seen.push(store.get().n));
    store.set({ n: 1 });
    off();
    store.set({ n: 2 });
    expect(seen).toEqual([1]);
  });

  it('takes newer values from storage on load and caches them', async () => {
    localStorage.setItem(KEY, JSON.stringify({ values: { look: 'old' }, updatedAt: 100 }));
    const { storage, saves } = fakeStorage({ values: { look: 'new' }, updatedAt: 200 });
    const store = make({ key: KEY, storage });
    expect(store.get()).toEqual({ look: 'old' });
    const listener = vi.fn();
    store.subscribe(listener);
    await store.ready;
    expect(store.get()).toEqual({ look: 'new' });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(local()).toEqual({ values: { look: 'new' }, updatedAt: 200 });
    await settle();
    expect(saves).toEqual([]);
  });

  it('keeps a newer device copy and sends it to storage once loaded', async () => {
    localStorage.setItem(KEY, JSON.stringify({ values: { look: 'mine' }, updatedAt: 300 }));
    const { storage, saves } = fakeStorage({ values: { look: 'theirs' }, updatedAt: 200 });
    const store = make({ key: KEY, storage });
    await store.ready;
    await settle();
    expect(store.get()).toEqual({ look: 'mine' });
    expect(saves).toEqual([{ values: { look: 'mine' }, updatedAt: 300 }]);
  });

  it('sends the device copy when storage has nothing yet', async () => {
    localStorage.setItem(KEY, JSON.stringify({ values: { look: 'mine' }, updatedAt: 300 }));
    const { storage, saves } = fakeStorage(null);
    const store = make({ key: KEY, storage });
    await store.ready;
    await settle();
    expect(saves).toEqual([{ values: { look: 'mine' }, updatedAt: 300 }]);
  });

  it('works offline: a failed load keeps the device copy and still settles ready', async () => {
    localStorage.setItem(KEY, JSON.stringify({ values: { look: 'mine' }, updatedAt: 300 }));
    const fake = fakeStorage();
    fake.onLoad(() => Promise.reject(new Error('offline')));
    fake.failSaves(true);
    const store = make({ key: KEY, storage: fake.storage });
    await expect(store.ready).resolves.toBeUndefined();
    expect(store.get()).toEqual({ look: 'mine' });
    // Back online: the next change sends everything, the earlier offline value included.
    fake.failSaves(false);
    store.set({ density: 'compact' });
    await vi.advanceTimersByTimeAsync(400);
    expect(fake.saves).toHaveLength(1);
    expect(fake.saves[0]!.values).toEqual({ look: 'mine', density: 'compact' });
  });

  it('debounces saves: a burst of changes is one save of the latest values', async () => {
    const { storage, saves } = fakeStorage();
    const store = make({ key: KEY, storage });
    await store.ready;
    store.set({ a: 1 });
    await vi.advanceTimersByTimeAsync(200);
    store.set({ a: 2 });
    store.set({ b: 3 });
    await vi.advanceTimersByTimeAsync(399);
    expect(saves).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(saves).toEqual([{ values: { a: 2, b: 3 }, updatedAt: expect.any(Number) }]);
    expect(local()).toEqual({ values: { a: 2, b: 3 }, updatedAt: saves[0]!.updatedAt });
  });

  it('keeps the value when a save fails and retries with the next change', async () => {
    const fake = fakeStorage();
    const store = make({ key: KEY, storage: fake.storage });
    await store.ready;
    fake.failSaves(true);
    store.set({ a: 1 });
    await vi.advanceTimersByTimeAsync(400);
    expect(fake.saves).toEqual([]);
    expect(store.get()).toEqual({ a: 1 });
    expect((local() as { values: unknown }).values).toEqual({ a: 1 });
    fake.failSaves(false);
    store.set({ b: 2 });
    await vi.advanceTimersByTimeAsync(400);
    expect(fake.saves.map((s) => s.values)).toEqual([{ a: 1, b: 2 }]);
  });

  it('retries a failed save on flush', async () => {
    const fake = fakeStorage();
    const store = make({ key: KEY, storage: fake.storage });
    await store.ready;
    fake.failSaves(true);
    store.set({ a: 1 });
    await store.flush();
    expect(fake.saves).toEqual([]);
    fake.failSaves(false);
    await store.flush();
    expect(fake.saves.map((s) => s.values)).toEqual([{ a: 1 }]);
  });

  it('waits for the load before saving, and a change made meanwhile beats older storage', async () => {
    let resolveLoad!: (v: { values: Record<string, unknown>; updatedAt: number }) => void;
    const fake = fakeStorage();
    fake.onLoad(() => new Promise((r) => (resolveLoad = r)));
    const store = make({ key: KEY, storage: fake.storage });
    store.set({ look: 'chosen-now' });
    await vi.advanceTimersByTimeAsync(400);
    expect(fake.saves).toEqual([]);
    resolveLoad({ values: { look: 'stale' }, updatedAt: Date.now() - 60_000 });
    await store.ready;
    await settle();
    expect(store.get()).toEqual({ look: 'chosen-now' });
    expect(fake.saves.map((s) => s.values)).toEqual([{ look: 'chosen-now' }]);
  });

  it('ignores malformed storage replies and a damaged device copy', async () => {
    localStorage.setItem(KEY, '{not json');
    const fake = fakeStorage();
    fake.onLoad(async () => ({ values: 'nope', updatedAt: 999 }) as never);
    const store = make({ key: KEY, storage: fake.storage });
    expect(store.get()).toEqual({});
    await store.ready;
    expect(store.get()).toEqual({});
  });

  it('works when localStorage throws (a private window)', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const { storage, saves } = fakeStorage({ values: { look: 'remote' }, updatedAt: 5 });
    const store = make({ key: KEY, storage });
    await store.ready;
    expect(store.get()).toEqual({ look: 'remote' });
    store.set({ look: 'here' });
    expect(store.get()).toEqual({ look: 'here' });
    await vi.advanceTimersByTimeAsync(400);
    expect(saves.map((s) => s.values)).toEqual([{ look: 'here' }]);
  });

  it('keeps updatedAt increasing even when the clock goes back', () => {
    const store = make({ key: KEY });
    store.set({ a: 1 });
    const first = (local() as { updatedAt: number }).updatedAt;
    vi.setSystemTime(new Date('2025-01-01T00:00:00Z'));
    store.set({ a: 2 });
    expect((local() as { updatedAt: number }).updatedAt).toBe(first + 1);
  });

  it('picks up a newer value written by another tab', () => {
    const store = make({ key: KEY });
    store.set({ look: 'here' });
    const listener = vi.fn();
    store.subscribe(listener);
    localStorage.setItem(KEY, JSON.stringify({ values: { look: 'other-tab' }, updatedAt: Date.now() + 10 }));
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    expect(store.get()).toEqual({ look: 'other-tab' });
    expect(listener).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated' }));
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
