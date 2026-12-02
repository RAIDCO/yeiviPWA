export type BookStatusCode = "LEYENDO" | "POR_LEER" | "TERMINADO";

export interface BookDTO {
  id: string;
  clientId?: string | null;
  title: string;
  author: string;
  status: BookStatusCode;
  totalPages: number;
  currentPage: number;
  rating: number | null;
  coverUrl: string | null;
  publishYear: number | null;
  lentTo: string | null;
  notes: string | null;
  finishedAt: string | null;
  updatedAt: string;
  pendingSync?: boolean;
}

export interface SearchBookResult {
  key: string;
  title: string;
  author: string;
  publishYear: number | null;
  totalPages: number;
  coverUrl: string | null;
}

export interface UserProfileDTO {
  id: string;
  name: string;
  email: string;
  annualGoal: number;
  isDemo: boolean;
  isLoggedIn: boolean;
}

export const STATUS_INFO: Record<
  BookStatusCode,
  { label: string; color: string; bg: string }
> = {
  LEYENDO: {
    label: "Leyendo",
    color: "#9A4C34",
    bg: "#FBF0EC",
  },
  POR_LEER: {
    label: "Por leer",
    color: "#2B3A4A",
    bg: "#EDF1F5",
  },
  TERMINADO: {
    label: "Terminado",
    color: "#245C46",
    bg: "#EBF5F0",
  },
};

export function readingProgressPct(currentPage: number, totalPages: number): number {
  if (totalPages <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((currentPage / totalPages) * 100)));
}

export function makeClientId(prefix = "book"): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
