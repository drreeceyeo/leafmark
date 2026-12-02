import { normalizeLanguageCode } from "../language";
import type { SearchResult } from "../types";
import { fetchJson, uniqueAuthors } from "../utils";

interface OlDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  language?: string[];
  ebook_access?: string;
  has_fulltext?: boolean;
  public_scan_b?: boolean;
  ia?: string[];
  publisher?: string[];
}

interface OlResponse {
  docs?: OlDoc[];
}

/**
 * Open Library — only public full-text items (not borrow-only).
 * File links use Internet Archive identifiers when present.
 */
export async function searchOpenLibrary(
  query: string,
  limit = 8,
): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    q: query,
    limit: String(Math.min(limit * 2, 20)),
    has_fulltext: "true",
    fields:
      "key,title,author_name,first_publish_year,language,ebook_access,has_fulltext,public_scan_b,ia,publisher",
  });

  const data = await fetchJson<OlResponse>(
    `https://openlibrary.org/search.json?${params.toString()}`,
    { label: "Open Library", timeoutMs: 10000 },
  );

  return (data.docs ?? [])
    .filter((doc) => {
      const access = (doc.ebook_access ?? "").toLowerCase();
      if (access === "borrowable" || access === "printdisabled") return false;
      return access === "public" || doc.public_scan_b === true;
    })
    .map((doc, index): SearchResult | null => {
      const title = (doc.title ?? "").trim();
      if (!title) return null;

      const iaIds = doc.ia ?? [];
      const preferred =
        iaIds.find((id) => /gut$/i.test(id) || id.toLowerCase().includes("gutenberg")) ||
        iaIds[0];
      if (!preferred) return null;

      const encoded = encodeURIComponent(preferred);
      const workKey = doc.key?.startsWith("/")
        ? doc.key
        : doc.key
          ? `/${doc.key}`
          : null;

      return {
        id: `ol:${doc.key ?? index}`,
        title,
        authors: uniqueAuthors(doc.author_name ?? []),
        year: doc.first_publish_year ?? null,
        venue: doc.publisher?.[0] ?? "Open Library",
        language: normalizeLanguageCode(doc.language?.[0] ?? null, title),
        type: "book",
        doi: null,
        landingUrl: workKey
          ? `https://openlibrary.org${workKey}`
          : `https://archive.org/details/${encoded}`,
        pdfUrl: `https://archive.org/download/${encoded}/${encoded}.pdf`,
        epubUrl: `https://archive.org/download/${encoded}/${encoded}.epub`,
        isOpenAccess: true,
        source: "open-library",
        sourceLabel: "Open Library",
      };
    })
    .filter((r): r is SearchResult => r !== null)
    .slice(0, limit);
}
