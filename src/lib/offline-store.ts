"use client";

import type { BookDTO, UserProfileDTO } from "./types";

const DB_NAME = "estante-offline-db";
const DB_VERSION = 1;

export interface PendingOp {
  id: string;
  type: "CREATE" | "UPDATE" | "DELETE" | "GOAL";
  targetId: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

function canUseIdb(): boolean {
  return typeof window !== "undefined" && "indexedDB" in window;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("books")) {
        db.createObjectStore("books", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("outbox")) {
        db.createObjectStore("outbox", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("meta")) {
        db.createObjectStore("meta", { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function runTx<T>(
  storeName: "books" | "outbox" | "meta",
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let result: T;
    const req = fn(store);
    if (req) {
      req.onsuccess = () => {
        result = req.result;
      };
      req.onerror = () => reject(req.error);
    }
    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getLocalBooks(): Promise<BookDTO[]> {
  if (!canUseIdb()) return [];
  const rows = await runTx<BookDTO[]>("books", "readonly", (s) => s.getAll());
  return (rows || []).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function putLocalBook(book: BookDTO): Promise<void> {
  if (!canUseIdb()) return;
  await runTx("books", "readwrite", (s) => {
    s.put(book);
  });
}

export async function deleteLocalBook(id: string): Promise<void> {
  if (!canUseIdb()) return;
  await runTx("books", "readwrite", (s) => {
    s.delete(id);
  });
}

export async function mergeServerBooks(remote: BookDTO[]): Promise<BookDTO[]> {
  if (!canUseIdb()) return remote;
  const local = await getLocalBooks();
  const pending = local.filter((b) => b.pendingSync);
  const remoteClientIds = new Set(remote.map((r) => r.clientId).filter(Boolean));

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("books", "readwrite");
    const store = tx.objectStore("books");
    store.clear();

    for (const item of remote) {
      store.put({ ...item, pendingSync: false });
    }
    for (const item of pending) {
      if (item.clientId && remoteClientIds.has(item.clientId)) continue;
      store.put(item);
    }

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });

  await setMeta("lastSync", new Date().toISOString());
  return getLocalBooks();
}

export async function getOutbox(): Promise<PendingOp[]> {
  if (!canUseIdb()) return [];
  const items = await runTx<PendingOp[]>("outbox", "readonly", (s) => s.getAll());
  return (items || []).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}

export async function addToOutbox(op: PendingOp): Promise<void> {
  if (!canUseIdb()) return;
  await runTx("outbox", "readwrite", (s) => {
    s.put(op);
  });
}

export async function removeFromOutbox(id: string): Promise<void> {
  if (!canUseIdb()) return;
  await runTx("outbox", "readwrite", (s) => {
    s.delete(id);
  });
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  if (!canUseIdb()) return;
  await runTx("meta", "readwrite", (s) => {
    s.put({ key, value });
  });
}

export async function getMeta<T>(key: string): Promise<T | null> {
  if (!canUseIdb()) return null;
  const row = await runTx<{ key: string; value: T } | undefined>(
    "meta",
    "readonly",
    (s) => s.get(key)
  );
  return row ? row.value : null;
}

export async function saveCachedProfile(profile: UserProfileDTO) {
  await setMeta("profile", profile);
}

export async function getCachedProfile(): Promise<UserProfileDTO | null> {
  return getMeta<UserProfileDTO>("profile");
}
