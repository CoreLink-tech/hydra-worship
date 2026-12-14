import type { BibleCatalog, ParseResult } from './types.js';
const aliases: Record<string, string> = {
  jn: 'john',
  joh: 'john',
  ps: 'psalms',
  psa: 'psalms',
  psalm: 'psalms',
  'song of songs': 'song of songs',
  song: 'song of songs',
  sos: 'song of songs',
  cor: 'corinthians',
  corinth: 'corinthians',
  kgs: 'kings',
  ki: 'kings',
  thess: 'thessalonians',
  tim: 'timothy',
  pet: 'peter',
  rev: 'revelation',
};
const numberWords: Record<string, number> = {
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
export function canonicalBook(
  input: string,
): { id: string; name: string } | undefined {
  const s = input.trim().toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ');
  const m = s.match(/^(?:(1|2|3)\s*)?(.+)$/);
  if (!m) return;
  const n = m[1] ? `${m[1]} ` : '';
  const base = aliases[m[2]] ?? m[2];
  const key = n + base;
  const names = [
    'genesis',
    'exodus',
    'leviticus',
    'numbers',
    'deuteronomy',
    'joshua',
    'judges',
    'ruth',
    'samuel',
    'kings',
    'chronicles',
    'ezra',
    'nehemiah',
    'esther',
    'job',
    'psalms',
    'proverbs',
    'ecclesiastes',
    'song of songs',
    'isaiah',
    'jeremiah',
    'lamentations',
    'ezekiel',
    'daniel',
    'hosea',
    'joel',
    'amos',
    'obadiah',
    'jonah',
    'micah',
    'nahum',
    'habakkuk',
    'zephaniah',
    'haggai',
    'zechariah',
    'malachi',
    'matthew',
    'mark',
    'luke',
    'john',
    'acts',
    'romans',
    'corinthians',
    'galatians',
    'ephesians',
    'philippians',
    'colossians',
    'thessalonians',
    'timothy',
    'titus',
    'philemon',
    'hebrews',
    'james',
    'peter',
    'jude',
    'revelation',
    '1 samuel',
    '2 samuel',
    '1 kings',
    '2 kings',
    '1 chronicles',
    '2 chronicles',
    '1 corinthians',
    '2 corinthians',
    '1 thessalonians',
    '2 thessalonians',
    '1 timothy',
    '2 timothy',
    '1 peter',
    '2 peter',
  ];
  const found = names.includes(key) ? key : undefined;
  return found
    ? { id: found, name: found.replace(/^./, (c) => c.toUpperCase()) }
    : undefined;
}
function nums(s: string): number[] {
  return [...s.matchAll(/\d+/g)].map((x) => Number(x[0]));
}
export function parseReference(
  input: string,
  catalog: BibleCatalog,
): ParseResult {
  const s = input.trim().replace(/[–—]/g, '-').replace(/\s+/g, ' ');
  const m = s.match(
    /^(?:(1|2|3)\s+)?([A-Za-z]+(?:\s+of\s+[A-Za-z]+)?(?:\s+[A-Za-z]+)?)[\s,]+(\d+)(?::|\s+)?(\d+(?:\s*-\s*\d+)?)?$/i,
  );
  if (!m)
    return {
      ok: false,
      reason: 'Use Book chapter:verse, for example John 3:16',
    };
  const book = canonicalBook(`${m[1] ?? ''} ${m[2]}`);
  if (!book) return { ok: false, reason: 'Unknown Bible book' };
  const b = catalog.books.find((x) => x.id === book.id);
  if (!b) return { ok: false, reason: `Book is not available: ${book.name}` };
  const chapter = Number(m[3]);
  if (!b.chapters.includes(chapter))
    return {
      ok: false,
      reason: `Chapter ${chapter} does not exist in ${b.name}`,
    };
  const v = nums(m[4] ?? '');
  const start = v[0];
  const end = v[1] ?? start;
  if (start !== undefined && (start < 1 || end < start))
    return { ok: false, reason: 'Invalid verse range' };
  const max = catalog.verses
    .filter((x) => x.bookId === b.id && x.chapter === chapter)
    .reduce((a, x) => Math.max(a, x.verse), 0);
  if (start !== undefined && end > max)
    return {
      ok: false,
      reason: `Verse ${end} does not exist in ${b.name} ${chapter}`,
    };
  const normalized = `${b.name} ${chapter}${start ? `:${start}${end !== start ? `-${end}` : ''}` : ''}`;
  return {
    ok: true,
    reference: {
      bookId: b.id,
      bookName: b.name,
      chapter,
      startVerse: start,
      endVerse: start ? end : undefined,
      normalized,
      confidence: input.trim() === normalized ? 1 : 0.9,
    },
  };
}
export function parseSpokenNumber(s: string): number | undefined {
  const clean = s.toLowerCase().replace(/-/g, ' ').trim();
  if (/^\d+$/.test(clean)) return Number(clean);
  const parts = clean.split(/\s+/);
  let total = 0;
  for (const p of parts) {
    const n = numberWords[p];
    if (n === undefined) return;
    total += n;
  }
  return total || undefined;
}
export function normalizeSpokenReference(input: string): string {
  let s = input
    .toLowerCase()
    .replace(/\bchapter\b/g, ' ')
    .replace(/\bverse(s)?\b/g, ':')
    .replace(/\band\b/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  s = s.replace(
    /\b(\w+(?:\s+of\s+\w+)?)\s+([a-z -]+?)(?=\s*:?\s*[a-z -]+$|$)/i,
    (_, book, numbers) => `${book} ${numbers}`,
  );
  const words = s.split(/([:\- ]+)/);
  return words
    .map((x) =>
      /^[:\- ]+$/.test(x) ? x : (parseSpokenNumber(x)?.toString() ?? x),
    )
    .join('')
    .replace(/\s*:\s*/g, ':')
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}
