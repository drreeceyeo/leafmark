import { matchesLanguageFilter } from "../language";
import type {
  LanguageFilter,
  SearchParams,
  SearchResponse,
  SearchResult,
  SourceId,
  SourceStatus,
  TypeFilter,
} from "../types";
import { hasFreeDownload, normalizeTitle } from "../utils";
import { searchArxiv } from "./arxiv";
import { searchDoab } from "./doab";
import { searchEuropePmc } from "./europePmc";
import { searchProjectGutenberg } from "./gutenberg";
import { searchInternetArchive } from "./internetArchive";
import { searchOpenAlex } from "./openalex";
import { searchOpenLibrary } from "./openLibrary";
import { searchSemanticScholar } from "./semanticScholar";

const SOURCE_LABELS: Record<SourceId, string> = {
  openalex: "OpenAlex",
  "semantic-scholar": "Semantic Scholar",
  arxiv: "arXiv",
  doab: "DOAB",
  "europe-pmc": "Europe PMC",
  "internet-archive": "Internet Archive",
  "project-gutenberg": "Project Gutenberg",
  "open-library": "Open Library",
};

type Runner = {
  id: SourceId;
  run: (q: string) => Promise<SearchResult[]>;
  forTypes: Array<"papers" | "books" | "all">;
};

const RUNNERS: Runner[] = [
  {
    id: "openalex",
    run: (q) => searchOpenAlex(q, 14),
    forTypes: ["all", "papers", "books"],
  },
  {
    id: "semantic-scholar",
    run: (q) => searchSemanticScholar(q, 10),
    forTypes: ["all", "papers"],
  },
  {
    id: "arxiv",
    run: (q) => searchArxiv(q, 10),
    forTypes: ["all", "papers"],
  },
  {
    id: "europe-pmc",
    run: (q) => searchEuropePmc(q, 10),
    forTypes: ["all", "papers"],
  },
  {
    id: "doab",
    run: (q) => searchDoab(q, 8),
    forTypes: ["all", "books"],
  },
  {
    id: "internet-archive",
    run: (q) => searchInternetArchive(q, 8),
    forTypes: ["all", "books"],
  },
  {
    id: "project-gutenberg",
    run: (q) => searchProjectGutenberg(q, 8),
    forTypes: ["all", "books"],
  },
  {
    id: "open-library",
    run: (q) => searchOpenLibrary(q, 8),
    forTypes: ["all", "books"],
  },
];

function downloadScore(result: SearchResult): number {
  let score = 0;
  if (result.pdfUrl) score += 40;
  if (result.epubUrl) score += 28;
  else if (result.isOpenAccess && !result.pdfUrl) score += 12;
  return score;
}

function scoreResult(result: SearchResult, query: string): number {
  const q = normalizeTitle(query);
  const title = normalizeTitle(result.title);
  let score = downloadScore(result);

  if (title === q) score += 50;
  else if (title.includes(q) || q.includes(title)) score += 28;
  else {
    const qTokens = new Set(q.split(" ").filter((t) => t.length > 1));
    const tTokens = title.split(" ");
    let hits = 0;
    for (const t of tTokens) {
      if (qTokens.has(t)) hits += 1;
    }
    score += Math.min(24, hits * 4);
  }

  if (result.year) {
    const age = Math.max(0, new Date().getFullYear() - result.year);
    score += Math.max(0, 10 - Math.floor(age / 5));
  }

  if (result.type === "book") score += 2;
  return score;
}

function mergeFormats(a: SearchResult, b: SearchResult): SearchResult {
  return {
    ...a,
    pdfUrl: a.pdfUrl || b.pdfUrl,
    epubUrl: a.epubUrl || b.epubUrl,
    landingUrl: a.landingUrl || b.landingUrl,
    doi: a.doi || b.doi,
    venue: a.venue || b.venue,
    year: a.year ?? b.year,
    authors: a.authors.length >= b.authors.length ? a.authors : b.authors,
    isOpenAccess: a.isOpenAccess || b.isOpenAccess || hasFreeDownload(a) || hasFreeDownload(b),
    abstract: a.abstract || b.abstract,
  };
}

function dedupe(results: SearchResult[]): SearchResult[] {
  const prefer = (a: SearchResult, b: SearchResult) => {
    const merged = mergeFormats(a, b);
    const aScore = downloadScore(a);
    const bScore = downloadScore(b);
    // Keep identity/metadata from the stronger download side, formats from both
    const base = aScore >= bScore ? a : b;
    return mergeFormats(base, merged);
  };

  const winners: SearchResult[] = [];
  const doiIndex = new Map<string, number>();
  const titleIndex = new Map<string, number>();

  for (const result of results) {
    const doiKey = result.doi?.toLowerCase() ?? null;
    const titleKey = `${normalizeTitle(result.title)}|${result.year ?? ""}`;

    const existingIdx =
      (doiKey !== null ? doiIndex.get(doiKey) : undefined) ??
      titleIndex.get(titleKey);

    if (existingIdx !== undefined) {
      winners[existingIdx] = prefer(winners[existingIdx], result);
      if (doiKey) doiIndex.set(doiKey, existingIdx);
      titleIndex.set(titleKey, existingIdx);
      continue;
    }

    const idx = winners.length;
    winners.push(result);
    if (doiKey) doiIndex.set(doiKey, idx);
    titleIndex.set(titleKey, idx);
  }

  return winners;
}

function filterByType(results: SearchResult[], type: TypeFilter): SearchResult[] {
  if (type === "all") return results;
  if (type === "papers") return results.filter((r) => r.type === "paper");
  return results.filter((r) => r.type === "book");
}

function filterByLanguage(
  results: SearchResult[],
  language: LanguageFilter,
): SearchResult[] {
  return results.filter((r) =>
    matchesLanguageFilter(r.language, r.title, language),
  );
}

export async function searchAll(params: SearchParams): Promise<SearchResponse> {
  const started = Date.now();
  const query = params.q.trim();
  const type = params.type ?? "all";
  const language = params.language ?? "all";
  const limit = Math.min(Math.max(params.limit ?? 40, 5), 60);

  const selected = RUNNERS.filter((r) => r.forTypes.includes(type));

  const settled = await Promise.allSettled(
    selected.map(async (runner) => {
      const results = await runner.run(query);
      return { runner, results };
    }),
  );

  const sources: SourceStatus[] = [];
  const pooled: SearchResult[] = [];

  settled.forEach((outcome, index) => {
    const runner = selected[index];
    if (outcome.status === "fulfilled") {
      sources.push({
        source: runner.id,
        label: SOURCE_LABELS[runner.id],
        ok: true,
        count: outcome.value.results.length,
      });
      pooled.push(...outcome.value.results);
    } else {
      const message =
        outcome.reason instanceof Error
          ? outcome.reason.message
          : "Unknown error";
      sources.push({
        source: runner.id,
        label: SOURCE_LABELS[runner.id],
        ok: false,
        count: 0,
        error: message,
      });
    }
  });

  const merged = filterByLanguage(
    filterByType(dedupe(pooled), type),
    language,
  )
    .map((r) => ({ r, score: scoreResult(r, query) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ r }) => r);

  return {
    query,
    results: merged,
    sources,
    tookMs: Date.now() - started,
  };
}
