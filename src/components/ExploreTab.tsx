"use client";

import React, { useState } from "react";
import {
  BookPlus,
  Check,
  Globe,
  Loader2,
  Search,
  WifiOff,
} from "lucide-react";
import { BookCover } from "./BookCover";
import { searchOpenLibrary } from "@/lib/books-client";
import type { BookDTO, SearchBookResult } from "@/lib/types";

interface ExploreTabProps {
  existingBooks: BookDTO[];
  isOnline: boolean;
  onAddFromCatalog: (item: SearchBookResult) => Promise<void>;
  onOpenManualModal: () => void;
}

const SUGGESTIONS = [
  "Gabriel García Márquez",
  "Hábitos atómicos",
  "Programación",
  "Julio Cortázar",
  "Ciencia ficción",
  "Diseño UX",
];

export function ExploreTab({
  existingBooks,
  isOnline,
  onAddFromCatalog,
  onOpenManualModal,
}: ExploreTabProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchBookResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchedOnce, setSearchedOnce] = useState(false);
  const [addingKey, setAddingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ownedTitles = new Set(
    existingBooks.map((b) => b.title.trim().toLowerCase())
  );

  async function runSearch(term: string) {
    const clean = term.trim();
    if (clean.length < 2) return;
    setQuery(clean);
    setSearching(true);
    setError(null);
    setSearchedOnce(true);

    try {
      const data = await searchOpenLibrary(clean);
      if (data.offline && data.results.length === 0) {
        setError(
          "Sin conexión para nuevas búsquedas. Puedes agregar un libro manualmente y se guardará offline."
        );
      }
      setResults(data.results);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo consultar Open Library"
      );
    } finally {
      setSearching(false);
    }
  }

  async function handleAdd(item: SearchBookResult) {
    setAddingKey(item.key);
    try {
      await onAddFromCatalog(item);
    } finally {
      setAddingKey(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#B5563C]">
            <Globe className="w-3.5 h-3.5" />
            API Open Library
          </span>
          <h2 className="font-serif text-2xl text-[#1E262F] tracking-tight mt-0.5">
            Explorar catálogo mundial
          </h2>
          <p className="text-xs text-[#5D656E] mt-0.5">
            Busca cualquier título o autor y agrégalo con portada y número de
            páginas en un clic.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenManualModal}
          className="px-3.5 py-2 rounded-xl border border-[#DFD9CC] bg-white text-xs font-semibold text-[#1E262F] hover:bg-[#F3EFE7]"
        >
          Agregar manual
        </button>
      </div>

      {/* Search form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(query);
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#878E96] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Título, autor o tema (ej. El Principito, Clean Code...)"
            className="w-full rounded-2xl border border-[#E7E2D8] bg-white pl-10 pr-4 py-3 text-sm text-[#1E262F] placeholder:text-[#969CA3] focus:outline-none focus:border-[#2B3A4A]"
          />
        </div>
        <button
          type="submit"
          disabled={searching || query.trim().length < 2}
          className="px-5 py-3 rounded-2xl bg-[#2B3A4A] text-white text-xs font-semibold hover:bg-[#1E2B38] disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0"
        >
          {searching ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Search className="w-4 h-4" />
          )}
          Buscar
        </button>
      </form>

      {/* Quick Suggestions */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-[#5D656E] mr-1">Prueba buscar:</span>
        {SUGGESTIONS.map((term) => (
          <button
            key={term}
            type="button"
            onClick={() => runSearch(term)}
            className="px-3 py-1 rounded-full bg-white border border-[#E7E2D8] text-xs font-medium text-[#2B3A4A] hover:border-[#2B3A4A] transition-colors"
          >
            {term}
          </button>
        ))}
      </div>

      {!isOnline && (
        <div className="rounded-2xl bg-[#FBF0EC] border border-[#EED2C7] text-[#9A4C34] px-4 py-3 text-xs flex items-center gap-2">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>
            Estás sin conexión. Las búsquedas que ya realizaste antes seguirán
            disponibles desde caché, o puedes agregar libros manualmente.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-[#FDF0EE] border border-[#F0C7C1] text-[#A23B35] px-4 py-3 text-xs">
          {error}
        </div>
      )}

      {/* Results Grid */}
      {results.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {results.map((item) => {
            const alreadyOwned = ownedTitles.has(
              item.title.trim().toLowerCase()
            );
            const isAdding = addingKey === item.key;

            return (
              <div
                key={item.key}
                className="rounded-2xl bg-white border border-[#E7E2D8] p-4 flex gap-3.5 items-start"
              >
                <BookCover
                  title={item.title}
                  author={item.author}
                  coverUrl={item.coverUrl}
                  size="md"
                />

                <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[94px]">
                  <div>
                    <h3 className="font-serif text-base font-medium text-[#1E262F] leading-snug line-clamp-2">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#5D656E] truncate mt-0.5">
                      {item.author}
                    </p>
                    <p className="text-[11px] text-[#878E96] mt-1 tabular-nums">
                      {item.publishYear ? `${item.publishYear} · ` : ""}
                      {item.totalPages} páginas
                    </p>
                  </div>

                  <div className="mt-2.5">
                    {alreadyOwned ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EBF5F0] text-[#245C46] text-[11px] font-semibold">
                        <Check className="w-3.5 h-3.5" />
                        En tu estante
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isAdding}
                        onClick={() => handleAdd(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2B3A4A] text-white text-xs font-semibold hover:bg-[#1E2B38] disabled:opacity-60"
                      >
                        {isAdding ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <BookPlus className="w-3.5 h-3.5" />
                        )}
                        Agregar a mi estante
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : searchedOnce && !searching && !error ? (
        <div className="rounded-2xl bg-white border border-[#E7E2D8] p-10 text-center">
          <p className="text-sm font-semibold text-[#1E262F]">
            No encontramos resultados para &ldquo;{query}&rdquo;
          </p>
          <p className="text-xs text-[#5D656E] mt-1">
            Intenta con el nombre del autor o agrega el libro manualmente.
          </p>
        </div>
      ) : (
        !searching && (
          <div className="rounded-2xl bg-white border border-[#E7E2D8] p-8 text-center">
            <p className="font-serif text-lg text-[#1E262F]">
              Encuentra tu próxima lectura
            </p>
            <p className="text-xs text-[#5D656E] mt-1 max-w-md mx-auto">
              Estante consulta la API pública de Open Library para traer
              portadas reales, año de publicación y número de páginas al
              instante.
            </p>
          </div>
        )
      )}
    </div>
  );
}
