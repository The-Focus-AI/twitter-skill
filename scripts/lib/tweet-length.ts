// X counts a post's length the way twitter-text does (config v3): code points in
// these ranges weigh 1, every other code point weighs 2, and each URL counts as 23.
// So "€" (U+20AC) and most emoji count double, and len() undercounts.
// ponytail: an emoji ZWJ sequence counts per code point here (X counts it as 2),
// so such posts are over-counted and refused early; use twitter-text if that matters.
const LIGHT_RANGES: Array<[number, number]> = [
  [0, 4351],
  [8192, 8205],
  [8208, 8223],
  [8242, 8247],
];
const URL_RE = /https?:\/\/\S+/g;
export const MAX_WEIGHTED_LENGTH = 280;

export function weightedLength(text: string): number {
  const urls = text.match(URL_RE) ?? [];
  let total = urls.length * 23;
  for (const ch of text.replace(URL_RE, "").normalize("NFC")) {
    const cp = ch.codePointAt(0)!;
    total += LIGHT_RANGES.some(([lo, hi]) => cp >= lo && cp <= hi) ? 1 : 2;
  }
  return total;
}
