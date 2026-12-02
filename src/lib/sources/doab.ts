import { normalizeLanguageCode } from "../language";
import type { SearchResult } from "../types";
import {
  fetchJson,
  looksLikeEpubUrl,
  looksLikePdfUrl,
  safeHttpUrl,
  uniqueAuthors,
} from "../utils";

interface DoabBitstream {
  bundleName?: string;
  mimeType?: string;
  retrieveLink?: string;
  name?: string;
}

interface DoabMetadata {
  key?: string;
  value?: string;
}

interface DoabItem {
  uuid?: string;
  name?: string;
  handle?: string;
  bitstreams?: DoabBitstream[];
  metadata?: DoabMetadata[];
}

function meta(item: DoabItem, key: string): string[] {
  return (item.metadata ?? [])
    .filter((m) => m.key === key && m.value)
    .map((m) => String(m.value).trim())
    .filter(Boolean);
}

function bitstreamUrl(b: DoabBitstream): string | null {
  if (!b.retrieveLink) return null;
  const link = b.retrieveLink.startsWith("http")
    ? b.retrieveLink
    : `https://directory.doabooks.org${b.retrieveLink}`;
  return safeHttpUrl(link);
}

function findFormat(
  item: DoabItem,
  kind: "pdf" | "epub",
): string | null {
  const bits = item.bitstreams ?? [];
  for (const b of bits) {
    const link = bitstreamUrl(b);
    if (!link) continue;
    const name = (b.name ?? "").toLowerCase();
    const mime = (b.mimeType ?? "").toLowerCase();
    if (kind === "pdf") {
      if (
        mime === "application/pdf" ||
        looksLikePdfUrl(link) ||
        name.endsWith(".pdf")
      ) {
        return link;
      }
    } else if (
      mime.includes("epub") ||
      looksLikeEpubUrl(link) ||
      name.endsWith(".epub")
    ) {
      return link;
    }
  }

  // Fallback: DOAB sometimes stores full-text URLs in identifiers / relations
  const candidates = [
    ...meta(item, "dc.identifier.uri"),
    ...meta(item, "dc.identifier"),
    ...meta(item, "dc.relation.uri"),
  ];
  for (const c of candidates) {
    const url = safeHttpUrl(c);
    if (!url) continue;
    if (kind === "pdf" && looksLikePdfUrl(url)) return url;
    if (kind === "epub" && looksLikeEpubUrl(url)) return url;
  }
  return null;
}

export async function searchDoab(
  query: string,
  limit = 8,
): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    query: `dc.title:(${query}) OR dc.contributor.author:(${query})`,
    expand: "metadata,bitstreams",
  });

  const data = await fetchJson<DoabItem[]>(
    `https://directory.doabooks.org/rest/search?${params.toString()}`,
    { label: "DOAB", timeoutMs: 12000 },
  );

  const items = Array.isArray(data) ? data : [];
  return items
    .slice(0, limit)
    .map((item, index): SearchResult | null => {
      const title = meta(item, "dc.title")[0] || item.name?.trim() || "";
      if (!title) return null;

      const authors = uniqueAuthors([
        ...meta(item, "dc.contributor.author"),
        ...meta(item, "dc.creator"),
      ]);
      const yearRaw = meta(item, "dc.date.issued")[0] ?? meta(item, "dc.date")[0];
      const year = yearRaw ? Number(yearRaw.slice(0, 4)) || null : null;
      const lang = meta(item, "dc.language.iso")[0] ?? meta(item, "dc.language")[0];
      const publisher = meta(item, "dc.publisher")[0] ?? null;
      const doi =
        meta(item, "dc.identifier")
          .map((v) => v.replace(/^doi:/i, ""))
          .find((v) => /^10\.\d{4,}/.test(v)) ?? null;

      const handle = item.handle
        ? `https://directory.doabooks.org/handle/${item.handle}`
        : item.uuid
          ? `https://directory.doabooks.org/handle/${item.uuid}`
          : null;

      const pdfUrl = findFormat(item, "pdf");
      const epubUrl = findFormat(item, "epub");

      return {
        id: `doab:${item.uuid ?? item.handle ?? index}`,
        title,
        authors,
        year,
        venue: publisher,
        language: normalizeLanguageCode(lang, title),
        type: "book",
        doi,
        landingUrl: handle,
        pdfUrl,
        epubUrl,
        isOpenAccess: true,
        source: "doab",
        sourceLabel: "DOAB",
      };
    })
    .filter((r): r is SearchResult => r !== null);
}
