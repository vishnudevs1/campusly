const DB = "campusly-offline";
const STORE = "notes";

export type OfflineNote = {
  id: string;
  title: string;
  kind: string;
  previewUrl: string;
  fileUrl: string;
  savedAt: string;
  bytes?: number;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveNoteOffline(note: OfflineNote) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(note);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  const cache = await caches.open("campusly-notes");
  await cache.add(note.previewUrl).catch(() => undefined);
  if (note.fileUrl) await cache.add(note.fileUrl).catch(() => undefined);
  await cache.add(`/notes/${note.id}`).catch(() => undefined);
}

export async function removeNoteOffline(id: string) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listOfflineNotes(): Promise<OfflineNote[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve((req.result as OfflineNote[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function isNoteOffline(id: string): Promise<boolean> {
  const notes = await listOfflineNotes();
  return notes.some((note) => note.id === id);
}
