import { NextRequest, NextResponse } from "next/server";
import { searchAll } from "@/lib/sources";
import type { LanguageFilter, TypeFilter } from "@/lib/types";

export const runtime = "nodejs";

const ALLOWED_LANG = new Set(["all", "en", "zh"]);
const ALLOWED_TYPE = new Set(["all", "papers", "books"]);

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const q = (searchParams.get("q") ?? "").trim();
  const language = (searchParams.get("language") ?? "all") as LanguageFilter;
  const type = (searchParams.get("type") ?? "all") as TypeFilter;

  if (!q) {
    return NextResponse.json(
      { error: "Missing query parameter q" },
      { status: 400 },
    );
  }

  if (q.length > 300) {
    return NextResponse.json(
      { error: "Query is too long (max 300 characters)" },
      { status: 400 },
    );
  }

  if (!ALLOWED_LANG.has(language) || !ALLOWED_TYPE.has(type)) {
    return NextResponse.json({ error: "Invalid filters" }, { status: 400 });
  }

  try {
    const data = await searchAll({ q, language, type });
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Search failed unexpectedly";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
