// Preferences a person sets once and every app (and device) shares: the look, and whatever else an app keeps. The
// store always keeps a copy on the device (localStorage), so the first paint uses the last values and the app works
// offline; an optional `PreferenceStorage` (the app's own server) carries them between devices and apps.

/** Where preferences live besides the device: the app's server, a sync service. Both calls may reject. */
export interface PreferenceStorage {
  /** The stored values and when they were last changed (ms since the epoch); null when nothing is stored yet. */
  load(): Promise<{ values: Record<string, unknown>; updatedAt: number } | null>;
  save(values: Record<string, unknown>, updatedAt: number): Promise<void>;
}

export interface PreferenceStore {
  /** The current values. The same object until something changes, so it can be compared by identity. */
  get(): Record<string, unknown>;
  /** Merges `patch` (shallow), writes the device copy at once and saves to storage shortly after (debounced). */
  set(patch: Record<string, unknown>): void;
  /** Called after every change, local or loaded. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /** Settles (never rejects) once the first `storage.load` has settled; at once without storage. */
  ready: Promise<void>;
  /** Saves a pending change now rather than after the debounce; settles when that save has. */
  flush(): Promise<void>;
  /** Stops listening to other tabs and cancels a pending save timer. */
  destroy(): void;
}

export interface PreferenceStoreOptions {
  /** localStorage key of the device copy, e.g. `my-app.preferences`. */
  key: string;
  /** Optional: without it the preferences stay on this device. */
  storage?: PreferenceStorage;
  /** How long a burst of `set` calls waits before saving (default 400 ms). */
  saveDelay?: number;
}

interface Snapshot {
  values: Record<string, unknown>;
  updatedAt: number;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** A snapshot from anything (the device copy, a server reply); null when it isn't one. */
function snapshotOf(raw: unknown): Snapshot | null {
  if (!isRecord(raw) || !isRecord(raw.values)) return null;
  const updatedAt = typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0;
  return { values: raw.values, updatedAt };
}

function readLocal(key: string): Snapshot | null {
  try {
    const text = globalThis.localStorage?.getItem(key);
    return text ? snapshotOf(JSON.parse(text)) : null;
  } catch {
    // Storage blocked (a private window) or a damaged copy: start empty.
    return null;
  }
}

function writeLocal(key: string, snapshot: Snapshot): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(snapshot));
  } catch {
    // Blocked or full: the values last until the page closes, and storage still gets them.
  }
}

/**
 * A preference store: a device copy under `key` that is read at once, merged with `storage` once it loads (the
 * newer `updatedAt` wins), and written back to both on every `set`. A save that fails keeps the values on the
 * device and is retried with the next `set` (or `flush`); a device copy newer than storage is saved once storage
 * has loaded. Other tabs of the same origin see changes through the `storage` event.
 */
export function createPreferenceStore(options: PreferenceStoreOptions): PreferenceStore {
  const { key, storage } = options;
  const delay = options.saveDelay ?? 400;
  const listeners = new Set<() => void>();
  let current: Snapshot = readLocal(key) ?? { values: {}, updatedAt: 0 };
  /** Storage is behind the device copy: something to save. */
  let dirty = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let saving: Promise<void> | null = null;

  const notify = (): void => {
    for (const listener of [...listeners]) listener();
  };

  const save = (): Promise<void> => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    if (!storage || !dirty) return saving ?? Promise.resolve();
    // One save at a time; a change made while one runs is saved after it.
    const run = async (): Promise<void> => {
      await ready;
      if (!dirty) return;
      const sent = current;
      dirty = false;
      try {
        await storage.save(sent.values, sent.updatedAt);
      } catch {
        // Offline or refused: keep the device copy and try again with the next change.
        dirty = true;
      }
    };
    const next = (saving ?? Promise.resolve()).then(run);
    saving = next;
    void next.finally(() => {
      if (saving === next) saving = null;
    });
    return next;
  };

  const schedule = (): void => {
    if (!storage) return;
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => void save(), delay);
  };

  const ready: Promise<void> = storage
    ? storage
        .load()
        .then((raw) => {
          const remote = snapshotOf(raw);
          if (remote && remote.updatedAt > current.updatedAt) {
            current = remote;
            writeLocal(key, current);
            notify();
          } else if (current.updatedAt > (remote?.updatedAt ?? 0)) {
            // Changed on this device while storage was out of reach (or before it had anything): send it.
            dirty = true;
          }
        })
        .catch(() => {
          // Storage unreachable: the device copy stands; the next change tries again.
          if (current.updatedAt > 0) dirty = true;
        })
    : Promise.resolve();
  if (storage) void ready.then(() => (dirty ? save() : undefined));

  const onStorage = (event: StorageEvent): void => {
    if (event.key !== key) return;
    const other = readLocal(key);
    if (!other || other.updatedAt <= current.updatedAt) return;
    // Another tab changed it and saves it itself.
    current = other;
    notify();
  };
  globalThis.addEventListener?.('storage', onStorage);

  return {
    get: () => current.values,
    set(patch) {
      // Monotonic, so a change always beats what it replaces even with a clock that jumps back.
      current = { values: { ...current.values, ...patch }, updatedAt: Math.max(Date.now(), current.updatedAt + 1) };
      writeLocal(key, current);
      dirty = true;
      notify();
      schedule();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    ready,
    flush: save,
    destroy() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      globalThis.removeEventListener?.('storage', onStorage);
      listeners.clear();
    },
  };
}
