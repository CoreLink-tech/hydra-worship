import type { BibleCatalog, Book, Verse } from './types.js';
export function lookup(
  c: BibleCatalog,
  bookId: string,
  chapter: number,
  verse: number,
  translationId?: string,
): Verse | undefined {
  return c.verses.find(
    (v) =>
      v.bookId === bookId &&
      v.chapter === chapter &&
      v.verse === verse &&
      (translationId === undefined || v.translationId === translationId),
  );
}
export function searchVerses(
  c: BibleCatalog,
  q: string,
  translationId?: string,
): Verse[] {
  const query = q.trim().toLowerCase();
  if (!query) return [];
  return c.verses.filter(
    (v) =>
      v.text.toLowerCase().includes(query) &&
      (translationId === undefined || v.translationId === translationId),
  );
}
function validBook(value: unknown): value is Book {
  if (!value || typeof value !== 'object') return false;
  const book = value as Partial<Book>;
  return (
    typeof book.id === 'string' &&
    typeof book.name === 'string' &&
    Array.isArray(book.aliases) &&
    book.aliases.every((x) => typeof x === 'string') &&
    Array.isArray(book.chapters) &&
    book.chapters.every((x) => Number.isInteger(x) && x > 0)
  );
}
function validVerse(value: unknown, books: Book[]): value is Verse {
  if (!value || typeof value !== 'object') return false;
  const verse = value as Partial<Verse>;
  const chapter = verse.chapter;
  const verseNumber = verse.verse;
  return (
    typeof verse.translationId === 'string' &&
    typeof verse.bookId === 'string' &&
    books.some((book) => book.id === verse.bookId) &&
    typeof chapter === 'number' &&
    Number.isInteger(chapter) &&
    chapter > 0 &&
    typeof verseNumber === 'number' &&
    Number.isInteger(verseNumber) &&
    verseNumber > 0 &&
    typeof verse.text === 'string' &&
    verse.text.trim().length > 0
  );
}
export function importBibleJson(input: unknown): BibleCatalog {
  if (!input || typeof input !== 'object')
    throw new Error('Bible JSON must be an object');
  const value = input as { books?: unknown; verses?: unknown };
  if (!Array.isArray(value.books) || !Array.isArray(value.verses))
    throw new Error('Bible JSON requires books and verses arrays');
  if (!value.books.every(validBook))
    throw new Error('Bible JSON contains an invalid book record');
  const books = value.books as Book[];
  if (!value.verses.every((verse) => validVerse(verse, books)))
    throw new Error(
      'Bible JSON contains an invalid verse record or book reference',
    );
  return { books, verses: value.verses as Verse[] };
}
export const KJV_METADATA = {
  id: 'kjv',
  name: 'King James Version',
  language: 'en',
  license: 'Public domain (US; provenance should be verified for jurisdiction)',
  source: 'Public-domain KJV dataset supplied by the application operator',
  isBundled: true,
} as const;
