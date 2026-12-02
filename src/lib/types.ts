export type WorkType = "paper" | "book";
export type LanguageFilter = "all" | "en" | "zh";
export type TypeFilter = "all" | "papers" | "books";

export type SourceId =
  | "openalex"
  | "semantic-scholar"
  | "arxiv"
  | "doab"
  | "europe-pmc"
  | "internet-archive"
  | "project-gutenberg"
  | "open-library";

export interface SearchResult {
  id: string;
  title: string;
  authors: string[];
  year: number | null;
  venue: string | null;
  language: string | null;
  type: WorkType;
  doi: string | null;
  landingUrl: string | null;
  pdfUrl: string | null;
  epubUrl: string | null;
  isOpenAccess: boolean;
  source: SourceId;
  sourceLabel: string;
  abstract?: string | null;
}

export interface SourceStatus {
  source: SourceId;
  label: string;
  ok: boolean;
  count: number;
  error?: string;
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
  sources: SourceStatus[];
  tookMs: number;
}

export interface SearchParams {
  q: string;
  language: LanguageFilter;
  type: TypeFilter;
  limit?: number;
}
