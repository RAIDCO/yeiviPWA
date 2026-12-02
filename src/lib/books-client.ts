"use client";

import {
  makeClientId,
  type BookDTO,
  type BookStatusCode,
  type SearchBookResult,
  type UserProfileDTO,
} from "./types";
import {
  addToOutbox,
  deleteLocalBook,
  getCachedProfile,
  getLocalBooks,
  getOutbox,
  mergeServerBooks,
  putLocalBook,
  removeFromOutbox,
  saveCachedProfile,
} from "./offline-store";

export interface BookFormInput {
  title: string;
  author: string;
  status: BookStatusCode;
  totalPages: number;
  currentPage: number;
  rating?: number | null;
  coverUrl?: string | null;
  publishYear?: number | null;
  lentTo?: string | null;
  notes?: string | null;
}

async function requestBgSync() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sync = (
      reg as ServiceWorkerRegistration & {
        sync?: { register: (tag: string) => Promise<void> };
      }
    ).sync;
    if (sync) await sync.register("estante-sync");
  } catch {
    // Fallback handled by window "online" event
  }
}

export async function loadLibraryData(): Promise<{
  books: BookDTO[];
  profile: UserProfileDTO | null;
  fromCache: boolean;
}> {
  if (typeof navigator === "undefined" || navigator.onLine) {
    try {
      const res = await fetch("/api/books", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          books: BookDTO[];
          profile: UserProfileDTO;
        };
        const merged = await mergeServerBooks(data.books);
        await saveCachedProfile(data.profile);
        return { books: merged, profile: data.profile, fromCache: false };
      }
    } catch {
      // Fall back to IndexedDB
    }
  }

  const [books, profile] = await Promise.all([
    getLocalBooks(),
    getCachedProfile(),
  ]);
  return { books, profile, fromCache: true };
}

export async function searchOpenLibrary(
  query: string
): Promise<{ results: SearchBookResult[]; offline?: boolean }> {
  const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    if (data.offline) return { results: [], offline: true };
    throw new Error(data.error || "No se pudo consultar Open Library");
  }
  const data = (await res.json()) as { results: SearchBookResult[] };
  return { results: data.results || [] };
}

export async function createBook(
  input: BookFormInput
): Promise<{ book: BookDTO; synced: boolean }> {
  const clientId = makeClientId("book");
  const payload = { ...input, clientId };

  if (typeof navigator === "undefined" || navigator.onLine) {
    try {
      const res = await fetch("/api/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const { book } = (await res.json()) as { book: BookDTO };
        await putLocalBook({ ...book, pendingSync: false });
        return { book, synced: true };
      }
      if (res.status >= 400 && res.status < 500) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Revisa los datos del libro");
      }
    } catch (err) {
      if (!(err instanceof TypeError) && navigator.onLine) throw err;
    }
  }

  const now = new Date().toISOString();
  const clampedPage =
    input.status === "TERMINADO"
      ? input.totalPages
      : Math.min(input.currentPage, input.totalPages);

  const localBook: BookDTO = {
    id: clientId,
    clientId,
    title: input.title,
    author: input.author,
    status: input.status,
    totalPages: input.totalPages,
    currentPage: clampedPage,
    rating: input.rating ?? null,
    coverUrl: input.coverUrl ?? null,
    publishYear: input.publishYear ?? null,
    lentTo: input.lentTo ?? null,
    notes: input.notes ?? null,
    finishedAt: input.status === "TERMINADO" ? now : null,
    updatedAt: now,
    pendingSync: true,
  };

  await putLocalBook(localBook);
  await addToOutbox({
    id: makeClientId("op"),
    type: "CREATE",
    targetId: clientId,
    payload,
    createdAt: now,
  });
  await requestBgSync();

  return { book: localBook, synced: false };
}

