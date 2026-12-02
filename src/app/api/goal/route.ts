import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveUser } from "@/lib/auth";
import { updateGoalSchema } from "@/lib/validation";

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = updateGoalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Meta inválida" },
        { status: 400 }
      );
    }

    const { user } = await getActiveUser();
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { annualGoal: parsed.data.annualGoal },
    });

    return NextResponse.json({ annualGoal: updated.annualGoal });
  } catch (error) {
    console.error("PATCH /api/goal error:", error);
    return NextResponse.json(
      { error: "No se pudo guardar la meta de lectura" },
      { status: 500 }
    );
  }
}
