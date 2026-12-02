"use client";

import { FormEvent, useEffect, useId, useRef, useState, useTransition } from "react";
import type {
  LanguageFilter,
  SearchResponse,
  SearchResult,
  TypeFilter,
} from "@/lib/types";
import { languageLabel } from "@/lib/language";

type Status = "idle" | "loading" | "done" | "error";

export default function SearchApp() {
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState<LanguageFilter>("all");
  const [type, setType] = useState<TypeFilter>("all");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsHeadingId = useId();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function runSearch(nextQuery: string) {
    const q = nextQuery.trim();
    if (!q) return;

    setHasSearched(true);
    setStatus("loading");
    setError(null);

    try {
      const params = new URLSearchParams({
        q,
        language,
        type,
      });
      const res = await fetch(`/api/search?${params.toString()}`);
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || `Search failed (${res.status})`);
      }
      startTransition(() => {
        setData(payload as SearchResponse);
        setStatus("done");
      });
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Search failed");
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void runSearch(query);
  }

  const loading = status === "loading" || isPending;
  const results = data?.results ?? [];
  const failedSources = data?.sources.filter((s) => !s.ok) ?? [];

  return (
    <div className="page-shell">
      <div className="atmosphere" aria-hidden="true">
        <span className="orb orb-a" />
        <span className="orb orb-b" />
        <span className="orb orb-c" />
        <span className="grain" />
      </div>

      <header className="site-header">
        <div className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 48 48" className="leaf-icon">
            <path
              d="M24 4c8 8 14 16 14 26a14 14 0 0 1-28 0C10 20 16 12 24 4Z"
              fill="currentColor"
              opacity="0.92"
            />
            <path
              d="M24 10c0 14-1.5 22-8 30"
              fill="none"
              stroke="#071A1C"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.35"
            />
          </svg>
        </div>
        <p className="brand-name">Leafmark</p>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <p className="eyebrow">Open scholarship, lawfully linked</p>
          <h1 id="hero-title" className="hero-title">
            Leafmark
          </h1>
          <p className="hero-support">
            Search English and Chinese open repositories for freely available
            academic PDFs and ePUBs — papers and openly licensed books only.
          </p>

          <form className="search-panel" onSubmit={onSubmit} role="search">
            <label className="sr-only" htmlFor="leafmark-query">
              Search papers and open books
            </label>
            <div className="search-row">
              <input
                id="leafmark-query"
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Title, author, DOI, or keywords — 中文也可"
                autoComplete="off"
                spellCheck={false}
                maxLength={300}
              />
              <button type="submit" className="search-btn" disabled={loading || !query.trim()}>
                {loading ? "Searching…" : "Search"}
              </button>
            </div>

            <div className="filters" role="group" aria-label="Search filters">
              <div className="filter-group">
                <span className="filter-label">Language</span>
                <div className="segmented">
                  {(
                    [
                      ["all", "All"],
                      ["en", "English"],
                      ["zh", "Chinese"],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={language === value ? "active" : undefined}
                      aria-pressed={language === value}
                      onClick={() => setLanguage(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="filter-group">
                <span className="filter-label">Type</span>
                <div className="segmented">
                  {(
                    [
                      ["all", "Both"],
                      ["papers", "Papers"],
                      ["books", "Books"],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={type === value ? "active" : undefined}
                      aria-pressed={type === value}
                      onClick={() => setType(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </form>
        </section>

        <section
          className="results-section"
          aria-labelledby={resultsHeadingId}
          aria-live="polite"
        >
          <div className="results-header">
            <h2 id={resultsHeadingId}>
              {!hasSearched
                ? "Ready when you are"
                : loading
                  ? "Gathering open sources"
                  : status === "error"
                    ? "Something went wrong"
                    : results.length
                      ? `${results.length} result${results.length === 1 ? "" : "s"}`
                      : "No matches"}
            </h2>
            {data && status === "done" ? (
              <p className="meta-line">
                Queried in {(data.tookMs / 1000).toFixed(1)}s ·{" "}
                {data.sources.filter((s) => s.ok).length}/
                {data.sources.length} sources responded
              </p>
            ) : null}
          </div>

          {!hasSearched ? (
            <div className="empty-state">
              <p>
                Try <button type="button" className="text-link" onClick={() => { setQuery("attention is all you need"); void runSearch("attention is all you need"); }}>Attention Is All You Need</button>
                {" "}or{" "}
                <button type="button" className="text-link" onClick={() => { setQuery("深度学习"); void runSearch("深度学习"); }}>深度学习</button>.
              </p>
              <p className="fine-print">
                Leafmark only surfaces open-access PDFs and ePUBs from official
                repositories. Pirate sites are never queried.
              </p>
            </div>
          ) : null}

          {loading ? (
            <ul className="skeleton-list" aria-hidden="true">
              {Array.from({ length: 4 }).map((_, i) => (
                <li key={i} className="skeleton-item" style={{ animationDelay: `${i * 80}ms` }} />
              ))}
            </ul>
          ) : null}

          {status === "error" && error ? (
            <div className="error-banner" role="alert">
              <p>{error}</p>
              <button type="button" onClick={() => void runSearch(query)}>
                Retry
              </button>
            </div>
          ) : null}

          {status === "done" && results.length === 0 ? (
            <div className="empty-state">
              <p>
                No open results for “{data?.query}”. Try a broader keyword, an
                English title, or switch language to All.
              </p>
            </div>
          ) : null}

          {failedSources.length > 0 && status === "done" ? (
            <p className="partial-note">
              Partial results — unavailable:{" "}
              {failedSources.map((s) => s.label).join(", ")}.
            </p>
          ) : null}

          {results.length > 0 && !loading ? (
            <ol className="results-list">
              {results.map((result, index) => (
                <ResultCard key={result.id} result={result} index={index} />
              ))}
            </ol>
          ) : null}
        </section>
      </main>

      <footer className="site-footer">
        <p>
          Sources: OpenAlex, Semantic Scholar, arXiv, Europe PMC, DOAB, Internet
          Archive, Project Gutenberg, Open Library. CNKI / Wanfang require paid
          APIs and are not scraped.
        </p>
      </footer>
    </div>
  );
}

function ResultCard({ result, index }: { result: SearchResult; index: number }) {
  const authors =
    result.authors.length > 0
      ? result.authors.slice(0, 4).join(", ") +
        (result.authors.length > 4 ? " et al." : "")
      : "Unknown authors";

  const hasPdf = Boolean(result.pdfUrl);
  const hasEpub = Boolean(result.epubUrl);
  const hasDownload = hasPdf || hasEpub;

  return (
    <li className="result-item" style={{ animationDelay: `${Math.min(index, 12) * 45}ms` }}>
      <div className="result-top">
        <div className="badges">
          <span className={`badge type-${result.type}`}>
            {result.type === "book" ? "Book" : "Paper"}
          </span>
          {result.isOpenAccess || hasDownload ? (
            <span className="badge oa">Open access</span>
          ) : (
            <span className="badge closed">No free file</span>
          )}
          {hasPdf ? <span className="badge format-pdf">PDF</span> : null}
          {hasEpub ? <span className="badge format-epub">ePUB</span> : null}
          <span className="badge source">{result.sourceLabel}</span>
        </div>
        <h3 className="result-title">{result.title}</h3>
        <p className="result-authors">{authors}</p>
        <p className="result-meta">
          {[
            result.year ? String(result.year) : null,
            result.venue,
            languageLabel(result.language),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>

      <div className="result-actions">
        {hasPdf ? (
          <a
            className="btn pdf"
            href={result.pdfUrl!}
            target="_blank"
            rel="noopener noreferrer"
          >
            PDF
          </a>
        ) : null}
        {hasEpub ? (
          <a
            className="btn epub"
            href={result.epubUrl!}
            target="_blank"
            rel="noopener noreferrer"
          >
            ePUB
          </a>
        ) : null}
        {!hasDownload ? (
          <span className="btn pdf disabled" title="No free PDF or ePUB available">
            No free file
          </span>
        ) : null}
        {result.landingUrl ? (
          <a
            className="btn ghost"
            href={result.landingUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Page
          </a>
        ) : null}
      </div>
    </li>
  );
}
