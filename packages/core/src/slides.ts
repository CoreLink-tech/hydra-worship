import type { BibleCatalog, Slide, Verse } from './types.js';

/**
 * Split one or more verses into display slides that never exceed the
 * character or line limits. Footer format: "John 3:16 · KJV".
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
    let lines: string[] = [];
    let chars = 0;
    const flush = () => {
      if (!lines.length) return;
      out.push({
        id: `${verse.bookId}-${verse.chapter}-${verse.verse}-${out.length}`,
        text: lines.join('\n'),
        footer,
      });
      lines = [];
      chars = 0;
    };
    for (const word of words) {
      let remaining = word;
      while (remaining.length > maxChars) {
        if (lines.length) flush();
        out.push({
          id: `${verse.bookId}-${verse.chapter}-${verse.verse}-${out.length}`,
          text: remaining.slice(0, maxChars),
          footer,
        });
        remaining = remaining.slice(maxChars);
      }
      if (!remaining) continue;
      const candidate = chars ? `${lines.join(' ')} ${remaining}` : remaining;
      if (lines.length >= maxLines || candidate.length > maxChars) flush();
      lines.push(remaining);
      chars = lines.join(' ').length;
    }
    flush();
  }
  return out;
}

/** Convenience helper: build a book-name map from a catalog. */
export function bookNameMap(catalog: BibleCatalog): Map<string, string> {
  return new Map(catalog.books.map((b) => [b.id, b.name]));
}
