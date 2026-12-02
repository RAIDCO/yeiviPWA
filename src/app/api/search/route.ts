import { NextRequest, NextResponse } from "next/server";
import type { SearchBookResult } from "@/lib/types";

export const dynamic = "force-dynamic";

interface OpenLibraryDoc {
  key: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  number_of_pages_median?: number;
  cover_i?: number;
}

export async function GET(request: NextRequest) {
  const query = new URL(request.url).searchParams.get("q")?.trim();
  if (!query || query.length < 2) {
    return NextResponse.json(
      { error: "Escribe al menos 2 caracteres para buscar" },
      { status: 400 }
    );
  }

  try {
    const url = new URL("https://openlibrary.org/search.json");
    url.searchParams.set("q", query);
    url.searchParams.set("limit", "10");
    url.searchParams.set(
      "fields",
      "key,title,author_name,first_publish_year,number_of_pages_median,cover_i"
    );

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "EstantePWA/1.0 (academic-pwa)",
      },
      cache: "no-store",
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`Open Library HTTP ${res.status}`);
    }

    const payload = (await res.json()) as { docs?: OpenLibraryDoc[] };

    const results: SearchBookResult[] = (payload.docs || [])
      .filter((doc) => Boolean(doc.title))
      .map((doc) => ({
        key: doc.key,
        title: doc.title as string,
        author: doc.author_name?.[0] || "Autor desconocido",
        publishYear: doc.first_publish_year ?? null,
        totalPages:
          doc.number_of_pages_median && doc.number_of_pages_median > 10
            ? doc.number_of_pages_median
            : 250,
        coverUrl: doc.cover_i
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
          : null,
      }));

    return NextResponse.json(
      {
        query,
        results,
        source: "Open Library API",
      },
      {
        headers: {
          "Cache-Control": "public, max-age=1800, stale-while-revalidate=3600",
        },
      }
    );
  } catch (error) {
    console.error("Open Library search error:", error);
    return NextResponse.json(
      { error: "No se pudo consultar Open Library en este momento" },
      { status: 502 }
    );
  }
}
