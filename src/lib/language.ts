const CJK_RE =
  /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u{20000}-\u{2a6df}]/u;

export function containsCjk(text: string | null | undefined): boolean {
  if (!text) return false;
  return CJK_RE.test(text);
}

export function normalizeLanguageCode(
  raw: string | null | undefined,
  fallbackText?: string | null,
): string | null {
  if (raw) {
    const lower = raw.toLowerCase().trim();
    if (lower.startsWith("zh") || lower.includes("chinese") || lower === "chi") {
      return "zh";
    }
    if (lower.startsWith("en") || lower.includes("english") || lower === "eng") {
      return "en";
    }
    if (lower.length <= 8) return lower;
  }
  if (fallbackText && containsCjk(fallbackText)) return "zh";
  return raw ? raw.toLowerCase() : null;
}

export function matchesLanguageFilter(
  language: string | null,
  title: string,
  filter: "all" | "en" | "zh",
): boolean {
  if (filter === "all") return true;
  const code = normalizeLanguageCode(language, title);
  if (filter === "zh") {
    return code === "zh" || containsCjk(title);
  }
  // English / non-CJK preference
  if (code === "zh" || containsCjk(title)) return false;
  return true;
}

export function languageLabel(code: string | null): string {
  if (!code) return "Unknown";
  if (code === "zh") return "Chinese";
  if (code === "en") return "English";
  return code.toUpperCase();
}
