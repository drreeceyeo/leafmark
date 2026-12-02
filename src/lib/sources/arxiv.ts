import { normalizeLanguageCode } from "../language";
import type { SearchResult } from "../types";
import { fetchText, uniqueAuthors } from "../utils";

function xmlTag(block: string, tag: string): string | null {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i");
  const match = block.match(re);
  if (!match) return null;
  return match[1]
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function xmlTags(block: string, tag: string): string[] {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "gi");
  const out: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(block)) !== null) {
    const name = match[1]
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (name) out.push(name);
  }
  return out;
}

export async function searchArxiv(
  query: string,
  limit = 10,
): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    search_query: `all:${query}`,
    start: "0",
    max_results: String(Math.min(limit, 20)),
    sortBy: "relevance",
    sortOrder: "descending",
  });

  const xml = await fetchText(
    `https://export.arxiv.org/api/query?${params}`,
    { label: "arXiv", timeoutMs: 12000 },
  );

  const entries = xml.split(/<entry>/i).slice(1);
  return entries
    .map((entry, index): SearchResult | null => {
      const title = xmlTag(entry, "title")?.replace(/\s+/g, " ");
      if (!title) return null;

      const idUrl = xmlTag(entry, "id") ?? "";
      const arxivId =
        idUrl.match(/arxiv\.org\/abs\/([^\s/]+)/i)?.[1] ??
        idUrl.split("/").pop() ??
        `entry-${index}`;
      const published = xmlTag(entry, "published");
      const year = published ? Number(published.slice(0, 4)) || null : null;
      const summary = xmlTag(entry, "summary");
      const authors = uniqueAuthors(
        xmlTags(entry, "name").length
          ? xmlTags(entry, "name")
          : xmlTags(entry, "author"),
      );

      const categories = xmlTags(entry, "category");
      // arXiv category tags often appear as attributes; fallback venue
      const venueMatch = entry.match(/term="([^"]+)"/i);
      const venue = venueMatch?.[1]
        ? `arXiv:${venueMatch[1]}`
        : categories[0]
          ? `arXiv:${categories[0]}`
          : "arXiv";

      return {
        id: `arxiv:${arxivId}`,
        title,
        authors,
        year,
        venue,
        language: normalizeLanguageCode(null, `${title} ${summary ?? ""}`),
        type: "paper",
        doi: null,
        landingUrl: `https://arxiv.org/abs/${arxivId}`,
        pdfUrl: `https://arxiv.org/pdf/${arxivId}.pdf`,
        epubUrl: null,
        isOpenAccess: true,
        source: "arxiv",
        sourceLabel: "arXiv",
        abstract: summary,
      };
    })
    .filter((r): r is SearchResult => r !== null);
}
