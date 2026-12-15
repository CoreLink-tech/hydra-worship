import type { BibleCatalog, Slide, Verse } from './types.js';

/**
 * Split one or more verses into display slides.
 * Words wrap into lines (not one word per line). Then limit by maxLines and maxChars.
 * Footer format: "John 3:16 · KJV".
 */
export function scriptureSlides(
  verses: Verse[],
  options: {
    maxChars?: number;
    maxLines?: number;
    bookNameById?: Record<string, string> | Map<string, string>;
  } = {},
): Slide[] {
  const maxChars = options.maxChars ?? 180;
  const maxLines = options.maxLines ?? 4;
  const nameOf = (bookId: string): string => {
    if (!options.bookNameById) return bookId;
    if (options.bookNameById instanceof Map)
      return options.bookNameById.get(bookId) ?? bookId;
    return options.bookNameById[bookId] ?? bookId;
  };

  const out: Slide[] = [];
  for (const verse of verses) {
    const bookName = nameOf(verse.bookId);
    const footer = `${bookName} ${verse.chapter}:${verse.verse} · ${verse.translationId}`;
    const words = verse.text.split(/\s+/).filter(Boolean);

    // Build lines by wrapping words to maxChars
    const wrapped: string[] = [];
    let current = '';
    for (const word of words) {
      if (word.length > maxChars) {
        if (current) {
          wrapped.push(current);
          current = '';
        }
        // Hard-split overlong tokens
        let rest = word;
        while (rest.length > maxChars) {
          wrapped.push(rest.slice(0, maxChars));
          rest = rest.slice(maxChars);
        }
        current = rest;
        continue;
      }
      const next = current ? `${current} ${word}` : word;
      if (next.length > maxChars) {
        wrapped.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) wrapped.push(current);

    // Pack wrapped lines into slides of at most maxLines
    for (let i = 0; i < wrapped.length; i += maxLines) {
      const chunk = wrapped.slice(i, i + maxLines);
      out.push({
        id: `${verse.bookId}-${verse.chapter}-${verse.verse}-${out.length}`,
        text: chunk.join('\n'),
        footer,
      });
    }
  }
  return out;
}

/** Convenience helper: build a book-name map from a catalog. */
export function bookNameMap(catalog: BibleCatalog): Map<string, string> {
  return new Map(catalog.books.map((b) => [b.id, b.name]));
}
