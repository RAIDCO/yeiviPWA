import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveUser } from "@/lib/auth";
import { createBookSchema } from "@/lib/validation";
import type { BookDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

function toDto(row: {
  id: string;
  clientId: string | null;
  title: string;
  author: string;
  status: "LEYENDO" | "POR_LEER" | "TERMINADO";
  totalPages: number;
  currentPage: number;
  rating: number | null;
  coverUrl: string | null;
  publishYear: number | null;
  lentTo: string | null;
  notes: string | null;
  finishedAt: Date | null;
  updatedAt: Date;
}): BookDTO {
  return {
    id: row.id,
    clientId: row.clientId,
    title: row.title,
    author: row.author,
    status: row.status,
    totalPages: row.totalPages,
    currentPage: row.currentPage,
    rating: row.rating,
    coverUrl: row.coverUrl,
    publishYear: row.publishYear,
    lentTo: row.lentTo,
    notes: row.notes,
    finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
    pendingSync: false,
  };
}

export async function GET() {
  try {
    const { user, isDemo, isLoggedIn } = await getActiveUser();

    const rows = await prisma.book.findMany({
      where: { userId: user.id },
      orderBy: [{ updatedAt: "desc" }],
      take: 200,
    });

    return NextResponse.json({
      profile: {
        id: user.id,
        name: user.name,
        email: user.email,
        annualGoal: user.annualGoal,
        isDemo,
        isLoggedIn,
      },
      books: rows.map(toDto),
      syncedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("GET /api/books error:", error);
    return NextResponse.json(
      { error: "No se pudo cargar la biblioteca" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createBookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Datos inválidos" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const { user } = await getActiveUser();

    // Idempotent offline sync: deduplicate by clientId
    if (data.clientId) {
      const existing = await prisma.book.findUnique({
        where: { clientId: data.clientId },
      });
      if (existing) {
        return NextResponse.json({
          book: toDto(existing),
          deduplicated: true,
        });
      }
    }

    const clampedPage =
      data.status === "TERMINADO"
        ? data.totalPages
        : Math.min(data.currentPage, data.totalPages);

    const created = await prisma.book.create({
      data: {
        clientId: data.clientId || null,
        userId: user.id,
        title: data.title,
        author: data.author,
        status: data.status,
        totalPages: data.totalPages,
        currentPage: clampedPage,
        rating: data.rating ?? null,
        coverUrl: data.coverUrl || null,
        publishYear: data.publishYear ?? null,
        lentTo: data.lentTo || null,
        notes: data.notes || null,
        finishedAt: data.status === "TERMINADO" ? new Date() : null,
      },
    });

    return NextResponse.json({ book: toDto(created) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/books error:", error);
    return NextResponse.json(
      { error: "No se pudo guardar el libro" },
      { status: 500 }
    );
  }
}
