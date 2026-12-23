import { isScheduleSnapshot, type ScheduleSnapshot } from './schedule-snapshot.ts';

const DB_NAME = 'leidi-buds-offline';
const DB_VERSION = 1;
const STORE = 'schedule';
const KEY = 'current';

export interface StoredScheduleSnapshot extends ScheduleSnapshot {
  storedAt: string;
}

export type SnapshotFetchResult =
  | { ok: true; snapshot: ScheduleSnapshot }
  | { ok: false; reason: 'offline' | 'unauthorized' | 'unavailable' };

export async function saveScheduleSnapshot(snapshot: ScheduleSnapshot): Promise<void> {
  if (typeof indexedDB === 'undefined') return;

  const db = await openDb();

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    const stored: StoredScheduleSnapshot = {
      ...snapshot,
      storedAt: new Date().toISOString()
    };

    transaction.objectStore(STORE).put(stored, KEY);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  }).finally(() => db.close());
}

export async function readScheduleSnapshot(): Promise<StoredScheduleSnapshot | null> {
  if (typeof indexedDB === 'undefined') return null;

  const db = await openDb();

  try {
    const value = await new Promise<unknown>((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readonly');
      const request = transaction.objectStore(STORE).get(KEY);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    if (!isStoredSnapshot(value)) return null;
    return value;
  } catch {
    return null;
  } finally {
    db.close();
  }
}

export async function clearScheduleSnapshot(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;

  const db = await openDb();

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    transaction.objectStore(STORE).delete(KEY);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  }).finally(() => db.close());
}

/** Refreshes the device's limited copy of one day, for use without internet. */
export async function keepOfflineCopy(branchId: string, date: string): Promise<void> {
  const result = await fetchScheduleSnapshot(branchId, date, date, { save: false });
  if (result.ok) await saveScheduleSnapshot(result.snapshot);
}

export async function fetchScheduleSnapshot(
  branchId: string,
  from: string,
  to: string,
  options: { save?: boolean } = {}
): Promise<SnapshotFetchResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, reason: 'offline' };
  }

  let response: Response;

  try {
    response = await fetch(
      `/api/schedule-snapshot?branch=${encodeURIComponent(branchId)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      {
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { accept: 'application/json' }
      }
    );
  } catch {
    return { ok: false, reason: 'offline' };
  }

  if (response.status === 401 || response.status === 403) {
    await clearScheduleSnapshot();
    return { ok: false, reason: 'unauthorized' };
  }

  if (!response.ok) return { ok: false, reason: 'unavailable' };

  let body: unknown;

  try {
    body = await response.json();
  } catch {
    return { ok: false, reason: 'unavailable' };
  }

  if (!isScheduleSnapshot(body)) return { ok: false, reason: 'unavailable' };

  if (options.save !== false) {
    await saveScheduleSnapshot(body);
  }

  return { ok: true, snapshot: body };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function isStoredSnapshot(value: unknown): value is StoredScheduleSnapshot {
  if (!isScheduleSnapshot(value)) return false;
  const record = value as unknown as Record<string, unknown>;
  return typeof record.storedAt === 'string';
}
