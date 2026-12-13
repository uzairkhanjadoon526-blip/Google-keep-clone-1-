const HASHTAG_REGEX = /(?:^|\s)#([a-zA-Z][a-zA-Z0-9_-]{0,29})\b/g;

/**
 * Extracts unique inline `#hashtag` label candidates from note text (excluding pure numbers like #1).
 */
export function extractHashtagCandidates(text: string): string[] {
  if (!text) return [];
  const seen = new Map<string, string>();

  for (const match of text.matchAll(HASHTAG_REGEX)) {
    const raw = match[1];
    if (!raw) continue;
    const key = raw.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, raw);
    }
  }

  return Array.from(seen.values());
}
