import { normalizeLanguageCode } from "../language";
import type { SearchResult } from "../types";
import { fetchJson, safeHttpUrl, uniqueAuthors } from "../utils";

interface S2Paper {
  paperId?: string;
  title?: string;
  year?: number | null;
  venue?: string | null;
  url?: string | null;
  abstract?: string | null;
  publicationTypes?: string[] | null;
  externalIds?: { DOI?: string | null } | null;
  openAccessPdf?: { url?: string | null } | null;
  authors?: Array<{ name?: string | null }>;
}

interface S2Response {
  data?: S2Paper[];
}

export async function searchSemanticScholar(
  query: string,
  limit = 10,
): Promise<SearchResult[]> {
  const fields = [
    "title",
    "authors",
    "year",
    "venue",
    "openAccessPdf",
    "externalIds",
    "url",
    "abstract",
    "publicationTypes",
  ].join(",");

  const params = new URLSearchParams({
    query,
    limit: String(Math.min(limit, 20)),
    fields,
  });

  const headers: Record<string, string> = {};
  const apiKey = process.env.SEMANTIC_SCHOLAR_API_KEY;
  if (apiKey) headers["x-api-key"] = apiKey;

  const data = await fetchJson<S2Response>(
    `https://api.semanticscholar.org/graph/v1/paper/search?${params}`,
    { label: "Semantic Scholar", timeoutMs: 10000, headers },
  );

  return (data.data ?? [])
    .map((paper, index): SearchResult | null => {
      const title = (paper.title ?? "").trim();
      if (!title) return null;

      const types = (paper.publicationTypes ?? []).map((t) => t.toLowerCase());
      const isBook = types.some((t) => t.includes("book"));
      const pdfUrl = safeHttpUrl(paper.openAccessPdf?.url);
      const doi = paper.externalIds?.DOI ?? null;

      return {
        id: `s2:${paper.paperId ?? index}`,
        title,
        authors: uniqueAuthors((paper.authors ?? []).map((a) => a.name)),
        year: paper.year ?? null,
        venue: paper.venue ?? null,
        language: normalizeLanguageCode(null, `${title} ${paper.abstract ?? ""}`),
        type: isBook ? "book" : "paper",
        doi,
        landingUrl:
          safeHttpUrl(paper.url) ||
          (doi ? `https://doi.org/${doi}` : null),
        pdfUrl,
        epubUrl: null,
        isOpenAccess: Boolean(pdfUrl),
        source: "semantic-scholar",
        sourceLabel: "Semantic Scholar",
        abstract: paper.abstract ?? null,
      };
    })
    .filter((r): r is SearchResult => r !== null);
}
