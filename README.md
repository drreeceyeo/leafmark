# Leafmark

Search open-access academic papers and openly licensed books across English and Chinese scholarly sources. Results surface free **PDF** and/or **ePUB** downloads when available from official repositories. Pirate sites are never queried.

## Features

- Query by title, author, DOI, or keywords (CJK supported)
- Language filter: All / English / Chinese
- Type filter: Papers / Books / Both
- Ranked results with OA badge, format badges (PDF / ePUB), download buttons when free files exist, otherwise “No free file” + landing page

## Sources (v1)

| Source | Content | Formats | Auth |
| --- | --- | --- | --- |
| [OpenAlex](https://openalex.org) | Papers & books, OA URLs | PDF when linked | None (polite pool) |
| [Semantic Scholar](https://www.semanticscholar.org) | Papers + `openAccessPdf` | PDF | Optional `SEMANTIC_SCHOLAR_API_KEY` |
| [arXiv](https://arxiv.org) | Preprints | PDF | None |
| [Europe PMC](https://europepmc.org) | Life-science OA articles | PDF | None |
| [DOAB](https://www.doabooks.org) | Directory of Open Access Books | PDF / ePUB when bitstreams exist | None |
| [Internet Archive](https://archive.org) | Open / CC / public-domain texts | PDF / ePUB | None |
| [Project Gutenberg](https://www.gutenberg.org) via Gutendex | Public-domain ebooks | ePUB (PDF when present) | None |
| [Open Library](https://openlibrary.org) | Public full-text only (not borrow) | PDF / ePUB via IA ids | None |

**Not included:** CNKI, Wanfang, and similar Chinese commercial databases require paid APIs. Leafmark does not scrape them. Chinese-language scholarship is still discoverable via OpenAlex, Semantic Scholar, arXiv, and open book collections when those indexes cover it.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Optional env

```bash
# Improves Semantic Scholar rate limits; app works without it
SEMANTIC_SCHOLAR_API_KEY=your_key_here
```

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm start` — serve production build
- `npm run lint` — ESLint

## Legal stance

Leafmark only surfaces open-access / freely available files and official publisher or repository landing pages. Sci-Hub, Library Genesis, Z-Library, Anna’s Archive, torrents, and unauthorized book mirrors are out of scope and will not be added.
