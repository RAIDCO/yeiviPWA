"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Star, Trash2, UserCheck, WifiOff, X } from "lucide-react";
import {
  readingProgressPct,
  STATUS_INFO,
  type BookDTO,
  type BookStatusCode,
} from "@/lib/types";
import type { BookFormInput } from "@/lib/books-client";

interface BookModalProps {
  open: boolean;
  editing: BookDTO | null;
  isOnline: boolean;
  onClose: () => void;
  onSave: (input: BookFormInput, editingBook?: BookDTO) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const STATUSES: BookStatusCode[] = ["LEYENDO", "POR_LEER", "TERMINADO"];

export function BookModal({
  open,
  editing,
  isOnline,
  onClose,
  onSave,
  onDelete,
}: BookModalProps) {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [status, setStatus] = useState<BookStatusCode>("LEYENDO");
  const [totalPages, setTotalPages] = useState("280");
  const [currentPage, setCurrentPage] = useState("0");
  const [rating, setRating] = useState<number | null>(null);
  const [lentTo, setLentTo] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    if (editing) {
      setTitle(editing.title);
      setAuthor(editing.author);
      setStatus(editing.status);
      setTotalPages(String(editing.totalPages));
      setCurrentPage(String(editing.currentPage));
      setRating(editing.rating);
      setLentTo(editing.lentTo || "");
      setNotes(editing.notes || "");
    } else {
      setTitle("");
      setAuthor("");
      setStatus("LEYENDO");
      setTotalPages("280");
      setCurrentPage("0");
      setRating(null);
      setLentTo("");
      setNotes("");
    }
  }, [open, editing]);

  if (!open) return null;

  const totalNum = Math.max(1, Number.parseInt(totalPages, 10) || 1);
  const curNum = Math.min(
    totalNum,
    Math.max(0, Number.parseInt(currentPage, 10) || 0)
  );
  const pct = readingProgressPct(curNum, totalNum);

  function bumpPage(delta: number) {
    const next = Math.min(totalNum, Math.max(0, curNum + delta));
    setCurrentPage(String(next));
    if (next >= totalNum) setStatus("TERMINADO");
    else if (next > 0 && status === "POR_LEER") setStatus("LEYENDO");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !author.trim()) {
      setError("Escribe el título y el autor del libro.");
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          title: title.trim(),
          author: author.trim(),
          status,
          totalPages: totalNum,
          currentPage: status === "TERMINADO" ? totalNum : curNum,
          rating,
          coverUrl: editing?.coverUrl ?? null,
          publishYear: editing?.publishYear ?? null,
          lentTo: lentTo.trim() || null,
          notes: notes.trim() || null,
        },
        editing || undefined
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editing || !onDelete) return;
    setSaving(true);
    try {
      await onDelete(editing.id);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1E262F]/45 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-[#E7E2D8] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFEAE0]">
          <h2
            id="book-modal-title"
            className="font-serif text-xl text-[#1E262F]"
          >
            {editing ? "Detalle del libro" : "Agregar libro manualmente"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-xl text-[#5D656E] hover:bg-[#F3EFE7]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {!isOnline && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#FBF0EC] border border-[#EED2C7] text-[#9A4C34] text-xs">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>
                Sin conexión · tus cambios se guardarán localmente en IndexedDB
                y se sincronizarán al reconectar.
              </span>
            </div>
          )}

          {error && (
            <div className="px-3 py-2.5 rounded-xl bg-[#FDF0EE] border border-[#F0C7C1] text-[#A23B35] text-xs font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="book-title"
                className="block text-xs font-semibold text-[#1E262F] mb-1"
              >
                Título *
              </label>
              <input
                id="book-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. El llano en llamas"
                className="w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#1E262F] focus:bg-white focus:outline-none focus:border-[#2B3A4A]"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="book-author"
                className="block text-xs font-semibold text-[#1E262F] mb-1"
              >
                Autor *
              </label>
              <input
                id="book-author"
                type="text"
                required
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Ej. Juan Rulfo"
                className="w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#1E262F] focus:bg-white focus:outline-none focus:border-[#2B3A4A]"
              />
            </div>
          </div>

          {/* Reading status */}
          <div>
            <span className="block text-xs font-semibold text-[#1E262F] mb-1.5">
              Estado de lectura
            </span>
            <div className="grid grid-cols-3 gap-2">
              {STATUSES.map((st) => {
                const info = STATUS_INFO[st];
                const active = status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatus(st);
                      if (st === "TERMINADO") setCurrentPage(String(totalNum));
                    }}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-all ${
                      active
                        ? "border-[#2B3A4A] bg-[#2B3A4A] text-white"
                        : "border-[#E7E2D8] bg-white text-[#5D656E] hover:bg-[#FAF8F4]"
                    }`}
                  >
                    {info.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Page Progress */}
          <div className="rounded-2xl bg-[#FAF8F4] border border-[#E7E2D8] p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#1E262F]">
                Progreso de lectura
              </span>
              <span className="font-semibold text-[#B5563C] tabular-nums">
                {pct}% ({curNum} / {totalNum} pág.)
              </span>
            </div>

            <div className="h-2 rounded-full bg-[#E8E2D5] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#B5563C] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="book-cur-page"
                  className="block text-[11px] text-[#5D656E] mb-1"
                >
                  Página actual
                </label>
                <input
                  id="book-cur-page"
                  type="number"
                  min="0"
                  max={totalNum}
                  value={currentPage}
                  onChange={(e) => setCurrentPage(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD9CC] bg-white px-3 py-2 text-sm font-semibold tabular-nums focus:outline-none focus:border-[#2B3A4A]"
                />
              </div>
              <div>
                <label
                  htmlFor="book-total-pages"
                  className="block text-[11px] text-[#5D656E] mb-1"
                >
                  Total de páginas
                </label>
                <input
                  id="book-total-pages"
                  type="number"
                  min="1"
                  max="10000"
                  value={totalPages}
                  onChange={(e) => setTotalPages(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD9CC] bg-white px-3 py-2 text-sm font-semibold tabular-nums focus:outline-none focus:border-[#2B3A4A]"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => bumpPage(10)}
                className="px-3 py-1.5 rounded-lg border border-[#DFD9CC] bg-white text-xs font-semibold text-[#1E262F] hover:bg-[#F3EFE7]"
              >
                +10 pág.
              </button>
              <button
                type="button"
                onClick={() => bumpPage(25)}
                className="px-3 py-1.5 rounded-lg border border-[#DFD9CC] bg-white text-xs font-semibold text-[#1E262F] hover:bg-[#F3EFE7]"
              >
                +25 pág.
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurrentPage(String(totalNum));
                  setStatus("TERMINADO");
                }}
                className="px-3 py-1.5 rounded-lg border border-[#DFD9CC] bg-white text-xs font-semibold text-[#245C46] hover:bg-[#EBF5F0]"
              >
                Marcar terminado
              </button>
            </div>
          </div>

          {/* Rating + Lent-to */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="block text-xs font-semibold text-[#1E262F] mb-1.5">
                Calificación
              </span>
              <div className="flex items-center gap-1 py-1.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = (rating ?? 0) >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(rating === star ? null : star)}
                      aria-label={`${star} estrellas`}
                      className="p-1 rounded-lg hover:bg-[#F3EFE7]"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          filled
                            ? "fill-[#C68A32] text-[#C68A32]"
                            : "text-[#CFCAC0]"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="book-lent"
                className="text-xs font-semibold text-[#1E262F] mb-1.5 flex items-center gap-1"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#9A6316]" />
                ¿Prestado a alguien?
              </label>
              <input
                id="book-lent"
                type="text"
                value={lentTo}
                onChange={(e) => setLentTo(e.target.value)}
                placeholder="Déjalo vacío si lo tienes tú"
                className="w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3 py-2 text-xs text-[#1E262F] focus:bg-white focus:outline-none focus:border-[#2B3A4A]"
              />
            </div>
          </div>

          {/* Notes / Favorite quote */}
          <div>
            <label
              htmlFor="book-notes"
              className="block text-xs font-semibold text-[#1E262F] mb-1"
            >
              Cita favorita o nota personal
            </label>
            <textarea
              id="book-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anota una idea clave o una frase que quieras recordar..."
              className="w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3.5 py-2 text-xs text-[#1E262F] focus:bg-white focus:outline-none focus:border-[#2B3A4A]"
            />
          </div>

          {/* Footer */}
          <div className="pt-2 flex items-center justify-between gap-2 border-t border-[#EFEAE0]">
            {editing && onDelete ? (
              confirmDelete ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleDelete}
                  className="px-3 py-2 rounded-xl bg-[#A83C32] text-white text-xs font-semibold hover:bg-[#8D3027]"
                >
                  Confirmar eliminar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A83C32] hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Quitar del estante
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#5D656E] hover:bg-[#F3EFE7]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#2B3A4A] text-white text-xs font-semibold hover:bg-[#1E2B38] disabled:opacity-60"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editing ? "Guardar cambios" : "Agregar libro"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
