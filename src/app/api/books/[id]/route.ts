import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveUser } from "@/lib/auth";
import { updateBookSchema } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { user } = await getActiveUser();

    const existing = await prisma.book.findFirst({
      where: {
        userId: user.id,
        OR: [{ id }, { clientId: id }],
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Libro no encontrado" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateBookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Datos inválidos" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const nextTotal = data.totalPages ?? existing.totalPages;
    let nextStatus = data.status ?? existing.status;
    let nextPage =
      data.currentPage !== undefined
        ? Math.min(data.currentPage, nextTotal)
        : existing.currentPage;

    if (data.status === "TERMINADO") {
      nextPage = nextTotal;
    } else if (data.currentPage !== undefined && nextPage >= nextTotal) {
      nextStatus = "TERMINADO";
    } else if (
      data.currentPage !== undefined &&
      nextPage > 0 &&
      nextStatus === "POR_LEER"
    ) {
      nextStatus = "LEYENDO";
    }

    const finishedAt =
      nextStatus === "TERMINADO" ? existing.finishedAt ?? new Date() : null;

    const updated = await prisma.book.update({
      where: { id: existing.id },
      data: {
        title: data.title ?? existing.title,
        author: data.author ?? existing.author,
        status: nextStatus,
        totalPages: nextTotal,
        currentPage: nextPage,
        rating: data.rating !== undefined ? data.rating : existing.rating,
        coverUrl: data.coverUrl !== undefined ? data.coverUrl : existing.coverUrl,
        publishYear:
          data.publishYear !== undefined ? data.publishYear : existing.publishYear,
        lentTo: data.lentTo !== undefined ? data.lentTo : existing.lentTo,
        notes: data.notes !== undefined ? data.notes : existing.notes,
        finishedAt,
      },
    });

    return NextResponse.json({
      book: {
        id: updated.id,
        clientId: updated.clientId,
        title: updated.title,
        author: updated.author,
        status: updated.status,
        totalPages: updated.totalPages,
        currentPage: updated.currentPage,
        rating: updated.rating,
        coverUrl: updated.coverUrl,
        publishYear: updated.publishYear,
        lentTo: updated.lentTo,
        notes: updated.notes,
        finishedAt: updated.finishedAt ? updated.finishedAt.toISOString() : null,
        updatedAt: updated.updatedAt.toISOString(),
        pendingSync: false,
      },
    });
  } catch (error) {
    console.error("PATCH /api/books/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el libro" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { user } = await getActiveUser();

    const existing = await prisma.book.findFirst({
      where: {
        userId: user.id,
        OR: [{ id }, { clientId: id }],
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Libro no encontrado" }, { status: 404 });
    }

    await prisma.book.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true, id: existing.id });
  } catch (error) {
    console.error("DELETE /api/books/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo eliminar el libro" },
      { status: 500 }
    );
  }
}