export async function updateBook(
  existing: BookDTO,
  patch: Partial<BookFormInput>
): Promise<{ book: BookDTO; synced: boolean }> {
  const isLocalOnly = existing.id.startsWith("book-");

  if ((typeof navigator === "undefined" || navigator.onLine) && !isLocalOnly) {
    try {
      const res = await fetch(`/api/books/${encodeURIComponent(existing.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const { book } = (await res.json()) as { book: BookDTO };
        await putLocalBook({ ...book, pendingSync: false });
        return { book, synced: true };
      }
    } catch (err) {
      if (!(err instanceof TypeError) && navigator.onLine) throw err;
    }
  }

  const now = new Date().toISOString();
  const nextTotal = patch.totalPages ?? existing.totalPages;
  let nextStatus = patch.status ?? existing.status;
  let nextPage =
    patch.currentPage !== undefined
      ? Math.min(patch.currentPage, nextTotal)
      : existing.currentPage;

  if (patch.status === "TERMINADO") nextPage = nextTotal;
  else if (patch.currentPage !== undefined && nextPage >= nextTotal)
    nextStatus = "TERMINADO";
  else if (
    patch.currentPage !== undefined &&
    nextPage > 0 &&
    nextStatus === "POR_LEER"
  ) {
    nextStatus = "LEYENDO";
  }

  const updated: BookDTO = {
    ...existing,
    ...patch,
    status: nextStatus,
    totalPages: nextTotal,
    currentPage: nextPage,
    finishedAt: nextStatus === "TERMINADO" ? existing.finishedAt ?? now : null,
    updatedAt: now,
    pendingSync: true,
  };

  await putLocalBook(updated);
  await addToOutbox({
    id: makeClientId("op"),
    type: "UPDATE",
    targetId: existing.id,
    payload: patch as Record<string, unknown>,
    createdAt: now,
  });
  await requestBgSync();

  return { book: updated, synced: false };
}

export async function deleteBook(id: string): Promise<{ synced: boolean }> {
  const isLocalOnly = id.startsWith("book-");

  if (isLocalOnly) {
    const outbox = await getOutbox();
    for (const op of outbox) {
      if (op.targetId === id) await removeFromOutbox(op.id);
    }
    await deleteLocalBook(id);
    return { synced: true };
  }

  if (typeof navigator === "undefined" || navigator.onLine) {
    try {
      const res = await fetch(`/api/books/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok || res.status === 404) {
        await deleteLocalBook(id);
        return { synced: true };
      }
    } catch {
      // Queue offline delete
    }
  }

  await deleteLocalBook(id);
  await addToOutbox({
    id: makeClientId("op"),
    type: "DELETE",
    targetId: id,
    payload: {},
    createdAt: new Date().toISOString(),
  });
  await requestBgSync();

  return { synced: false };
}

export async function saveAnnualGoal(
  annualGoal: number
): Promise<{ synced: boolean }> {
  const cached = await getCachedProfile();
  if (cached) {
    await saveCachedProfile({ ...cached, annualGoal });
  }

  if (typeof navigator === "undefined" || navigator.onLine) {
    try {
      const res = await fetch("/api/goal", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ annualGoal }),
      });
      if (res.ok) return { synced: true };
    } catch {
      // Queue offline
    }
  }

  await addToOutbox({
    id: makeClientId("op"),
    type: "GOAL",
    targetId: "goal",
    payload: { annualGoal },
    createdAt: new Date().toISOString(),
  });
  await requestBgSync();
  return { synced: false };
}

export async function syncPendingChanges(): Promise<{
  syncedCount: number;
  remainingCount: number;
}> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    const outbox = await getOutbox();
    return { syncedCount: 0, remainingCount: outbox.length };
  }

  const queue = await getOutbox();
  if (queue.length === 0) return { syncedCount: 0, remainingCount: 0 };

  let syncedCount = 0;
  const idMap = new Map<string, string>();

  for (const op of queue) {
    const resolvedId = idMap.get(op.targetId) || op.targetId;
    try {
      if (op.type === "CREATE") {
        const res = await fetch("/api/books", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(op.payload),
        });
        if (!res.ok) continue;
        const { book } = (await res.json()) as { book: BookDTO };
        idMap.set(op.targetId, book.id);
        await deleteLocalBook(op.targetId);
        await putLocalBook({ ...book, pendingSync: false });
      } else if (op.type === "UPDATE") {
        const res = await fetch(`/api/books/${encodeURIComponent(resolvedId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(op.payload),
        });
        if (!res.ok && res.status !== 404) continue;
        if (res.ok) {
          const { book } = (await res.json()) as { book: BookDTO };
          await putLocalBook({ ...book, pendingSync: false });
        }
      } else if (op.type === "DELETE") {
        const res = await fetch(`/api/books/${encodeURIComponent(resolvedId)}`, {
          method: "DELETE",
        });
        if (!res.ok && res.status !== 404) continue;
      } else if (op.type === "GOAL") {
        const res = await fetch("/api/goal", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(op.payload),
        });
        if (!res.ok) continue;
      }

      await removeFromOutbox(op.id);
      syncedCount++;
    } catch {
      break;
    }
  }

  const remaining = await getOutbox();
  return { syncedCount, remainingCount: remaining.length };
}
