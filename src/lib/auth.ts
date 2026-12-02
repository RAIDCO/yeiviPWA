import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const SESSION_COOKIE = "estante_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14 days

export interface SessionData {
  userId: string;
  email: string;
  name: string;
  exp: number;
}

function getSecret(): string {
  return process.env.AUTH_SECRET || "estante-dev-secret-change-in-env";
}

function encode(value: Buffer | string): string {
  const buf = typeof value === "string" ? Buffer.from(value, "utf8") : value;
  return buf.toString("base64url");
}

export function signSession(data: Omit<SessionData, "exp">): string {
  const payload: SessionData = {
    ...data,
    exp: Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS,
  };
  const body = encode(JSON.stringify(payload));
  const sig = encode(
    crypto.createHmac("sha256", getSecret()).update(body).digest()
  );
  return `${body}.${sig}`;
}

export function verifySession(token: string): SessionData | null {
  try {
    const [body, sig] = token.split(".");
    if (!body || !sig) return null;

    const expected = encode(
      crypto.createHmac("sha256", getSecret()).update(body).digest()
    );
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as SessionData;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function sessionCookieConfig(token: string) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  };
}

export function clearCookieConfig() {
  return {
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
}

export async function getSession(): Promise<SessionData | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token);
}

/**
 * Returns the logged-in user, or falls back to the seeded demo library
 * so anyone can explore Estante immediately without hitting a login wall.
 */
export async function getActiveUser() {
  const session = await getSession();
  if (session) {
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
    });
    if (user) {
      return {
        user,
        isDemo: user.email === "demo@estante.app",
        isLoggedIn: true,
      };
    }
  }

  const demo = await prisma.user.findUnique({
    where: { email: "demo@estante.app" },
  });
  if (!demo) {
    throw new Error("Biblioteca demo no inicializada. Ejecuta npm run db:seed.");
  }
  return { user: demo, isDemo: true, isLoggedIn: false };
}
