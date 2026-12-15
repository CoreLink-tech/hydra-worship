import type { BibleCatalog, ParseResult } from './types.js';

type BookSpec = [string, string, ...string[]];
const BOOKS: BookSpec[] = [
  ['genesis', 'Genesis', 'gen'],
  ['exodus', 'Exodus', 'ex'],
  ['leviticus', 'Leviticus', 'lev'],
  ['numbers', 'Numbers', 'num'],
  ['deuteronomy', 'Deuteronomy', 'deut'],
  ['joshua', 'Joshua', 'josh'],
  ['judges', 'Judges', 'judg'],
  ['ruth', 'Ruth'],
  ['1 samuel', '1 Samuel', '1 sam'],
  ['2 samuel', '2 Samuel', '2 sam'],
  ['1 kings', '1 Kings', '1 kgs'],
  ['2 kings', '2 Kings', '2 kgs'],
  ['1 chronicles', '1 Chronicles', '1 chr'],
  ['2 chronicles', '2 Chronicles', '2 chr'],
  ['ezra', 'Ezra'],
  ['nehemiah', 'Nehemiah', 'neh'],
  ['esther', 'Esther', 'est'],
  ['job', 'Job'],
  ['psalms', 'Psalms', 'ps', 'psalm'],
  ['proverbs', 'Proverbs', 'prov'],
  ['ecclesiastes', 'Ecclesiastes', 'eccl'],
  ['song of solomon', 'Song of Solomon', 'song of songs', 'song', 'sos'],
  ['isaiah', 'Isaiah', 'isa'],
  ['jeremiah', 'Jeremiah', 'jer'],
  ['lamentations', 'Lamentations', 'lam'],
  ['ezekiel', 'Ezekiel', 'ezek'],
  ['daniel', 'Daniel', 'dan'],
  ['hosea', 'Hosea', 'hos'],
  ['joel', 'Joel'],
  ['amos', 'Amos'],
  ['obadiah', 'Obadiah', 'obad'],
  ['jonah', 'Jonah'],
  ['micah', 'Mic'],
  ['nahum', 'Nah'],
  ['habakkuk', 'Hab'],
  ['zephaniah', 'Zeph'],
  ['haggai', 'Hag'],
  ['zechariah', 'Zech'],
  ['malachi', 'Mal'],
  ['matthew', 'Matthew', 'mt', 'matt'],
  ['mark', 'Mark', 'mk'],
  ['luke', 'Luke', 'lk'],
  ['john', 'John', 'jn', 'joh'],
  ['acts', 'Acts'],
  ['romans', 'Romans', 'rom'],
  ['1 corinthians', '1 Corinthians', '1 cor', '1 corinth'],
  ['2 corinthians', '2 Corinthians', '2 cor', '2 corinth'],
  ['galatians', 'Galatians', 'gal'],
  ['ephesians', 'Ephesians', 'eph'],
  ['philippians', 'Philippians', 'phil'],
  ['colossians', 'Colossians', 'col'],
  ['1 thessalonians', '1 Thessalonians', '1 thess'],
  ['2 thessalonians', '2 Thessalonians', '2 thess'],
  ['1 timothy', '1 Timothy', '1 tim'],
  ['2 timothy', '2 Timothy', '2 tim'],
  ['titus', 'Titus'],
  ['philemon', 'Philemon', 'philem'],
  ['hebrews', 'Hebrews', 'heb'],
  ['james', 'James', 'jas'],
  ['1 peter', '1 Peter', '1 pet'],
  ['2 peter', '2 Peter', '2 pet'],
  ['1 john', '1 John', '1 jn', '1 joh', '1jn', 'first john'],
  ['2 john', '2 John', '2 jn', '2 joh', '2jn', 'second john'],
  ['3 john', '3 John', '3 jn', '3 joh', '3jn', 'third john'],
  ['jude', 'Jude'],
  ['revelation', 'Revelation', 'rev'],
];
const aliasMap = new Map<string, { id: string; name: string }>();
for (const [id, name, ...aliases] of BOOKS)
  for (const value of [id, name, ...aliases])
    aliasMap.set(
      value.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim(),
      { id, name },
    );

