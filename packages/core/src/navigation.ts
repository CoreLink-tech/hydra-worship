import type { BibleCatalog, Verse } from './types.js';
import { lookup } from './bible.js';
export function nextVerse(c: BibleCatalog, v: Verse): Verse | undefined {
  const all = c.verses
    .filter((x) => x.translationId === v.translationId)
    .sort(
      (a, b) =>
        a.bookId.localeCompare(b.bookId) ||
        a.chapter - b.chapter ||
        a.verse - b.verse,
    );
  return all[
    all.findIndex(
      (x) =>
        x.bookId === v.bookId && x.chapter === v.chapter && x.verse === v.verse,
    ) + 1
  ];
}
export function previousVerse(c: BibleCatalog, v: Verse): Verse | undefined {
  const all = c.verses
    .filter((x) => x.translationId === v.translationId)
    .sort(
      (a, b) =>
        a.bookId.localeCompare(b.bookId) ||
        a.chapter - b.chapter ||
        a.verse - b.verse,
    );
  return all[
    all.findIndex(
      (x) =>
        x.bookId === v.bookId && x.chapter === v.chapter && x.verse === v.verse,
    ) - 1
  ];
}
export function goToVerse(
  c: BibleCatalog,
  bookId: string,
  chapter: number,
  verse: number,
) {
  return lookup(c, bookId, chapter, verse);
}
