import { NextResponse } from "next/server";
import { clearCookieConfig } from "@/lib/auth";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(clearCookieConfig());
  return response;
}

