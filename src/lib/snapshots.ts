// Keep photo history and the undo checkpoint out of the Web Storage quota.
// Resolve writes only on transaction completion, including on mobile Safari.
export async function snapshot<T>(key: string, value?: T): Promise<T | undefined> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('trip-recovery', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('copies');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction('copies', value === undefined ? 'readonly' : 'readwrite');
      const store = tx.objectStore('copies');
      const request = value === undefined ? store.get(key) : store.put(value, key);
      tx.oncomplete = () => resolve(value === undefined ? request.result : value);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
