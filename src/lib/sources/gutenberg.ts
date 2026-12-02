import { normalizeLanguageCode } from "../language";
import type { SearchResult } from "../types";
import { fetchJson, uniqueAuthors } from "../utils";

/**
 * Project Gutenberg via Gutendex (public, no key).
 * https://gutendex.com/
 */
interface GutendexAuthor {
  name?: string;
}

interface GutendexBook {
  id?: number;
  title?: string;
  authors?: GutendexAuthor[];
  languages?: string[];
  formats?: Record<string, string>;
  copyright?: boolean | null;
  download_count?: number;
}

interface GutendexResponse {
  results?: GutendexBook[];
}

function pickFormat(
  formats: Record<string, string> | undefined,
  kind: "pdf" | "epub",
): string | null {
  if (!formats) return null;
  const entries = Object.entries(formats);
  if (kind === "epub") {
    const epub =
      entries.find(([mime]) => mime.includes("epub+zip")) ||
      entries.find(([mime, url]) => mime.includes("epub") || url.includes(".epub"));
    return epub?.[1] ?? null;
  }
  const pdf =
    entries.find(([mime]) => mime === "application/pdf") ||
    entries.find(([mime, url]) => mime.includes("pdf") || url.includes(".pdf"));
  return pdf?.[1] ?? null;
}

export async function searchProjectGutenberg(
  query: string,
  limit = 8,
): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    search: query,
  });

  const data = await fetchJson<GutendexResponse>(
    `https://gutendex.com/books?${params.toString()}`,
    { label: "Project Gutenberg", timeoutMs: 10000 },
  );

  return (data.results ?? [])
    .slice(0, limit)
    .map((book, index): SearchResult | null => {
      const title = (book.title ?? "").trim();
      if (!title) return null;

      // Gutendex marks copyrighted works; skip those that are not public domain / open.
      if (book.copyright === true) return null;

      const pdfUrl = pickFormat(book.formats, "pdf");
      const epubUrl = pickFormat(book.formats, "epub");
      if (!pdfUrl && !epubUrl) return null;

      const lang = book.languages?.[0] ?? null;
      const id = book.id ?? index;

      return {
        id: `gutenberg:${id}`,
        title,
        authors: uniqueAuthors((book.authors ?? []).map((a) => a.name)),
        year: null,
        venue: "Project Gutenberg",
        language: normalizeLanguageCode(lang, title),
        type: "book",
        doi: null,
        landingUrl: `https://www.gutenberg.org/ebooks/${id}`,
        pdfUrl,
        epubUrl,
        isOpenAccess: true,
        source: "project-gutenberg",
        sourceLabel: "Project Gutenberg",
      };
    })
    .filter((r): r is SearchResult => r !== null);
}
