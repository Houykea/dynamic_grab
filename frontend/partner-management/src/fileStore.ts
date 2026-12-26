/** The images and PDFs on Grab staff's packages. They are too big for the package list, so they have their own place in this browser (IndexedDB). */

import type { DraftFile } from '../../partner-web-portal/src/sections/files'

const STORE = 'files'
function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const ask = indexedDB.open('gp-package-files', 1)
    ask.onupgradeneeded = () => ask.result.createObjectStore(STORE)
    ask.onsuccess = () => resolve(ask.result)
    ask.onerror = () => reject(ask.error)
  })
}
/** Runs `work` and waits until the browser has really kept it. */
async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDb()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const ask = work(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(ask?.result)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

/** Keeps the files that are new. All of them, or none when there is no room. */
export async function keepFiles(files: DraftFile[]) {
  const fresh = files.filter((f) => f.blob)
  if (fresh.length) await run('readwrite', (s) => fresh.forEach((f) => s.put(f.blob, f.id)))
}
export async function dropFiles(ids: string[]) {
  if (ids.length) await run('readwrite', (s) => ids.forEach((id) => s.delete(id)))
}
export const readFile = (id: string) => run<Blob | undefined>('readonly', (s) => s.get(id))
