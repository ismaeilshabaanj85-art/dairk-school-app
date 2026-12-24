import { initializeApp, getApps, getApp } from 'firebase/app';
import { getDatabase, ref, set, remove, onValue, get, Database } from 'firebase/database';
import { PendingSyncOp, SchoolDatabase } from '../types/school';

/**
 * Exact live Firebase Realtime Database configuration provided for مدرسة ديرك الخاصة
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyAX7rLetRNKPTKXEowqGB5JDvFUjCRD_6g',
  authDomain: 'derik-private-school.firebaseapp.com',
  databaseURL: 'https://derik-private-school-default-rtdb.firebaseio.com',
  projectId: 'derik-private-school',
  storageBucket: 'derik-private-school.firebasestorage.app',
  messagingSenderId: '1061735038531',
  appId: '1:1061735038531:web:8c6880c6bd90ea4ec1def6',
  measurementId: 'G-MFXVKXW3BB',
};

export const DB_ROOT_PATH = 'derik_school';
const CACHE_KEY = 'derik_school_offline_cache_v1';
const QUEUE_KEY = 'derik_school_pending_sync_ops_v1';

let dbInstance: Database | null = null;

export function getFirebaseDb(): Database | null {
  if (dbInstance) return dbInstance;
  try {
    const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    dbInstance = getDatabase(app);
    return dbInstance;
  } catch (err) {
    console.warn('Firebase init fallback to offline cache:', err);
    return null;
  }
}

export function loadCachedDatabase(): SchoolDatabase | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SchoolDatabase;
  } catch {
    return null;
  }
}

export function saveCachedDatabase(db: SchoolDatabase): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(db));
  } catch (err) {
    console.warn('Failed to persist offline cache:', err);
  }
}

export function loadPendingOps(): PendingSyncOp[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as PendingSyncOp[]) : [];
  } catch {
    return [];
  }
}

export function savePendingOps(ops: PendingSyncOp[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(ops));
  } catch {
    // ignore storage quota errors
  }
}

export function enqueuePendingOp(path: string, value: unknown, method: 'set' | 'remove' = 'set'): PendingSyncOp[] {
  const ops = loadPendingOps();
  const next: PendingSyncOp[] = [
    ...ops.filter((o) => o.path !== path),
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      path,
      value,
      method,
      timestamp: Date.now(),
    },
  ];
  savePendingOps(next);
  return next;
}

export async function flushPendingOps(): Promise<{ flushed: number; remaining: number }> {
  const db = getFirebaseDb();
  const ops = loadPendingOps();
  if (!db || ops.length === 0 || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return { flushed: 0, remaining: ops.length };
  }

  let flushed = 0;
  const remaining: PendingSyncOp[] = [];

  for (const op of ops) {
    try {
      const targetRef = ref(db, `${DB_ROOT_PATH}/${op.path}`);
      if (op.method === 'remove') {
        await remove(targetRef);
      } else {
        await set(targetRef, op.value);
      }
      flushed++;
    } catch {
      remaining.push(op);
    }
  }

  savePendingOps(remaining);
  return { flushed, remaining: remaining.length };
}

export async function writeSchoolNode(path: string, value: unknown): Promise<'synced' | 'queued'> {
  const db = getFirebaseDb();
  if (!db || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    enqueuePendingOp(path, value, 'set');
    return 'queued';
  }
  try {
    await set(ref(db, `${DB_ROOT_PATH}/${path}`), value);
    return 'synced';
  } catch {
    enqueuePendingOp(path, value, 'set');
    return 'queued';
  }
}

export async function removeSchoolNode(path: string): Promise<'synced' | 'queued'> {
  const db = getFirebaseDb();
  if (!db || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    enqueuePendingOp(path, null, 'remove');
    return 'queued';
  }
  try {
    await remove(ref(db, `${DB_ROOT_PATH}/${path}`));
    return 'synced';
  } catch {
    enqueuePendingOp(path, null, 'remove');
    return 'queued';
  }
}

export async function seedDatabaseIfEmpty(seedData: SchoolDatabase): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || (typeof navigator !== 'undefined' && !navigator.onLine)) return false;
  try {
    const rootRef = ref(db, DB_ROOT_PATH);
    const snap = await get(rootRef);
    if (!snap.exists()) {
      await set(rootRef, seedData);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function subscribeSchoolDatabase(
  onData: (data: SchoolDatabase | null) => void,
  onStatus: (status: 'connected' | 'offline') => void
): () => void {
  const db = getFirebaseDb();
  if (!db) {
    onStatus('offline');
    return () => {};
  }

  try {
    const rootRef = ref(db, DB_ROOT_PATH);
    const unsub = onValue(
      rootRef,
      (snapshot) => {
        onStatus('connected');
        if (snapshot.exists()) {
          const val = snapshot.val() as SchoolDatabase;
          onData(val);
        } else {
          onData(null);
        }
      },
      () => {
        onStatus('offline');
      }
    );
    return unsub;
  } catch {
    onStatus('offline');
    return () => {};
  }
}
