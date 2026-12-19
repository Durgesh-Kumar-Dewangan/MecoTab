const IDB_NAME = "nexusdesk_idb_mirror_v1";
const IDB_STORE = "snapshots";
const IDB_CHECKPOINTS_STORE = "checkpoints";
const LATEST_KEY = "latest_full_snapshot";
const MAX_CHECKPOINTS = 12;

export interface TimeMachineCheckpointMeta {
  id: string;
  label: string;
  reason: "AUTO" | "MANUAL" | "PRE_RESTORE";
  createdAt: number;
  appliedCount: number;
  flashcardsCount: number;
  pdfsCount: number;
  devFoldersCount: number;
  profileName: string;
  sizeBytes: number;
}

interface StoredCheckpointRecord extends TimeMachineCheckpointMeta {
  payload: unknown;
}

function openMirrorDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
      if (!db.objectStoreNames.contains(IDB_CHECKPOINTS_STORE)) {
        db.createObjectStore(IDB_CHECKPOINTS_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB open error"));
  });
}

export async function saveMirrorSnapshotToIdb(payload: unknown): Promise<void> {
  try {
    const db = await openMirrorDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(payload, LATEST_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore IndexedDB quota/private browsing failures cleanly
  }
}

export async function loadMirrorSnapshotFromIdb<T = unknown>(): Promise<T | null> {
  try {
    const db = await openMirrorDb();
    const result = await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(LATEST_KEY);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function clearMirrorSnapshotFromIdb(): Promise<void> {
  try {
    const db = await openMirrorDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(LATEST_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore cleanly
  }
}

export async function saveTimeMachineCheckpoint(
  meta: Omit<TimeMachineCheckpointMeta, "id" | "createdAt" | "sizeBytes">,
  payload: unknown
): Promise<TimeMachineCheckpointMeta | null> {
  try {
    const serializedLen = JSON.stringify(payload).length;
    const record: StoredCheckpointRecord = {
      ...meta,
      id: `tm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
      sizeBytes: serializedLen,
      payload,
    };

    const db = await openMirrorDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_CHECKPOINTS_STORE, "readwrite");
      const store = tx.objectStore(IDB_CHECKPOINTS_STORE);
      store.put(record);
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const all = (getAllReq.result as StoredCheckpointRecord[]).sort(
          (a, b) => b.createdAt - a.createdAt
        );
        if (all.length > MAX_CHECKPOINTS) {
          all.slice(MAX_CHECKPOINTS).forEach((old) => store.delete(old.id));
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();

    const { payload: _omit, ...onlyMeta } = record;
    return onlyMeta;
  } catch {
    return null;
  }
}

export async function listTimeMachineCheckpoints(): Promise<TimeMachineCheckpointMeta[]> {
  try {
    const db = await openMirrorDb();
    const records = await new Promise<StoredCheckpointRecord[]>((resolve, reject) => {
      const tx = db.transaction(IDB_CHECKPOINTS_STORE, "readonly");
      const req = tx.objectStore(IDB_CHECKPOINTS_STORE).getAll();
      req.onsuccess = () => resolve((req.result as StoredCheckpointRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return records
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(({ payload: _omit, ...meta }) => meta);
  } catch {
    return [];
  }
}

export async function loadTimeMachineCheckpointPayload<T = unknown>(
  id: string
): Promise<T | null> {
  try {
    const db = await openMirrorDb();
    const rec = await new Promise<StoredCheckpointRecord | null>((resolve, reject) => {
      const tx = db.transaction(IDB_CHECKPOINTS_STORE, "readonly");
      const req = tx.objectStore(IDB_CHECKPOINTS_STORE).get(id);
      req.onsuccess = () => resolve((req.result as StoredCheckpointRecord) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return (rec?.payload as T) ?? null;
  } catch {
    return null;
  }
}

export async function deleteTimeMachineCheckpoint(id: string): Promise<void> {
  try {
    const db = await openMirrorDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_CHECKPOINTS_STORE, "readwrite");
      tx.objectStore(IDB_CHECKPOINTS_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore cleanly
  }
}