export function canonicalBook(
  input: string,
): { id: string; name: string } | undefined {
  return aliasMap.get(
    input.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim(),
  );
}
function numbers(s: string): number[] {
  return [...s.matchAll(/\d+/g)].map((x) => Number(x[0]));
}
export function parseReference(
  input: string,
  catalog: BibleCatalog,
): ParseResult {
  const s = input.trim().replace(/[–—]/g, '-').replace(/\s+/g, ' ');
  // Chapter-only: "Psalm 23" / "1 Cor 13"
  // Chapter+verse: "John 3:16" / "Jn 3 16" / "John 3:16-18"
  const m =
    s.match(/^(.+?)\s+(\d+):(\d+(?:\s*-\s*\d+)?)$/i) ||
    s.match(/^(.+?)\s+(\d+)\s+(\d+(?:\s*-\s*\d+)?)$/i) ||
    s.match(/^(.+?)\s+(\d+)$/i);
  if (!m)
    return {
      ok: false,
      reason: 'Use Book chapter:verse, for example John 3:16',
    };
  const book = canonicalBook(m[1]);
  if (!book) return { ok: false, reason: 'Unknown Bible book' };
  if (
    book.id === 'corinthians' ||
    book.id === 'thessalonians' ||
    book.id === 'timothy' ||
    book.id === 'peter'
  )
    return { ok: false, reason: 'This book requires a number' };
  const available = catalog.books.find(
    (x) =>
      x.id.toLowerCase() === book.id ||
      x.name.toLowerCase() === book.name.toLowerCase(),
  );
  if (!available)
    return { ok: false, reason: `Book is not available: ${book.name}` };
  const chapter = Number(m[2]);
  // chapters[] is verse-counts per chapter (index 0 = chapter 1).
  const chapterCount = available.chapters.length;
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > chapterCount)
    return {
      ok: false,
      reason: `Chapter ${chapter} does not exist in ${available.name}`,
    };
  const versePart = m[3];
  const range = numbers(versePart ?? '');
  const start = range[0];
  const end = range[1] ?? start;
  const maxFromCounts = available.chapters[chapter - 1] ?? 0;
  const maxFromVerses = catalog.verses
    .filter((x) => x.bookId === available.id && x.chapter === chapter)
    .reduce((maxVerse, x) => Math.max(maxVerse, x.verse), 0);
  const max = Math.max(maxFromCounts, maxFromVerses);
  if (
    start !== undefined &&
    (start < 1 || end < start || (max > 0 && end > max))
  )
    return { ok: false, reason: 'Invalid or unavailable verse range' };
  const normalized = `${available.name} ${chapter}${start === undefined ? '' : `:${start}${end !== start ? `-${end}` : ''}`}`;
  return {
    ok: true,
    reference: {
      bookId: available.id,
      bookName: available.name,
      chapter,
      startVerse: start,
      endVerse: start === undefined ? undefined : end,
      normalized,
      confidence: 0.9,
    },
  };
}
const units: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
export function parseSpokenNumber(value: string): number | undefined {
  const parts = value
    .toLowerCase()
    .replace(/-/g, ' ')
    .split(/\s+/)
    .filter((x) => x && x !== 'and');
  if (!parts.length) return undefined;
  if (/^\d+$/.test(parts.join(''))) return Number(parts.join(''));
  let total = 0;
  let current = 0;
  for (const part of parts) {
    if (part === 'hundred') {
      total += current * 100;
      current = 0;
    } else {
      if (units[part] === undefined) return undefined;
      current += units[part];
    }
  }
  total += current;
  return total || undefined;
}
function ordinalBook(input: string): string {
  return input
    .replace(/^first\s+john\b/i, '1 John')
    .replace(/^second\s+john\b/i, '2 John')
    .replace(/^third\s+john\b/i, '3 John');
}
function spokenNumberPhrase(value: string): string {
  const words = value.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return value;
  const result = parseSpokenNumber(words.join(' '));
  return result === undefined ? value : String(result);
}
export function normalizeSpokenReference(input: string): string {
  let s = input.toLowerCase();
  // Strip common preaching preambles
  s = s
    .replace(
      /^(?:please\s+)?(?:turn\s+(?:with\s+me\s+)?(?:to\s+)?|open\s+(?:your\s+bibles?\s+)?(?:to\s+)?|let(?:'s| us)\s+(?:turn|go|look)\s+(?:to\s+)?|we\s+(?:read|find)\s+(?:in\s+)?)/i,
      '',
    )
    .replace(/\bthe\s+book\s+of\s+/g, ' ')
    .replace(/\bthe\s+gospel\s+(?:according\s+to\s+|of\s+)/g, ' ')
    .replace(/\bchapter\b/g, ' ')
    .replace(/\bverses?\b/g, ':')
    .replace(/\bto\b/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  s = ordinalBook(s)
    .replace(/^psalm\b/, 'Psalms')
    .replace(/^psalms\b/, 'Psalms');
  const lower = s.toLowerCase();
  // Prefer longest book name match anywhere near the start
  const book = BOOKS.map((entry) => entry[1])
    .sort((a, b) => b.length - a.length)
    .find((name) => {
      const idx = lower.indexOf(name.toLowerCase());
      return idx >= 0 && idx < 8;
    });
  if (!book) return s.replace(/^./, (c) => c.toUpperCase());
  const idx = lower.indexOf(book.toLowerCase());
  const rest = s
    .slice(idx + book.length)
    .trim()
    .replace(/\s*:\s*/g, ':')
    .replace(/\s*-\s*/g, '-');
  if (!rest.includes(':')) return `${book} ${spokenNumberPhrase(rest)}`;
  const [chapter, verses] = rest.split(':');
  const verseParts = (verses ?? '').split('-').map(spokenNumberPhrase);
  return `${book} ${spokenNumberPhrase(chapter)}:${verseParts.join('-')}`;
}
