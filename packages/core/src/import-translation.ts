/**
 * Import operator-supplied Bible translations (JSON or CSV).
 * Never used for copyrighted texts unless the operator holds a licence.
 * KJV is loaded only via the build-time bundled public-domain path.
 */
import type { BibleCatalog, Book, Verse } from './types.js';
import { importBibleJson } from './bible.js';

export type TranslationMeta = {
  id: string;
  name: string;
  language: string;
  license: string;
  source: string;
};

export type ImportResult = {
  catalog: BibleCatalog;
  meta: TranslationMeta;
};

/**
 * Documented JSON format:
 * {
 *   "meta": { "id", "name", "language", "license", "source" },
 *   "books": [ { "id", "name", "aliases"?, "chapters": number[] } ],
 *   "verses": [ { "translationId", "bookId", "chapter", "verse", "text" } ]
 * }
 */
export function importTranslationJson(input: unknown): ImportResult {
  if (!input || typeof input !== 'object') {
    throw new Error('Translation JSON must be an object');
  }
  const value = input as {
    meta?: Partial<TranslationMeta>;
    books?: unknown;
    verses?: unknown;
  };
  const meta = value.meta;
  if (
    !meta ||
    typeof meta.id !== 'string' ||
    typeof meta.name !== 'string' ||
    typeof meta.license !== 'string' ||
    typeof meta.source !== 'string'
  ) {
    throw new Error(
      'Translation JSON requires meta.id, meta.name, meta.license, meta.source',
    );
  }
  if (meta.id.toLowerCase() === 'kjv') {
    throw new Error(
      'Do not import KJV through this path; use the verified public-domain bundle',
    );
  }
  const catalog = importBibleJson({ books: value.books, verses: value.verses });
  // Ensure all verses carry the declared translation id
  for (const v of catalog.verses) {
    if (v.translationId !== meta.id) {
      throw new Error(
        `Verse translationId "${v.translationId}" does not match meta.id "${meta.id}"`,
      );
    }
  }
  return {
    catalog,
    meta: {
      id: meta.id,
      name: meta.name,
      language: typeof meta.language === 'string' ? meta.language : 'en',
      license: meta.license,
      source: meta.source,
    },
  };
}

/**
 * Documented CSV format (header required):
 * translationId,bookId,chapter,verse,text
 * Optional separate books.csv: id,name,aliases,chapters
 * (aliases pipe-separated; chapters comma-separated lengths)
 *
 * For a minimal single-file import, books are inferred from verse bookIds
 * with sequential chapter counts derived from data.
 */
export function importTranslationCsv(
  verseCsv: string,
  meta: TranslationMeta,
  booksCsv?: string,
): ImportResult {
  if (meta.id.toLowerCase() === 'kjv') {
    throw new Error(
      'Do not import KJV through this path; use the verified public-domain bundle',
    );
  }
  const verseLines = verseCsv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (verseLines.length < 2) throw new Error('CSV must include header and rows');
  const header = verseLines[0].toLowerCase().split(',').map((h) => h.trim());
  const required = ['translationid', 'bookid', 'chapter', 'verse', 'text'];
  for (const r of required) {
    if (!header.includes(r)) throw new Error(`CSV missing column: ${r}`);
  }
  const idx = (name: string) => header.indexOf(name);

  const verses: Verse[] = [];
  for (const line of verseLines.slice(1)) {
    // Simple CSV split (no embedded commas in text for v1; document that text must not contain unescaped commas)
    const cols = line.split(',');
    if (cols.length < header.length) continue;
    const translationId = cols[idx('translationid')].trim();
    if (translationId !== meta.id) {
      throw new Error(`Row translationId ${translationId} != meta.id ${meta.id}`);
    }
    const bookId = cols[idx('bookid')].trim();
    const chapter = Number(cols[idx('chapter')]);
    const verse = Number(cols[idx('verse')]);
    const text = cols.slice(idx('text')).join(',').trim();
    if (!bookId || !Number.isInteger(chapter) || !Number.isInteger(verse) || !text) {
      throw new Error(`Invalid verse row: ${line.slice(0, 80)}`);
    }
    verses.push({ translationId, bookId, chapter, verse, text });
  }

  let books: Book[];
  if (booksCsv) {
    const lines = booksCsv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const h = lines[0].toLowerCase().split(',').map((x) => x.trim());
    const bi = (n: string) => h.indexOf(n);
    books = lines.slice(1).map((line) => {
      const cols = line.split(',');
      return {
        id: cols[bi('id')].trim(),
        name: cols[bi('name')].trim(),
        aliases: (cols[bi('aliases')] || '')
          .split('|')
          .map((a) => a.trim())
          .filter(Boolean),
        chapters: (cols[bi('chapters')] || '')
          .split('|')
          .map((n) => Number(n))
          .filter((n) => Number.isInteger(n) && n > 0),
      };
    });
  } else {
    // Infer books from verses
    const byBook = new Map<string, Map<number, number>>();
    for (const v of verses) {
      let chMap = byBook.get(v.bookId);
      if (!chMap) {
        chMap = new Map();
        byBook.set(v.bookId, chMap);
      }
      chMap.set(v.chapter, Math.max(chMap.get(v.chapter) ?? 0, v.verse));
    }
    books = [...byBook.entries()].map(([id, chMap]) => {
      const maxChapter = Math.max(...chMap.keys());
      const chapters: number[] = [];
      for (let c = 1; c <= maxChapter; c++) chapters.push(chMap.get(c) ?? 0);
      return { id, name: id, aliases: [], chapters };
    });
  }

  const catalog = importBibleJson({ books, verses });
  return { catalog, meta };
}
