export function truncate(text: string, max: number): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= max) return cleaned;
  return `${cleaned.slice(0, max - 1).trim()}…`;
}

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function safeHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function looksLikePdfUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes(".pdf") ||
    lower.includes("/pdf") ||
    lower.includes("pdf?") ||
    lower.includes("type=pdf") ||
    lower.includes("format=pdf")
  );
}

export function looksLikeEpubUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes(".epub") ||
    lower.includes("epub?") ||
    lower.includes("type=epub") ||
    lower.includes("format=epub") ||
    lower.includes("/epub")
  );
}

export function hasFreeDownload(result: {
  pdfUrl?: string | null;
  epubUrl?: string | null;
}): boolean {
  return Boolean(result.pdfUrl || result.epubUrl);
}

export function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${ms}ms`)),
      ms,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export async function fetchJson<T>(
  url: string,
  init: RequestInit & { timeoutMs?: number; label?: string } = {},
): Promise<T> {
  const { timeoutMs = 9000, label = "request", ...rest } = init;
  const response = await withTimeout(
    fetch(url, {
      ...rest,
      headers: {
        Accept: "application/json",
        "User-Agent":
          "Leafmark/1.0 (open-access academic search; research; contact: leafmark@openaccess.local)",
        ...(rest.headers ?? {}),
      },
    }),
    timeoutMs,
    label,
  );

  if (!response.ok) {
    throw new Error(`${label} failed: HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

export async function fetchText(
  url: string,
  init: RequestInit & { timeoutMs?: number; label?: string } = {},
): Promise<string> {
  const { timeoutMs = 9000, label = "request", ...rest } = init;
  const response = await withTimeout(
    fetch(url, {
      ...rest,
      headers: {
        Accept: "application/atom+xml, application/xml, text/xml, */*",
        "User-Agent":
          "Leafmark/1.0 (open-access academic search; research; contact: leafmark@openaccess.local)",
        ...(rest.headers ?? {}),
      },
    }),
    timeoutMs,
    label,
  );
  if (!response.ok) {
    throw new Error(`${label} failed: HTTP ${response.status}`);
  }
  return response.text();
}

export function uniqueAuthors(authors: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const a of authors) {
    const name = (a ?? "").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length >= 12) break;
  }
  return out;
}
