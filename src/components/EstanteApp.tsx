"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CloudOff,
  Compass,
  Download,
  Library,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Star,
  UserCheck,
  Wifi,
  WifiOff,
} from "lucide-react";
import { usePwa } from "./PwaContext";
import { SplashScreen } from "./SplashScreen";
import { BookCover } from "./BookCover";
import { BookModal } from "./BookModal";
import { ExploreTab } from "./ExploreTab";
import { SettingsTab } from "./SettingsTab";
import {
  readingProgressPct,
  STATUS_INFO,
  type BookDTO,
  type BookStatusCode,
  type SearchBookResult,
  type UserProfileDTO,
} from "@/lib/types";
import {
  createBook,
  deleteBook,
  loadLibraryData,
  saveAnnualGoal,
  syncPendingChanges,
  updateBook,
  type BookFormInput,
} from "@/lib/books-client";
import { getOutbox } from "@/lib/offline-store";

type TabId = "biblioteca" | "explorar" | "ajustes";
type ShelfFilter = "ALL" | BookStatusCode | "PRESTADOS";

export function EstanteApp() {
  const {
    isOnline,
    isStandalone,
    canInstall,
    updateAvailable,
    installApp,
    applyUpdate,
    onReconnectSync,
  } = usePwa();

  const [booting, setBooting] = useState(true);
  const [tab, setTab] = useState<TabId>("biblioteca");
  const [books, setBooks] = useState<BookDTO[]>([]);
  const [profile, setProfile] = useState<UserProfileDTO | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ShelfFilter>("ALL");

  // Modal & toast
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BookDTO | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshPending = useCallback(async () => {
    const outbox = await getOutbox();
    setPendingCount(outbox.length);
  }, []);

  const reloadLibrary = useCallback(async () => {
    const data = await loadLibraryData();
    setBooks(data.books);
    if (data.profile) setProfile(data.profile);
    await refreshPending();
  }, [refreshPending]);

  const handleSync = useCallback(async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const { syncedCount } = await syncPendingChanges();
      await reloadLibrary();
      if (syncedCount > 0) {
        showToast(
          `${syncedCount} ${syncedCount === 1 ? "cambio sincronizado" : "cambios sincronizados"} con Supabase.`
        );
      }
    } finally {
      setSyncing(false);
    }
  }, [syncing, reloadLibrary, showToast]);

  // Startup & manifest shortcut params
  useEffect(() => {
    let mounted = true;

    async function init() {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get("tab") as TabId | null;
      if (
        tabParam &&
        ["biblioteca", "explorar", "ajustes"].includes(tabParam)
      ) {
        setTab(tabParam);
      }
      if (params.get("nuevo") === "1") {
        setModalOpen(true);
      }

      if (navigator.onLine) {
        const queued = await getOutbox();
        if (queued.length > 0) {
          await syncPendingChanges();
        }
      }
      await reloadLibrary();

      setTimeout(() => {
        if (mounted) setBooting(false);
      }, 300);
    }

    init();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-sync when connectivity returns
  useEffect(() => {
    return onReconnectSync(() => {
      handleSync();
    });
  }, [onReconnectSync, handleSync]);

  const annualGoal = profile?.annualGoal ?? 12;

  const stats = useMemo(() => {
    const reading = books.filter((b) => b.status === "LEYENDO");
    const finished = books.filter((b) => b.status === "TERMINADO");
    const lent = books.filter((b) => Boolean(b.lentTo));
    const pagesRead = books.reduce((sum, b) => sum + b.currentPage, 0);
    const goalPct = Math.min(
      100,
      Math.round((finished.length / Math.max(1, annualGoal)) * 100)
    );
    return { reading, finished, lent, pagesRead, goalPct };
  }, [books, annualGoal]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter((b) => {
      if (filter === "PRESTADOS" && !b.lentTo) return false;
      if (
        filter !== "ALL" &&
        filter !== "PRESTADOS" &&
        b.status !== filter
      ) {
        return false;
      }
      if (q) {
        const hay =
          `${b.title} ${b.author} ${b.lentTo || ""} ${b.notes || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [books, search, filter]);

  async function handleSaveBook(input: BookFormInput, editingBook?: BookDTO) {
    if (editingBook) {
      const { book, synced } = await updateBook(editingBook, input);
      setBooks((prev) =>
        prev.map((item) => (item.id === editingBook.id ? book : item))
      );
      await refreshPending();
      showToast(synced ? "Libro actualizado." : "Actualizado sin conexión.");
    } else {
      const { book, synced } = await createBook(input);
      setBooks((prev) => [book, ...prev]);
      await refreshPending();
      showToast(
        synced
          ? `"${book.title}" agregado a tu estante.`
          : `"${book.title}" guardado sin conexión.`
      );
    }
  }

  async function handleQuickBumpPages(book: BookDTO, delta: number) {
    const nextPage = Math.min(book.totalPages, book.currentPage + delta);
    const { book: updated, synced } = await updateBook(book, {
      currentPage: nextPage,
      status: nextPage >= book.totalPages ? "TERMINADO" : "LEYENDO",
    });
    setBooks((prev) => prev.map((b) => (b.id === book.id ? updated : b)));
    await refreshPending();
    showToast(
      updated.status === "TERMINADO"
        ? `¡Terminaste "${updated.title}"!`
        : synced
          ? `Avance guardado: pág. ${updated.currentPage} de ${updated.totalPages}.`
          : `Avance guardado offline (pág. ${updated.currentPage}).`
    );
  }

  async function handleAddFromCatalog(item: SearchBookResult) {
    const { book, synced } = await createBook({
      title: item.title,
      author: item.author,
      status: "POR_LEER",
      totalPages: item.totalPages,
      currentPage: 0,
      coverUrl: item.coverUrl,
      publishYear: item.publishYear,
    });
    setBooks((prev) => [book, ...prev]);
    await refreshPending();
    showToast(
      synced
        ? `"${book.title}" agregado desde Open Library.`
        : `"${book.title}" guardado localmente.`
    );
  }

  async function handleDeleteBook(id: string) {
    const { synced } = await deleteBook(id);
    setBooks((prev) => prev.filter((b) => b.id !== id));
    await refreshPending();
    showToast(
      synced
        ? "Libro quitado de tu estante."
        : "Eliminación guardada sin conexión."
    );
  }

  async function handleSaveGoal(goal: number) {
    setProfile((prev) => (prev ? { ...prev, annualGoal: goal } : prev));
    const { synced } = await saveAnnualGoal(goal);
    await refreshPending();
    showToast(
      synced
        ? `Meta anual actualizada a ${goal} libros.`
        : "Meta guardada localmente."
    );
  }

  function handleExportCsv() {
    const headers = [
      "Título",
      "Autor",
      "Estado",
      "Página actual",
      "Total páginas",
      "Calificación",
      "Prestado a",
      "Notas",
    ];
    const rows = books.map((b) => [
      b.title,
      b.author,
      STATUS_INFO[b.status].label,
      b.currentPage,
      b.totalPages,
      b.rating ?? "",
      b.lentTo || "",
      b.notes || "",
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `estante-biblioteca-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Biblioteca exportada a CSV.");
  }

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E262F] pb-24 sm:pb-12">
      <SplashScreen visible={booting} />

      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#FAF8F4]/92 backdrop-blur-md border-b border-[#E7E2D8] pt-safe">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#2B3A4A] flex items-center justify-center shadow-2xs">
              <svg viewBox="0 0 120 120" className="w-6 h-6" aria-hidden="true">
                <rect
                  x="26"
                  y="20"
                  width="68"
                  height="80"
                  rx="10"
                  fill="#FAF8F4"
                />
                <path
                  d="M 67 20 L 83 20 L 83 47 L 75 41 L 67 47 Z"
                  fill="#B5563C"
                />
              </svg>
            </div>
            <span className="font-serif text-2xl tracking-tight text-[#1E262F]">
              Estante
            </span>
          </div>

          {/* Desktop Tabs */}
          <nav
            aria-label="Navegación principal"
            className="hidden sm:flex items-center gap-1 rounded-xl bg-[#EFEAE0] p-1"
          >
            {(
              [
                { id: "biblioteca", label: "Biblioteca" },
                { id: "explorar", label: "Explorar" },
                { id: "ajustes", label: "Ajustes" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  tab === item.id
                    ? "bg-white text-[#2B3A4A] shadow-2xs"
                    : "text-[#5D656E] hover:text-[#1E262F]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right Status + New Book */}
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                isOnline
                  ? "bg-[#EBF5F0] text-[#245C46]"
                  : "bg-[#FBF0EC] text-[#9A4C34]"
              }`}
            >
              {isOnline ? (
                <Wifi className="w-3 h-3" />
              ) : (
                <WifiOff className="w-3 h-3" />
              )}
              {isOnline ? "En línea" : "Offline"}
              {pendingCount > 0 ? ` · ${pendingCount}` : ""}
            </span>

            {canInstall && !isStandalone && (
              <button
                type="button"
                onClick={() => installApp()}
                title="Instalar aplicación"
                className="p-2 rounded-xl bg-[#EDF1F5] text-[#2B3A4A] hover:bg-[#E1E8EF]"
              >
                <Download className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2B3A4A] text-white text-xs font-semibold hover:bg-[#1E2B38]"
            >
              <Plus className="w-4 h-4" />
              Nuevo libro
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {/* Contextual Banners */}
        {updateAvailable && (
          <div className="rounded-2xl bg-[#2B3A4A] text-white px-4 py-3 flex items-center justify-between gap-3 text-xs">
            <span>Hay una nueva versión de Estante lista para activarse.</span>
            <button
              type="button"
              onClick={applyUpdate}
              className="px-3 py-1 rounded-lg bg-white text-[#2B3A4A] font-semibold"
            >
              Actualizar
            </button>
          </div>
        )}

        {!isOnline && (
          <div className="rounded-2xl bg-[#FBF0EC] border border-[#EED2C7] text-[#9A4C34] px-4 py-3 text-xs flex items-center justify-between gap-2">
            <span>
              <strong>Modo lectura sin conexión.</strong> Puedes avanzar
              páginas, escribir citas o agregar libros; todo se sincronizará
              solo al recuperar internet.
            </span>
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-white font-semibold shrink-0">
                {pendingCount} pendiente{pendingCount > 1 ? "s" : ""}
              </span>
            )}
          </div>
        )}

        {isOnline && pendingCount > 0 && (
          <div className="rounded-2xl bg-[#EDF1F5] border border-[#CFD9E3] text-[#2B3A4A] px-4 py-3 text-xs flex items-center justify-between gap-3">
            <span>
              Tienes {pendingCount} cambio{pendingCount > 1 ? "s" : ""}{" "}
              pendiente{pendingCount > 1 ? "s" : ""} por subir a Supabase.
            </span>
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2B3A4A] text-white font-semibold"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`}
              />
              Sincronizar
            </button>
          </div>
        )}

        {/* TAB 1: BIBLIOTECA */}
        {tab === "biblioteca" && (
          <div className="space-y-6">
            {/* Reading Goal Summary Card */}
            <section className="rounded-3xl bg-white border border-[#E7E2D8] p-5 sm:p-6 shadow-[0_2px_12px_rgba(30,38,47,0.03)]">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-medium text-[#5D656E]">
                    Meta de lectura anual
                  </span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="font-serif text-3xl sm:text-4xl text-[#1E262F] tabular-nums">
                      {stats.finished.length} de {annualGoal}
                    </span>
                    <span className="text-sm text-[#5D656E]">
                      libros terminados
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <div className="rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] px-3 py-2 text-center">
                    <div className="font-semibold text-[#1E262F] tabular-nums">
                      {stats.pagesRead.toLocaleString("es-MX")}
                    </div>
                    <div className="text-[10px] text-[#5D656E]">Páginas</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFilter("PRESTADOS")}
                    className="rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] hover:border-[#9A6316] px-3 py-2 text-center transition-colors"
                  >
                    <div className="font-semibold text-[#9A6316] tabular-nums">
                      {stats.lent.length}
                    </div>
                    <div className="text-[10px] text-[#5D656E]">Prestados</div>
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <div className="h-2.5 rounded-full bg-[#EFEAE0] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#B5563C] transition-all duration-500"
                    style={{ width: `${stats.goalPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#5D656E] mt-2">
                  <span>{stats.goalPct}% de tu meta anual</span>
                  <button
                    type="button"
                    onClick={() => setTab("explorar")}
                    className="font-semibold text-[#2B3A4A] hover:underline"
                  >
                    + Buscar en Open Library
                  </button>
                </div>
              </div>
            </section>

            {/* Currently Reading Spotlight (Quick +10 pages offline-ready!) */}
            {stats.reading.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5D656E] flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#B5563C]" />
                    Leyendo ahora ({stats.reading.length})
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {stats.reading.map((book) => {
                    const pct = readingProgressPct(
                      book.currentPage,
                      book.totalPages
                    );
                    return (
                      <div
                        key={book.id}
                        className="rounded-2xl bg-white border border-[#E7E2D8] p-4 flex gap-3.5 items-start"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(book);
                            setModalOpen(true);
                          }}
                          className="shrink-0 text-left"
                        >
                          <BookCover
                            title={book.title}
                            author={book.author}
                            coverUrl={book.coverUrl}
                            size="md"
                          />
                        </button>

                        <div className="flex-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(book);
                              setModalOpen(true);
                            }}
                            className="text-left w-full"
                          >
                            <h3 className="font-serif text-base font-medium text-[#1E262F] leading-snug truncate">
                              {book.title}
                            </h3>
                            <p className="text-xs text-[#5D656E] truncate">
                              {book.author}
                            </p>
                          </button>

                          <div className="mt-2.5">
                            <div className="flex items-center justify-between text-[11px] text-[#5D656E] tabular-nums mb-1">
                              <span>
                                Pág. {book.currentPage} de {book.totalPages}
                              </span>
                              <span className="font-semibold text-[#B5563C]">
                                {pct}%
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#EFEAE0] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#B5563C] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          <div className="mt-3 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleQuickBumpPages(book, 10)}
                              className="px-2.5 py-1 rounded-lg bg-[#FAF8F4] border border-[#DFD9CC] hover:border-[#2B3A4A] text-[11px] font-semibold text-[#1E262F] transition-colors"
                            >
                              +10 pág.
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(book);
                                setModalOpen(true);
                              }}
                              className="text-[11px] font-medium text-[#5D656E] hover:text-[#1E262F]"
                            >
                              Editar / Nota
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Search + Shelf Filter Chips */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#878E96] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar en tu estante por título, autor o préstamo..."
                  className="w-full rounded-2xl border border-[#E7E2D8] bg-white pl-10 pr-4 py-2.5 text-sm text-[#1E262F] placeholder:text-[#969CA3] focus:outline-none focus:border-[#2B3A4A]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  [
                    { id: "ALL", label: `Todos (${books.length})` },
                    { id: "LEYENDO", label: "Leyendo" },
                    { id: "POR_LEER", label: "Por leer" },
                    { id: "TERMINADO", label: "Terminados" },
                    {
                      id: "PRESTADOS",
                      label: `Prestados (${stats.lent.length})`,
                    },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setFilter(chip.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-colors ${
                      filter === chip.id
                        ? "bg-[#2B3A4A] text-white"
                        : "bg-white border border-[#E7E2D8] text-[#5D656E] hover:bg-[#F3EFE7]"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Full Shelf List */}
            {filteredBooks.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#E7E2D8] p-10 text-center">
                <p className="font-serif text-lg text-[#1E262F]">
                  No hay libros en esta vista
                </p>
                <p className="text-xs text-[#5D656E] mt-1">
                  Cambia el filtro o busca un libro nuevo en la pestaña
                  Explorar.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-[#E7E2D8] divide-y divide-[#F1ECE2] overflow-hidden">
                {filteredBooks.map((book) => {
                  const statusMeta = STATUS_INFO[book.status];
                  const pct = readingProgressPct(
                    book.currentPage,
                    book.totalPages
                  );

                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => {
                        setEditing(book);
                        setModalOpen(true);
                      }}
                      className="w-full text-left p-4 hover:bg-[#FAF8F4] transition-colors flex items-start gap-3.5"
                    >
                      <BookCover
                        title={book.title}
                        author={book.author}
                        coverUrl={book.coverUrl}
                        size="sm"
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-serif text-base font-medium text-[#1E262F] leading-snug truncate">
                              {book.title}
                            </h3>
                            <p className="text-xs text-[#5D656E] truncate">
                              {book.author}
                              {book.publishYear ? ` · ${book.publishYear}` : ""}
                            </p>
                          </div>

                          <span
                            className="shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                            style={{
                              backgroundColor: statusMeta.bg,
                              color: statusMeta.color,
                            }}
                          >
                            {statusMeta.label}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 mt-2 text-[11px] text-[#5D656E]">
                          <span className="tabular-nums">
                            {book.currentPage}/{book.totalPages} pág. ({pct}%)
                          </span>

                          {book.rating && (
                            <span className="inline-flex items-center gap-0.5 text-[#B87D29] font-semibold">
                              <Star className="w-3 h-3 fill-[#C68A32] text-[#C68A32]" />
                              {book.rating}
                            </span>
                          )}

                          {book.lentTo && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FEF5E7] text-[#9A6316] font-semibold">
                              <UserCheck className="w-3 h-3" />
                              Prestado a {book.lentTo}
                            </span>
                          )}

                          {book.pendingSync && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FBF0EC] text-[#9A4C34] font-semibold">
                              <CloudOff className="w-3 h-3" />
                              Offline
                            </span>
                          )}
                        </div>

                        {book.notes && (
                          <p className="text-xs text-[#5D656E] italic mt-1.5 line-clamp-1">
                            {book.notes}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: EXPLORAR (OPEN LIBRARY API) */}
        {tab === "explorar" && (
          <ExploreTab
            existingBooks={books}
            isOnline={isOnline}
            onAddFromCatalog={handleAddFromCatalog}
            onOpenManualModal={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          />
        )}

        {/* TAB 3: AJUSTES & ESTADO PWA */}
        {tab === "ajustes" && (
          <SettingsTab
            profile={profile}
            totalBooks={books.length}
            pendingCount={pendingCount}
            syncing={syncing}
            onSaveGoal={handleSaveGoal}
            onSyncNow={handleSync}
            onExportCsv={handleExportCsv}
            onAuthChanged={reloadLibrary}
            onToast={showToast}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegación móvil"
        className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FAF8F4]/95 backdrop-blur-md border-t border-[#E7E2D8] px-4 pt-2 pb-safe"
      >
        <div className="grid grid-cols-4 items-center max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setTab("biblioteca")}
            className={`flex flex-col items-center gap-0.5 py-1 text-[11px] font-semibold ${
              tab === "biblioteca" ? "text-[#2B3A4A]" : "text-[#7D858E]"
            }`}
          >
            <Library className="w-5 h-5" />
            Estante
          </button>

          <button
            type="button"
            onClick={() => setTab("explorar")}
            className={`flex flex-col items-center gap-0.5 py-1 text-[11px] font-semibold ${
              tab === "explorar" ? "text-[#2B3A4A]" : "text-[#7D858E]"
            }`}
          >
            <Compass className="w-5 h-5" />
            Explorar
          </button>

          <button
            type="button"
            onClick={() => setTab("ajustes")}
            className={`flex flex-col items-center gap-0.5 py-1 text-[11px] font-semibold relative ${
              tab === "ajustes" ? "text-[#2B3A4A]" : "text-[#7D858E]"
            }`}
          >
            <Settings className="w-5 h-5" />
            Ajustes
            {pendingCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-[#B5563C] absolute top-0.5 right-5" />
            )}
          </button>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              aria-label="Agregar libro"
              className="w-11 h-11 rounded-2xl bg-[#2B3A4A] text-white shadow-md shadow-[#2B3A4A]/25 flex items-center justify-center active:scale-95 transition-transform"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
        </div>
      </nav>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 sm:bottom-6 right-4 left-4 sm:left-auto sm:max-w-xs z-50 rounded-xl bg-[#1E262F] text-white px-4 py-3 text-xs font-medium shadow-xl flex items-center justify-between gap-3"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[#A5ACB4] hover:text-white"
          >
            OK
          </button>
        </div>
      )}

      {/* Book Modal */}
      <BookModal
        open={modalOpen}
        editing={editing}
        isOnline={isOnline}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveBook}
        onDelete={handleDeleteBook}
      />
    </div>
  );
}
