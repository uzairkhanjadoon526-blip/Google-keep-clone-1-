export interface TextSegment {
  type: 'text' | 'url';
  value: string;
}

const URL_REGEX = /(https?:\/\/[^\s<>"']+)/gi;

/**
 * Splits plain text into alternating text and HTTP(S) URL segments without HTML injection.
 */
export function parseTextWithLinks(text: string): TextSegment[] {
  if (!text) return [];

  const segments: TextSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(URL_REGEX)) {
    const index = match.index ?? 0;
    let url = match[0];

    // Strip trailing sentence punctuation that is rarely part of the URL itself.
    const trailingMatch = url.match(/[.,!?;:)\]]+$/);
    if (trailingMatch) {
      url = url.slice(0, url.length - trailingMatch[0].length);
    }

    if (index > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, index) });
    }

    if (url.length > 0) {
      segments.push({ type: 'url', value: url });
      lastIndex = index + url.length;
    } else {
      lastIndex = index + match[0].length;
    }
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return segments;
}
