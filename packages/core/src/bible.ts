import type { BibleCatalog, Verse } from './types.js';
export function lookup(
  c: BibleCatalog,
  bookId: string,
  chapter: number,
  verse: number,
): Verse | undefined {
  return c.verses.find(
    (v) => v.bookId === bookId && v.chapter === chapter && v.verse === verse,
  );
}
export function searchVerses(c: BibleCatalog, q: string): Verse[] {
  const x = q.toLowerCase();
  return c.verses.filter((v) => v.text.toLowerCase().includes(x));
}
export function importBibleJson(input: unknown): BibleCatalog {
  if (!input || typeof input !== 'object')
    throw new Error('Bible JSON must be an object');
  const x = input as { books?: unknown; verses?: unknown };
  if (!Array.isArray(x.books) || !Array.isArray(x.verses))
    throw new Error('Bible JSON requires books and verses arrays');
  return {
    books: x.books as BibleCatalog['books'],
    verses: x.verses as BibleCatalog['verses'],
  };
}
export const KJV_METADATA = {
  id: 'kjv',
  name: 'King James Version',
  language: 'en',
  license: 'Public domain (US; provenance should be verified for jurisdiction)',
  source: 'Public-domain KJV dataset supplied by the application operator',
  isBundled: true,
} as const;
