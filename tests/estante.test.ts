import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { hashPassword, verifyPassword } from "@/lib/password";
import { signSession, verifySession } from "@/lib/auth";
import { readingProgressPct } from "@/lib/types";
import {
  createBookSchema,
  registerSchema,
  updateGoalSchema,
} from "@/lib/validation";

describe("Seguridad y dominio de Estante", () => {
  it("hashea contraseñas con scrypt y valida tokens de sesión HMAC", () => {
    const hash = hashPassword("Estante2026!");
    expect(verifyPassword("Estante2026!", hash)).toBe(true);
    expect(verifyPassword("incorrecta", hash)).toBe(false);

    const token = signSession({
      userId: "u1",
      email: "demo@estante.app",
      name: "Alex",
    });
    expect(verifySession(token)?.email).toBe("demo@estante.app");
    expect(verifySession(`${token}x`)).toBeNull();
  });

  it("calcula el porcentaje de progreso de lectura correctamente", () => {
    expect(readingProgressPct(0, 300)).toBe(0);
    expect(readingProgressPct(150, 300)).toBe(50);
    expect(readingProgressPct(400, 300)).toBe(100);
    expect(readingProgressPct(10, 0)).toBe(0);
  });

  it("valida libros, URLs de portada, metas y registros con Zod", () => {
    expect(
      createBookSchema.safeParse({
        title: "Pedro Páramo",
        author: "Juan Rulfo",
        totalPages: 131,
        currentPage: 50,
        coverUrl: "https://covers.openlibrary.org/b/id/5419076-M.jpg",
      }).success
    ).toBe(true);

    // Reject javascript: cover URL
    expect(
      createBookSchema.safeParse({
        title: "Libro XSS",
        author: "Test",
        coverUrl: "javascript:alert(1)",
      }).success
    ).toBe(false);

    expect(updateGoalSchema.safeParse({ annualGoal: 0 }).success).toBe(false);
    expect(
      registerSchema.safeParse({
        name: "Ana",
        email: "ana@estante.app",
        password: "123",
      }).success
    ).toBe(false);
  });
});

describe("Artefactos PWA (manifest.json, íconos y sw.js)", () => {
  const publicDir = path.join(process.cwd(), "public");

  it("manifest.json es válido y sus íconos existen", () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(publicDir, "manifest.json"), "utf8")
    );
    expect(manifest.short_name).toBe("Estante");
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.length).toBeGreaterThanOrEqual(4);
    for (const icon of manifest.icons) {
      expect(
        fs.existsSync(path.join(publicDir, icon.src.replace(/^\//, "")))
      ).toBe(true);
    }
  });

  it("Service Worker implementa estrategias de caché, portadas y soporte offline", () => {
    const sw = fs.readFileSync(path.join(publicDir, "sw.js"), "utf8");
    expect(sw).toContain("cacheFirst");
    expect(sw).toContain("networkFirst");
    expect(sw).toContain("staleWhileRevalidate");
    expect(sw).toContain("covers.openlibrary.org");
    expect(sw).toContain("SKIP_WAITING");
    expect(sw).toContain("estante-sync");
    expect(fs.existsSync(path.join(publicDir, "offline.html"))).toBe(true);
  });
});

const BASE_URL = process.env.TEST_BASE_URL;
const describeLive = BASE_URL ? describe : describe.skip;

describeLive("Pruebas E2E en vivo contra el servidor de producción", () => {
  it("sirve / y recursos PWA con encabezados de seguridad y caché", async () => {
    const home = await fetch(`${BASE_URL}/`);
    expect(home.status).toBe(200);
    expect(home.headers.get("x-content-type-options")).toBe("nosniff");
    expect(home.headers.get("x-frame-options")).toBe("DENY");

    const sw = await fetch(`${BASE_URL}/sw.js`);
    expect(sw.status).toBe(200);
    expect(sw.headers.get("service-worker-allowed")).toBe("/");

    const manifest = await fetch(`${BASE_URL}/manifest.json`);
    expect(manifest.status).toBe(200);
    expect(manifest.headers.get("content-type")).toContain("manifest+json");
  });

  it("conecta a Supabase (:6543) y consulta libros reales en Open Library API", async () => {
    const health = await fetch(`${BASE_URL}/api/health`).then((r) => r.json());
    expect(health.ok).toBe(true);
    expect(health.database).toBe("connected");
    expect(health.totalBooks).toBeGreaterThanOrEqual(7);

    const search = await fetch(`${BASE_URL}/api/search?q=principito`).then(
      (r) => r.json()
    );
    expect(Array.isArray(search.results)).toBe(true);
    expect(search.results.length).toBeGreaterThan(0);
    expect(search.source).toBe("Open Library API");
  });

  it("ejecuta CRUD de libros + deduplicación offline por clientId", async () => {
    const clientId = `e2e-book-${Date.now()}`;
    const body = {
      clientId,
      title: "Prueba E2E Rayuela",
      author: "Julio Cortázar",
      status: "LEYENDO",
      totalPages: 600,
      currentPage: 45,
      lentTo: "Luis",
      notes: "Prueba automatizada",
    };

    const createRes = await fetch(`${BASE_URL}/api/books`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    expect(createRes.status).toBe(201);
    const { book } = await createRes.json();
    expect(book.id).toBeTruthy();

    // Retry with same clientId simulates offline sync replay -> deduplicated
    const dupRes = await fetch(`${BASE_URL}/api/books`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    expect(dupRes.status).toBe(200);
    const dup = await dupRes.json();
    expect(dup.deduplicated).toBe(true);
    expect(dup.book.id).toBe(book.id);

    // Advance pages until finished
    const patchRes = await fetch(`${BASE_URL}/api/books/${book.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPage: 600 }),
    });
    expect(patchRes.status).toBe(200);
    const patched = await patchRes.json();
    expect(patched.book.status).toBe("TERMINADO");

    // Delete test book so seeded library stays clean
    const delRes = await fetch(`${BASE_URL}/api/books/${book.id}`, {
      method: "DELETE",
    });
    expect(delRes.status).toBe(200);
  }, 20000);
});
