import { normalizeLanguageCode } from "../language";
import type { SearchResult } from "../types";
import { fetchJson, safeHttpUrl, uniqueAuthors } from "../utils";

interface EpmcResult {
  id?: string;
  source?: string;
  title?: string;
  authorString?: string;
  journalTitle?: string;
  pubYear?: string;
  doi?: string;
  isOpenAccess?: string;
  hasPDF?: string;
  language?: string;
  abstractText?: string;
}

interface EpmcResponse {
  resultList?: { result?: EpmcResult[] };
}

export async function searchEuropePmc(
  query: string,
  limit = 10,
): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    query: `${query} OPEN_ACCESS:y`,
    format: "json",
    resultType: "core",
    pageSize: String(Math.min(limit, 20)),
  });

  const data = await fetchJson<EpmcResponse>(
    `https://www.ebi.ac.uk/europepmc/webservices/rest/search?${params}`,
    { label: "Europe PMC", timeoutMs: 10000 },
  );

  return (data.resultList?.result ?? [])
    .map((item, index): SearchResult | null => {
      const title = (item.title ?? "").replace(/<[^>]+>/g, "").trim();
      if (!title) return null;

      const source = (item.source ?? "MED").toUpperCase();
      const id = item.id ?? String(index);
      const landingUrl = `https://europepmc.org/article/${source}/${id}`;

      let pdfUrl: string | null = null;
      if (item.hasPDF === "Y") {
        if (source === "PMC") {
          const pmcId = id.toUpperCase().startsWith("PMC") ? id : `PMC${id}`;
          pdfUrl = safeHttpUrl(
            `https://europepmc.org/articles/${pmcId}?pdf=render`,
          );
        } else {
          pdfUrl = safeHttpUrl(
            `https://europepmc.org/articles/${source}${id}?pdf=render`,
          );
        }
      }

      return {
        id: `epmc:${source}:${id}`,
        title,
        authors: uniqueAuthors(
          (item.authorString ?? "")
            .split(",")
            .map((a) => a.trim())
            .filter(Boolean),
        ),
        year: item.pubYear ? Number(item.pubYear) || null : null,
        venue: item.journalTitle ?? null,
        language: normalizeLanguageCode(item.language, title),
        type: "paper",
        doi: item.doi ?? null,
        landingUrl,
        pdfUrl,
        epubUrl: null,
        isOpenAccess: item.isOpenAccess === "Y" || Boolean(pdfUrl),
        source: "europe-pmc",
        sourceLabel: "Europe PMC",
        abstract: item.abstractText ?? null,
      };
    })
    .filter((r): r is SearchResult => r !== null);
}
