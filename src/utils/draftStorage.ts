import type { ExpenseItem, ReportMetadata, UnmatchedReceiptPhoto } from '../types/report';

// On-device copy of work that is not in the cloud yet. IndexedDB rather than
// localStorage, because receipt photos quickly exceed the localStorage quota.
export interface Draft {
  metadata: ReportMetadata;
  items: ExpenseItem[];
  unmatchedPhotos: UnmatchedReceiptPhoto[];
}

const DB_NAME = 'kasproyek';
const STORE = 'draft';
const KEY = 'current';

export function parseDraft(value: unknown): Draft | null {
  const draft = value as Partial<Draft> | null | undefined;
  if (!draft || typeof draft.metadata?.documentTitle !== 'string') return null;
  if (!Array.isArray(draft.items) || !Array.isArray(draft.unmatchedPhotos)) return null;
  const itemsOk = draft.items.every(
    (it) => typeof it?.id === 'string' && typeof it.date === 'string' && typeof it.amount === 'number'
  );
  return itemsOk ? (draft as Draft) : null;
}

function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      const tx = database.transaction(STORE, mode);
      const request = run(tx.objectStore(STORE));
      tx.oncomplete = () => {
        database.close();
        resolve(request.result);
      };
      tx.onerror = tx.onabort = () => {
        database.close();
        reject(tx.error);
      };
    };
  });
}

export async function loadDraft(): Promise<Draft | null> {
  try {
    return parseDraft(await withStore('readonly', (store) => store.get(KEY)));
  } catch {
    return null; // storage blocked or unavailable
  }
}

export async function saveDraft(draft: Draft): Promise<void> {
  try {
    await withStore('readwrite', (store) => store.put(draft, KEY));
  } catch (error) {
    console.warn('Draft could not be saved on this device', error);
  }
}
