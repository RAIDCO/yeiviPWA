import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const start = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const totalBooks = await prisma.book.count();
    return NextResponse.json({
      ok: true,
      database: "connected",
      pooler: "Supabase Supavisor (:6543)",
      latencyMs: Date.now() - start,
      totalBooks,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Health error:", error);
    return NextResponse.json(
      { ok: false, database: "error", latencyMs: Date.now() - start },
      { status: 503 }
    );
  }
}
