import type { BibleCatalog, Verse } from './types.js';
import { lookup } from './bible.js';
function ordered(c: BibleCatalog, translationId: string): Verse[] {
  const order = new Map(c.books.map((book, index) => [book.id, index]));
  return c.verses
    .filter((verse) => verse.translationId === translationId)
    .sort(
      (a, b) =>
        (order.get(a.bookId) ?? Infinity) - (order.get(b.bookId) ?? Infinity) ||
        a.chapter - b.chapter ||
        a.verse - b.verse,
    );
}
function adjacent(
  c: BibleCatalog,
  verse: Verse,
  offset: number,
): Verse | undefined {
  const all = ordered(c, verse.translationId);
  const index = all.findIndex(
    (item) =>
      item.bookId === verse.bookId &&
      item.chapter === verse.chapter &&
      item.verse === verse.verse,
  );
  return index < 0 ? undefined : all[index + offset];
}
export function nextVerse(c: BibleCatalog, verse: Verse): Verse | undefined {
  return adjacent(c, verse, 1);
}
export function previousVerse(
  c: BibleCatalog,
  verse: Verse,
): Verse | undefined {
  return adjacent(c, verse, -1);
}
export function goToVerse(
  c: BibleCatalog,
  bookId: string,
  chapter: number,
  verse: number,
  translationId?: string,
): Verse | undefined {
  return lookup(c, bookId, chapter, verse, translationId);
}
