import { normalizeLanguageCode } from "../language";
import type { SearchResult, WorkType } from "../types";
import { fetchJson, safeHttpUrl, uniqueAuthors } from "../utils";

interface OpenAlexWork {
  id?: string;
  doi?: string | null;
  title?: string | null;
  display_name?: string | null;
  publication_year?: number | null;
  type?: string | null;
  language?: string | null;
  primary_location?: {
    landing_page_url?: string | null;
    pdf_url?: string | null;
    source?: { display_name?: string | null } | null;
  } | null;
  open_access?: {
    is_oa?: boolean;
    oa_url?: string | null;
  } | null;
  authorships?: Array<{ author?: { display_name?: string | null } | null }>;
  best_oa_location?: {
    pdf_url?: string | null;
    landing_page_url?: string | null;
  } | null;
}

interface OpenAlexResponse {
  results?: OpenAlexWork[];
}

function mapType(raw: string | null | undefined): WorkType {
  const t = (raw ?? "").toLowerCase();
  if (t.includes("book")) return "book";
  return "paper";
}

export async function searchOpenAlex(
  query: string,
  limit = 12,
): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    search: query,
    per_page: String(Math.min(limit, 25)),
    mailto: "leafmark@openaccess.local",
  });

  const data = await fetchJson<OpenAlexResponse>(
    `https://api.openalex.org/works?${params}`,
    { label: "OpenAlex", timeoutMs: 10000 },
  );

  return (data.results ?? [])
    .map((work, index): SearchResult | null => {
      const title = (work.display_name || work.title || "").trim();
      if (!title) return null;

      const pdfUrl =
        safeHttpUrl(work.best_oa_location?.pdf_url) ||
        safeHttpUrl(work.primary_location?.pdf_url) ||
        safeHttpUrl(work.open_access?.oa_url);

      const landingUrl =
        safeHttpUrl(work.primary_location?.landing_page_url) ||
        safeHttpUrl(work.best_oa_location?.landing_page_url) ||
        (work.doi
          ? safeHttpUrl(
              work.doi.startsWith("http")
                ? work.doi
                : `https://doi.org/${work.doi.replace(/^https?:\/\/doi\.org\//i, "")}`,
            )
          : null) ||
        safeHttpUrl(work.id?.replace("https://openalex.org/", "https://openalex.org/"));

      const isOpenAccess = Boolean(work.open_access?.is_oa || pdfUrl);

      return {
        id: `openalex:${work.id ?? index}`,
        title,
        authors: uniqueAuthors(
          (work.authorships ?? []).map((a) => a.author?.display_name),
        ),
        year: work.publication_year ?? null,
        venue: work.primary_location?.source?.display_name ?? null,
        language: normalizeLanguageCode(work.language, title),
        type: mapType(work.type),
        doi: work.doi?.replace(/^https?:\/\/doi\.org\//i, "") ?? null,
        landingUrl,
        pdfUrl,
        epubUrl: null,
        isOpenAccess,
        source: "openalex",
        sourceLabel: "OpenAlex",
      };
    })
    .filter((r): r is SearchResult => r !== null);
}
