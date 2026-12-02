import { normalizeLanguageCode } from "../language";
import type { SearchResult } from "../types";
import { fetchJson, uniqueAuthors } from "../utils";

interface IaDoc {
  identifier?: string;
  title?: string | string[];
  creator?: string | string[];
  year?: string | number | string[];
  language?: string | string[];
  publisher?: string | string[];
  licenseurl?: string | string[];
  format?: string | string[];
}

interface IaResponse {
  response?: { docs?: IaDoc[] };
}

function asArray(value: string | string[] | number | undefined | null): string[] {
  if (value == null) return [];
  if (Array.isArray(value)) return value.map(String);
  return [String(value)];
}

function isOpenLicense(urls: string[]): boolean {
  if (urls.length === 0) return true;
  return urls.some((u) => {
    const lower = u.toLowerCase();
    return (
      lower.includes("creativecommons.org") ||
      lower.includes("publicdomain") ||
      lower.includes("openaccess") ||
      lower.includes("gutenberg")
    );
  });
}

function hasFormat(formats: string[], needle: string): boolean {
  const n = needle.toLowerCase();
  return formats.some((f) => f.toLowerCase().includes(n));
}

export async function searchInternetArchive(
  query: string,
  limit = 8,
): Promise<SearchResult[]> {
  // Open / CC / public-domain texts that offer PDF and/or EPUB.
  const q = [
    `(${query})`,
    "mediatype:texts",
    "(collection:(opensource) OR collection:(americana) OR collection:(gutenberg) OR collection:(doab) OR licenseurl:(*creativecommons.org*) OR licenseurl:(*publicdomain*))",
    "(format:PDF OR format:EPUB OR format:\"Acrobat PDF\" OR format:\"EPUB\")",
  ].join(" AND ");

  const params = new URLSearchParams({
    q,
    fl: "identifier,title,creator,year,language,publisher,licenseurl,format",
    rows: String(Math.min(limit, 15)),
    page: "1",
    output: "json",
    sort: "downloads desc",
  });

  const data = await fetchJson<IaResponse>(
    `https://archive.org/advancedsearch.php?${params.toString()}`,
    { label: "Internet Archive", timeoutMs: 12000 },
  );

  return (data.response?.docs ?? [])
    .map((doc): SearchResult | null => {
      const id = doc.identifier;
      if (!id) return null;
      const title = asArray(doc.title)[0]?.trim();
      if (!title) return null;

      const licenses = asArray(doc.licenseurl);
      if (!isOpenLicense(licenses) && licenses.length > 0) return null;

      const yearRaw = asArray(doc.year)[0];
      const year = yearRaw ? Number(String(yearRaw).slice(0, 4)) || null : null;
      const lang = asArray(doc.language)[0] ?? null;
      const formats = asArray(doc.format);
      const encoded = encodeURIComponent(id);

      const pdfUrl = hasFormat(formats, "pdf")
        ? `https://archive.org/download/${encoded}/${encoded}.pdf`
        : null;
      const epubUrl = hasFormat(formats, "epub")
        ? `https://archive.org/download/${encoded}/${encoded}.epub`
        : null;

      return {
        id: `ia:${id}`,
        title,
        authors: uniqueAuthors(asArray(doc.creator)),
        year,
        venue: asArray(doc.publisher)[0] ?? "Internet Archive",
        language: normalizeLanguageCode(lang, title),
        type: "book",
        doi: null,
        landingUrl: `https://archive.org/details/${encoded}`,
        pdfUrl,
        epubUrl,
        isOpenAccess: true,
        source: "internet-archive",
        sourceLabel: "Internet Archive",
      };
    })
    .filter((r): r is SearchResult => r !== null)
    .slice(0, limit);
}
