import type { Dataset } from "../types";

/**
 * Keeps an imported dataset in this browser so a reload does not lose it. IndexedDB rather than
 * localStorage, because a real city easily passes localStorage's 5 MB limit.
 */

const DATABASE = "citygap";
const STORE = "datasets";
const KEY = "imported";
/** Raise this when the Dataset shape changes, so old saves are ignored instead of misread. */
const VERSION = 1;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (database.objectStoreNames.contains(STORE)) database.deleteObjectStore(STORE);
      database.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("The saved dataset is open in another tab."));
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

/** The saved import, or null when there is none or the browser blocks storage. */
export async function readSavedImport(): Promise<Dataset | null> {
  try {
    return ((await run("readonly", (store) => store.get(KEY))) as Dataset | undefined) ?? null;
  } catch {
    return null;
  }
}

/** False when the browser refused, for example in a private window or when storage is full. */
export async function saveImport(dataset: Dataset): Promise<boolean> {
  try {
    await run("readwrite", (store) => store.put(dataset, KEY));
    return true;
  } catch {
    return false;
  }
}

export async function clearSavedImport(): Promise<void> {
  try {
    await run("readwrite", (store) => store.delete(KEY));
  } catch {
    /* Nothing was saved, so there is nothing to clear. */
  }
}
